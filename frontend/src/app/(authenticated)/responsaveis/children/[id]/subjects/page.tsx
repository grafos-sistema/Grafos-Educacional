'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftIcon, BookOpenIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { usersService } from '@/services/users.service';
import { classesService } from '@/services/classes.service';
import { gradesService } from '@/services/grades.service';
import { attendancesService } from '@/services/attendances.service';
import { GradeStatus } from '@/types/grade.types';
import { AttendanceStatus } from '@/types/attendance.types';
import { calculateGradeAverage } from '@/lib/grade-average';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ResponsibleChildContext } from '@/components/parents/ResponsibleChildContext';

export default function ParentChildSubjectsPage() {
  const params = useParams();
  const childId = params.id as string;
  const [selectedClassSubjectId, setSelectedClassSubjectId] = useState<string | null>(null);

  const { data: child, isLoading: loadingChild } = useQuery({
    queryKey: ['child-details', childId],
    queryFn: () => usersService.findOne(childId),
    enabled: Boolean(childId),
  });

  const enrollments = child?.studentProfile?.classEnrollments ?? [];
  const { data: classSubjects = [], isLoading: loadingSubjects, isError: subjectsError } = useQuery({
    queryKey: ['parent-child-subjects', enrollments.map((item) => item.classId)],
    queryFn: async () => {
      const result = await Promise.all(enrollments.map(async (enrollment) => {
        const classId = enrollment.class?.id ?? enrollment.classId;
        if (!classId) return [];
        try {
          const subjects = await classesService.getClassSubjects(classId);
          return subjects.map((classSubject) => ({ ...classSubject, class: enrollment.class }));
        } catch {
          return [];
        }
      }));
      return result.flat();
    },
    enabled: enrollments.length > 0,
  });

  const { data: grades = [] } = useQuery({
    queryKey: ['parent-child-subject-grades', child?.studentProfile?.id],
    queryFn: async () => {
      if (!child?.studentProfile?.id) return [];
      const response = await gradesService.findAllFromApi({ studentId: child.studentProfile.id, limit: 1000 });
      return response.data;
    },
    enabled: Boolean(child?.studentProfile?.id),
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ['parent-child-subject-attendance', child?.studentProfile?.id],
    queryFn: () => child?.studentProfile?.id
      ? attendancesService.getStudentAttendances(child.studentProfile.id)
      : Promise.resolve([]),
    enabled: Boolean(child?.studentProfile?.id),
  });

  const subjects = useMemo(() => classSubjects.map((classSubject) => {
    const publishedGrades = grades.filter((grade) => grade.classSubjectId === classSubject.id &&
      (grade.status === GradeStatus.PUBLISHED || grade.status === GradeStatus.FINAL));
    const subjectAttendance = attendance.filter((record) => record.classSubjectId === classSubject.id);
    const attended = subjectAttendance.filter((record) => [AttendanceStatus.PRESENT, AttendanceStatus.LATE, AttendanceStatus.EXCUSED].includes(record.status)).length;
    return {
      classSubject,
      grades: publishedGrades,
      average: calculateGradeAverage(publishedGrades),
      attendanceRate: subjectAttendance.length ? (attended / subjectAttendance.length) * 100 : null,
    };
  }), [attendance, classSubjects, grades]);

  const selected = subjects.find(({ classSubject }) => classSubject.id === selectedClassSubjectId);

  return (
    <div className="p-4 sm:p-6">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Disciplinas</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Consulte as disciplinas, os professores e o desempenho do aluno.</p>
      </header>
      <ResponsibleChildContext childId={childId} />

      {loadingChild || loadingSubjects ? (
        <div className="flex min-h-48 items-center justify-center"><LoadingSpinner size="lg" text="Carregando disciplinas..." /></div>
      ) : subjectsError ? (
        <div className="rounded-[5px] border border-red-200 bg-white p-6 text-sm text-red-700 dark:border-red-900 dark:bg-gray-800 dark:text-red-300" role="alert">Não foi possível carregar as disciplinas agora. Atualize a página para tentar novamente.</div>
      ) : !subjects.length ? (
        <div className="rounded-[5px] border border-gray-200 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-800">
          <BookOpenIcon className="mx-auto mb-3 h-8 w-8 text-gray-400" aria-hidden="true" />
          <p className="font-medium text-gray-900 dark:text-white">Nenhuma disciplina vinculada</p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">As disciplinas aparecerão aqui quando forem associadas à turma.</p>
        </div>
      ) : selected ? (
        <section className="overflow-hidden rounded-[5px] border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-4 py-4 dark:border-gray-700 sm:px-5">
            <div>
              <button type="button" onClick={() => setSelectedClassSubjectId(null)} className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:underline dark:text-primary-300"><ArrowLeftIcon className="h-3.5 w-3.5" /> Todas as disciplinas</button>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{selected.classSubject.subject?.name ?? 'Disciplina'}</h2>
              <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{selected.classSubject.class?.name ?? 'Turma não informada'}</p>
            </div>
          </div>
          <div className="grid gap-px border-b border-gray-200 bg-gray-200 dark:border-gray-700 dark:bg-gray-700 sm:grid-cols-3">
            <div className="bg-white p-4 dark:bg-gray-800"><p className="text-xs text-gray-500 dark:text-gray-400">Professor(a)</p><p className="mt-1 text-sm font-medium text-gray-900 dark:text-white">{selected.classSubject.teacher ? `${selected.classSubject.teacher.firstName} ${selected.classSubject.teacher.lastName}` : 'Não informado'}</p></div>
            <div className="bg-white p-4 dark:bg-gray-800"><p className="text-xs text-gray-500 dark:text-gray-400">Média publicada</p><p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">{selected.average === null ? '—' : selected.average.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</p></div>
            <div className="bg-white p-4 dark:bg-gray-800"><p className="text-xs text-gray-500 dark:text-gray-400">Frequência</p><p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">{selected.attendanceRate === null ? '—' : `${Math.round(selected.attendanceRate)}%`}</p></div>
          </div>
          <div className="p-4 sm:p-5">
            <h3 className="mb-3 text-sm font-semibold text-gray-900 dark:text-white">Notas e avaliações</h3>
            {selected.grades.length ? (
              <div className="divide-y divide-gray-200 rounded-[5px] border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
                {selected.grades.map((grade) => (
                  <div key={grade.id} className="grid gap-1 px-3 py-3 text-sm sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-5">
                    <span className="font-medium text-gray-900 dark:text-white">{grade.examType}{grade.academicPeriod?.name ? <small className="ml-2 font-normal text-gray-500 dark:text-gray-400">{grade.academicPeriod.name}</small> : null}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">{grade.examDate ? new Date(grade.examDate).toLocaleDateString('pt-BR') : 'Sem data'}</span>
                    <strong className="text-gray-900 dark:text-white">{grade.value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong>
                  </div>
                ))}
              </div>
            ) : <p className="rounded-[5px] border border-gray-200 px-3 py-4 text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">Ainda não há notas publicadas nesta disciplina.</p>}
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-[5px] border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {subjects.map(({ classSubject, average, attendanceRate }) => (
              <button key={classSubject.id} type="button" onClick={() => setSelectedClassSubjectId(classSubject.id)} className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 dark:hover:bg-gray-700/40 sm:px-5">
                <BookOpenIcon className="h-5 w-5 shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">{classSubject.subject?.name ?? 'Disciplina'}</span><span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-gray-400">{classSubject.teacher ? `Prof. ${classSubject.teacher.firstName} ${classSubject.teacher.lastName}` : 'Professor não informado'} · {classSubject.class?.name ?? 'Turma não informada'}</span></span>
                <span className="hidden text-right sm:block"><span className="block text-[10px] text-gray-500 dark:text-gray-400">Média</span><strong className="text-sm text-gray-900 dark:text-white">{average === null ? '—' : average.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong></span>
                <span className="hidden text-right sm:block"><span className="block text-[10px] text-gray-500 dark:text-gray-400">Frequência</span><strong className="text-sm text-gray-900 dark:text-white">{attendanceRate === null ? '—' : `${Math.round(attendanceRate)}%`}</strong></span>
                <span className="text-xs font-medium text-primary-700 dark:text-primary-300">Ver detalhes</span><ChevronRightIcon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
