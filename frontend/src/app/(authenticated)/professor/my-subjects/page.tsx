'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRightIcon,
  BookOpenIcon,
  ChevronDownIcon,
  ClockIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useTeacherClassSubjects } from '@/hooks/useTeacherClassSubjects';
import { useTeacherSubjects } from '@/hooks/useTeacherSubjects';
import { formatScheduleLoad } from '@/lib/schedule-load';

export default function MySubjectsPage() {
  const router = useRouter();
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(null);
  const { data: subjects = [], isLoading: isLoadingSubjects } = useTeacherSubjects();
  const { data: classAssignments = [], isLoading: isLoadingClasses } = useTeacherClassSubjects();

  const uniqueSubjects = useMemo(
    () => Array.from(new Map(subjects.map((assignment) => [assignment.subjectId, assignment])).values()),
    [subjects],
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary-700">MINHAS TURMAS</p>
        <h1 className="mt-1 text-2xl font-semibold text-secondary-900">Minhas Disciplinas</h1>
        <p className="mt-1 text-sm text-secondary-600">
          Consulte as disciplinas atribuídas e veja em quais turmas você leciona.
        </p>
      </header>

      {isLoadingSubjects || isLoadingClasses ? (
        <div className="flex justify-center rounded-[6px] border border-secondary-200 bg-white py-12">
          <LoadingSpinner size="lg" text="Carregando disciplinas..." />
        </div>
      ) : uniqueSubjects.length === 0 ? (
        <section className="rounded-[6px] border border-secondary-200 bg-white px-6 py-14 text-center">
          <BookOpenIcon className="mx-auto h-9 w-9 text-secondary-400" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-secondary-900">Nenhuma disciplina atribuída</h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-secondary-600">
            Solicite à coordenação ou à direção a atribuição das disciplinas que você leciona.
          </p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-[6px] border border-secondary-200 bg-white">
          <div className="border-b border-secondary-200 px-4 py-4 sm:px-5">
            <h2 className="text-base font-semibold text-secondary-900">Disciplinas atribuídas</h2>
            <p className="mt-1 text-sm text-secondary-600">
              Selecione uma disciplina para consultar as turmas, horários e acessos rápidos.
            </p>
          </div>
          <div className="divide-y divide-secondary-200">
            {uniqueSubjects.map((assignment) => {
              const linkedClasses = classAssignments.filter(
                (classAssignment) => classAssignment.subjectId === assignment.subjectId,
              );
              const isExpanded = expandedSubjectId === assignment.subjectId;

              return (
                <article key={assignment.subjectId}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedSubjectId(isExpanded ? null : assignment.subjectId)}
                    className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-secondary-50 sm:px-5"
                  >
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-[5px] bg-primary-50 text-primary-700"
                      style={assignment.subject.color ? { backgroundColor: `${assignment.subject.color}18`, color: assignment.subject.color } : undefined}
                    >
                      <BookOpenIcon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-secondary-900">{assignment.subject.name}</span>
                      <span className="mt-0.5 block truncate text-xs text-secondary-600">
                        {assignment.subject.code ? `${assignment.subject.code} · ` : ''}
                        {linkedClasses.length} {linkedClasses.length === 1 ? 'turma vinculada' : 'turmas vinculadas'}
                      </span>
                    </span>
                    <span className="hidden text-xs text-secondary-500 sm:block">
                      {linkedClasses.length ? 'Ver detalhes' : 'Sem turma vinculada'}
                    </span>
                    <ChevronDownIcon className={`h-4 w-4 shrink-0 text-secondary-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>

                  {isExpanded && (
                    <div className="border-t border-secondary-100 bg-secondary-50/50 px-4 py-4 sm:px-5">
                      {assignment.subject.description && (
                        <p className="mb-3 max-w-3xl text-sm leading-6 text-secondary-700">
                          {assignment.subject.description}
                        </p>
                      )}
                      {linkedClasses.length ? (
                        <div className="grid gap-2 md:grid-cols-2">
                          {linkedClasses.map((classAssignment) => (
                            <div key={classAssignment.id} className="flex items-center gap-3 rounded-[5px] border border-secondary-200 bg-white p-3">
                              <UserGroupIcon className="h-5 w-5 shrink-0 text-secondary-500" aria-hidden="true" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-secondary-900">{classAssignment.class?.name || 'Turma'}</p>
                                <p className="mt-0.5 truncate text-xs text-secondary-600">
                                  {[classAssignment.class?.course?.name, classAssignment.class?.grade, classAssignment.class?.shift].filter(Boolean).join(' · ')}
                                </p>
                                <div className="mt-2 flex flex-wrap gap-3 text-xs text-secondary-500">
                                  <span>{classAssignment.class?._count?.enrollments ?? 0} alunos</span>
                                  <span className="inline-flex items-center gap-1"><ClockIcon className="h-3.5 w-3.5" aria-hidden="true" />{formatScheduleLoad(classAssignment.scheduledMinutes, classAssignment.scheduledClassCount)}</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="grid h-8 w-8 shrink-0 place-items-center rounded-[5px] border border-secondary-200 text-secondary-600 hover:border-primary-300 hover:text-primary-700"
                                aria-label={`Abrir turma ${classAssignment.class?.name || ''}`}
                                onClick={() => router.push(`/professor/classes/${classAssignment.classId}?subject=${classAssignment.id}`)}
                              ><ArrowRightIcon className="h-4 w-4" aria-hidden="true" /></button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="rounded-[5px] border border-secondary-200 bg-white p-3 text-sm text-secondary-600">
                          Esta disciplina ainda não foi distribuída para uma turma.
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
