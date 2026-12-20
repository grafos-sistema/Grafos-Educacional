'use client';

import { useRouter } from 'next/navigation';
import {
  ArrowRightIcon,
  BookOpenIcon,
  QuestionMarkCircleIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useTeacherClassSubjects } from '@/hooks/useTeacherClassSubjects';

export default function MyClassesPage() {
  const router = useRouter();
  const { data: teacherSubjects = [], isLoading } = useTeacherClassSubjects();

  type TeacherSubject = (typeof teacherSubjects)[number];
  type ClassWithSubjects = {
    class: TeacherSubject['class'];
    subjects: TeacherSubject[];
  };

  const classesWithSubjects = Object.values(
    teacherSubjects.reduce<Record<string, ClassWithSubjects>>((groups, assignment) => {
      const group = groups[assignment.classId] ?? {
        class: assignment.class,
        subjects: [],
      };

      if (!group.subjects.some((subject) => subject.subjectId === assignment.subjectId)) {
        group.subjects.push(assignment);
      }

      groups[assignment.classId] = group;
      return groups;
    }, {}),
  );

  return (
    <div className="mx-auto w-full max-w-[1540px] p-6">
      <div className="mb-[23px] flex items-end justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-primary-600">
            Portal do professor
          </span>
          <h1 className="mt-1.5 text-[25px] font-semibold tracking-[-0.025em] text-gray-900 dark:text-white">
            Minhas Turmas
          </h1>
          <p className="mt-1.5 max-w-[760px] text-[13px] leading-5 text-gray-600 dark:text-gray-400">
            Encontre suas turmas, alunos e rotinas pedagógicas em um só lugar.
          </p>
        </div>

        <a
          href="https://docs.grafoseducacional.com.br/documentacao"
          target="_blank"
          rel="noreferrer"
          className="hidden h-9 items-center gap-2 rounded-[5px] border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-600 transition-colors hover:border-green-200 hover:bg-green-50 sm:inline-flex dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
        >
          <QuestionMarkCircleIcon className="h-4 w-4" />
          Ajuda
        </a>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" text="Carregando turmas..." />
        </div>
      ) : classesWithSubjects.length > 0 ? (
        <div className="grid grid-cols-1 gap-[14px] min-[621px]:grid-cols-2 min-[851px]:grid-cols-3">
          {classesWithSubjects.map(({ class: classData, subjects }, index) => {
            const classDescription = [
              classData.course?.name,
              classData.shift,
            ]
              .filter((value): value is string => Boolean(value?.trim()))
              .join(' · ');

            return (
              <article
                key={classData.id}
                className="rounded-[6px] border border-gray-200 bg-white p-[17px] dark:border-gray-700 dark:bg-gray-800"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-[31px] w-[31px] place-items-center rounded-[5px] bg-green-50 text-[11px] font-bold text-green-700 dark:bg-green-900/30 dark:text-green-300">
                    {index + 1}
                  </span>
                  <span className="inline-flex min-h-[21px] items-center rounded-[4px] bg-gray-100 px-[7px] py-[3px] text-[9px] font-semibold text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                    {classData.isActive ? 'Ativa' : 'Inativa'}
                  </span>
                </div>

                <h2 className="mb-[3px] mt-[13px] text-[15px] font-semibold text-[#1d2b3c] dark:text-white">
                  {classData.name}
                </h2>
                <p className="m-0 text-[10px] text-gray-500 dark:text-gray-400">
                  {classDescription || 'Informações da turma'}
                </p>

                <div className="my-[14px] flex flex-wrap gap-4 border-y border-gray-100 py-[11px] text-[10px] text-gray-600 dark:border-gray-700 dark:text-gray-300">
                  <span className="inline-flex items-center gap-[5px]">
                    <UserGroupIcon className="h-[14px] w-[14px] text-gray-400" />
                    {classData._count?.enrollments ?? 0} alunos
                  </span>
                  <span className="inline-flex items-center gap-[5px]">
                    <BookOpenIcon className="h-[14px] w-[14px] text-gray-400" />
                    {subjects.length} disciplinas
                  </span>
                </div>

                <div className="flex min-h-[26px] flex-wrap gap-[5px]">
                  {subjects.map((assignment) => (
                    <span
                      key={assignment.subjectId}
                      className="rounded-[4px] border border-gray-100 bg-gray-50 px-[7px] py-[5px] text-[9px] text-gray-600 dark:border-gray-700 dark:bg-gray-700/60 dark:text-gray-300"
                    >
                      {assignment.subject?.name || 'Disciplina'}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => router.push(`/professor/classes/${classData.id}`)}
                  className="mt-[14px] flex w-full items-center justify-between border-0 border-t border-gray-100 bg-transparent pt-[10px] text-left text-[11px] font-semibold text-green-700 transition-colors hover:text-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 dark:border-gray-700 dark:text-green-300"
                >
                  <span>Abrir turma</span>
                  <ArrowRightIcon className="h-[15px] w-[15px]" />
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="rounded-[6px] border border-gray-200 bg-white px-6 py-12 text-center dark:border-gray-700 dark:bg-gray-800">
          <UserGroupIcon className="mx-auto mb-3 h-10 w-10 text-gray-400" />
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            Nenhuma turma disponível
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-gray-500 dark:text-gray-400">
            Quando a Direção ou a Coordenação vincular turmas às suas disciplinas, elas aparecerão aqui.
          </p>
        </section>
      )}
    </div>
  );
}
