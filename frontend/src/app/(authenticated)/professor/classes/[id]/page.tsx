'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AcademicCapIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ClockIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import { useTeacherClassSubjects } from '@/hooks/useTeacherClassSubjects';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { classesService } from '@/services/classes.service';
import { classSchedulesService } from '@/services/class-schedules.service';
import { formatScheduleLoad } from '@/lib/schedule-load';

export default function ProfessorClassDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const classId = params?.id as string;
  const { data: teacherSubjects = [], isLoading } = useTeacherClassSubjects();
  const [showAllStudents, setShowAllStudents] = useState(false);

  const assignments = teacherSubjects.filter((assignment) => assignment.classId === classId);
  const classData = assignments[0]?.class;
  const canLoadClassDetails = Boolean(classId) && !isLoading && assignments.length > 0;
  const {
    data: enrollments = [],
    isLoading: isLoadingEnrollments,
    isError: isEnrollmentsError,
  } = useQuery({
    queryKey: ['teacher-class-enrollments', classId],
    queryFn: () => classesService.getEnrollmentsFromApi(classId),
    enabled: canLoadClassDetails,
    staleTime: 2 * 60 * 1000,
  });
  const {
    data: classSchedules = [],
    isLoading: isLoadingSchedules,
    isError: isSchedulesError,
  } = useQuery({
    queryKey: ['teacher-class-schedules', classId],
    queryFn: () => classSchedulesService.getClassSchedulesFromApi(classId),
    enabled: canLoadClassDetails,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <LoadingSpinner size="lg" text="Carregando detalhes da turma..." />
      </div>
    );
  }

  if (!classData || assignments.length === 0) {
    return (
      <div className="p-6">
        <Button
          variant="ghost"
          onClick={() => router.back()}
          leftIcon={<ArrowLeftIcon className="h-5 w-5" />}
          className="mb-6"
        >
          Voltar para Minhas Turmas
        </Button>
        <div className="rounded-lg bg-white p-12 text-center shadow-sm dark:bg-gray-800">
          <UserGroupIcon className="mx-auto mb-4 h-16 w-16 text-gray-400" />
          <h1 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
            Turma não encontrada
          </h1>
          <p className="text-gray-500 dark:text-gray-400">
            Esta turma não está vinculada às disciplinas do seu perfil.
          </p>
        </div>
      </div>
    );
  }

  const primaryAssignment = assignments[0];
  const scheduledLessons = classSchedules.length || assignments.reduce(
    (total, assignment) => total + (assignment.scheduledClassCount ?? 0),
    0,
  );
  const studentCount = classData._count?.enrollments ?? enrollments.length;
  const visibleEnrollments = showAllStudents ? enrollments : enrollments.slice(0, 6);
  const classMetrics = [
    { label: 'Alunos matriculados', value: String(studentCount), icon: UserGroupIcon },
    { label: 'Disciplinas atribuídas', value: String(assignments.length), icon: BookOpenIcon },
    { label: 'Aulas na grade semanal', value: isLoadingSchedules ? '…' : String(scheduledLessons), icon: CalendarDaysIcon },
    { label: 'Ano letivo', value: String(classData.academicYear?.year ?? '—'), icon: AcademicCapIcon },
  ];
  const infoRows = [
    { label: 'Curso', value: classData.course?.name || 'Não informado' },
    { label: 'Série', value: classData.grade || 'Não informada' },
    { label: 'Turno', value: classData.shift || 'Não informado' },
    { label: 'Ano letivo', value: classData.academicYear?.year || classData.academicYear?.name || 'Não informado' },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          variant="ghost"
          onClick={() => router.back()}
          leftIcon={<ArrowLeftIcon className="h-4 w-4" />}
        >
          Voltar às turmas
        </Button>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button
            variant="secondary"
            onClick={() => router.push(`/professor/attendance?classSubjectId=${primaryAssignment.id}`)}
          >
            Registrar frequência
          </Button>
          <Button onClick={() => router.push(`/professor/grades?classSubjectId=${primaryAssignment.id}`)}>
            Lançar notas
          </Button>
        </div>
      </div>

      <section className="flex flex-col justify-between gap-4 rounded-[6px] border border-l-[3px] border-[#dce2e8] border-l-[#248c4c] bg-white p-5 dark:border-gray-700 dark:border-l-[#248c4c] dark:bg-gray-800 sm:flex-row sm:items-center sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[5px] bg-[#eef8f1] text-[#176d3b] dark:bg-green-900/30 dark:text-green-300">
            <UserGroupIcon className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#176d3b] dark:text-green-300">
              <span className="h-1.5 w-1.5 rounded-full bg-[#248c4c]" />
              Turma
              <Badge variant={classData.isActive ? 'success' : 'error'}>
                {classData.isActive ? 'Ativa' : 'Inativa'}
              </Badge>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-[#1d2b3c] dark:text-white sm:text-2xl">
              {classData.name}
            </h1>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {classData.course?.name || 'Curso não informado'} · {classData.grade || 'Série não informada'} · {classData.shift || 'Turno não informado'}
            </p>
          </div>
        </div>
        <p className="max-w-sm text-xs leading-5 text-gray-500 dark:text-gray-400 sm:text-right">
          Consulte as disciplinas, acompanhe a grade semanal e acesse os registros pedagógicos desta turma.
        </p>
      </section>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        {classMetrics.map(({ label, value, icon: Icon }) => (
          <article key={label} className="flex min-w-0 items-center gap-3 rounded-[6px] border border-[#dce2e8] bg-white p-3 dark:border-gray-700 dark:bg-gray-800 sm:min-h-[76px] sm:p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[5px] bg-[#eef8f1] text-[#176d3b] dark:bg-green-900/30 dark:text-green-300">
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[10px] text-gray-500 dark:text-gray-400">{label}</p>
              <p className="mt-1 truncate text-lg font-semibold text-[#27374a] dark:text-white">{value}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)]">
        <section className="overflow-hidden rounded-[6px] border border-[#dce2e8] bg-white dark:border-gray-700 dark:bg-gray-800">
          <header className="border-b border-gray-100 px-4 py-4 dark:border-gray-700 sm:px-5">
            <div className="flex items-center gap-3">
              <BookOpenIcon className="h-5 w-5 shrink-0 text-[#248c4c]" />
              <div>
                <h2 className="text-sm font-semibold text-[#1d2b3c] dark:text-white">Disciplinas da turma</h2>
                <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">Componentes curriculares atribuídos a você.</p>
              </div>
              <span className="ml-auto rounded-[4px] bg-gray-100 px-2 py-1 text-[10px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                {assignments.length} {assignments.length === 1 ? 'disciplina' : 'disciplinas'}
              </span>
            </div>
          </header>

          <div className="divide-y divide-gray-100 px-3 dark:divide-gray-700 sm:px-4">
            {assignments.map((assignment) => (
              <article
                key={assignment.classSubjectId ?? assignment.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-[5px]"
                    style={{
                      backgroundColor: assignment.subject?.color
                        ? `${assignment.subject.color}20`
                        : '#eef1f4',
                      color: assignment.subject?.color || '#64748b',
                    }}
                  >
                    <BookOpenIcon className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-xs font-semibold text-[#29384a] dark:text-white">
                      {assignment.subject?.name || 'Disciplina'}
                    </h3>
                    <p className="mt-1 truncate text-[10px] text-gray-500 dark:text-gray-400">
                      {assignment.subject?.code || 'Disciplina atribuída'} · {formatScheduleLoad(assignment.scheduledMinutes, assignment.scheduledClassCount)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2 pl-12 sm:pl-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => router.push(`/professor/attendance?classSubjectId=${assignment.id}`)}
                  >
                    Frequência
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => router.push(`/professor/grades?classSubjectId=${assignment.id}`)}
                  >
                    Notas
                  </Button>
                </div>
              </article>
            ))}
          </div>
          <footer className="border-t border-gray-100 px-4 py-3 text-[10px] text-gray-500 dark:border-gray-700 dark:text-gray-400">
            Os atalhos mantêm o contexto da disciplina selecionada.
          </footer>
        </section>

        <section className="overflow-hidden rounded-[6px] border border-[#dce2e8] bg-white dark:border-gray-700 dark:bg-gray-800">
          <header className="border-b border-gray-100 px-4 py-4 dark:border-gray-700 sm:px-5">
            <h2 className="text-sm font-semibold text-[#1d2b3c] dark:text-white">Grade semanal</h2>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">Horários cadastrados para esta turma.</p>
          </header>
          {isLoadingSchedules ? (
            <div className="flex min-h-36 items-center justify-center">
              <LoadingSpinner size="sm" text="Carregando horários..." />
            </div>
          ) : isSchedulesError ? (
            <p className="px-5 py-8 text-center text-xs text-gray-500 dark:text-gray-400">
              Não foi possível carregar a grade agora.
            </p>
          ) : classSchedules.length > 0 ? (
            <div className="divide-y divide-gray-100 px-4 dark:divide-gray-700 sm:px-5">
              {classSchedules.map((schedule) => (
                <article key={schedule.id} className="grid grid-cols-[82px_10px_minmax(0,1fr)] items-center gap-3 py-3">
                  <div>
                    <p className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">
                      {classSchedulesService.translateDayOfWeek(schedule.dayOfWeek).replace('-feira', '')}
                    </p>
                    <p className="mt-1 text-[10px] tabular-nums text-gray-500 dark:text-gray-400">
                      {schedule.startTime.slice(0, 5)}–{schedule.endTime.slice(0, 5)}
                    </p>
                  </div>
                  <span className="h-2 w-2 rounded-full bg-[#248c4c] ring-2 ring-[#e8f4ec] dark:ring-green-900/40" />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium text-[#29384a] dark:text-white">
                      {schedule.classSubject?.subject?.name || 'Disciplina'}
                    </p>
                    <p className="mt-1 truncate text-[10px] text-gray-500 dark:text-gray-400">
                      {schedule.effectiveRoom || 'Sala não informada'}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="flex min-h-36 flex-col items-center justify-center gap-2 px-5 text-center">
              <ClockIcon className="h-6 w-6 text-gray-400" />
              <p className="text-xs font-medium text-gray-600 dark:text-gray-300">Sem horários definidos</p>
              <p className="text-[10px] text-gray-500 dark:text-gray-400">Os horários aparecerão aqui quando forem cadastrados.</p>
            </div>
          )}
          <footer className="border-t border-gray-100 px-4 py-3 dark:border-gray-700">
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#176d3b] hover:underline dark:text-green-300"
              onClick={() => router.push('/professor/my-schedule')}
            >
              Abrir minha grade <ArrowRightIcon className="h-3.5 w-3.5" />
            </button>
          </footer>
        </section>
      </div>

      <section className="overflow-hidden rounded-[6px] border border-[#dce2e8] bg-white dark:border-gray-700 dark:bg-gray-800">
        <header className="flex flex-col gap-2 border-b border-gray-100 px-4 py-4 dark:border-gray-700 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-[#1d2b3c] dark:text-white">Alunos da turma</h2>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
              {studentCount} {studentCount === 1 ? 'matrícula ativa' : 'matrículas ativas'} nesta turma.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span className="text-[10px] text-gray-500 dark:text-gray-400">
              {isLoadingEnrollments ? 'Carregando lista...' : `${Math.min(visibleEnrollments.length, enrollments.length)} de ${enrollments.length} alunos`}
            </span>
            {!isLoadingEnrollments && enrollments.length > 6 && (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#176d3b] hover:underline dark:text-green-300"
                onClick={() => setShowAllStudents((current) => !current)}
              >
                {showAllStudents ? 'Mostrar menos' : 'Ver todos'}
                <ChevronRightIcon className={`h-3.5 w-3.5 transition-transform ${showAllStudents ? '-rotate-90' : 'rotate-90'}`} />
              </button>
            )}
          </div>
        </header>
        {isLoadingEnrollments ? (
          <div className="flex min-h-28 items-center justify-center">
            <LoadingSpinner size="sm" text="Carregando alunos..." />
          </div>
        ) : isEnrollmentsError ? (
          <p className="px-5 py-8 text-center text-xs text-gray-500 dark:text-gray-400">
            Não foi possível carregar a lista de alunos agora. Os atalhos de frequência continuam disponíveis.
          </p>
        ) : enrollments.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 sm:p-4">
            {visibleEnrollments.map((enrollment) => {
              const student = enrollment.student;
              const studentName = `${student?.firstName ?? ''} ${student?.lastName ?? ''}`.trim() || 'Aluno';
              const initials = studentName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

              return (
                <article key={enrollment.id} className="flex min-w-0 items-center gap-3 rounded-[5px] border border-gray-100 px-3 py-2.5 dark:border-gray-700">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#eef8f1] text-[10px] font-semibold text-[#176d3b] dark:bg-green-900/30 dark:text-green-300">
                    {initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium text-[#29384a] dark:text-white">{studentName}</p>
                    <p className="mt-1 truncate text-[9px] text-gray-500 dark:text-gray-400">
                      Matrícula {student?.registrationNumber || student?.enrollmentNumber || 'não informada'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-[4px] bg-[#eef8f1] px-2 py-1 text-[9px] font-medium text-[#176d3b] dark:bg-green-900/30 dark:text-green-300">
                    Ativo
                  </span>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="px-5 py-8 text-center">
            <CheckCircleIcon className="mx-auto mb-2 h-6 w-6 text-gray-400" />
            <p className="text-xs font-medium text-gray-600 dark:text-gray-300">Nenhum aluno listado</p>
          </div>
        )}
      </section>
    </div>
  );
}
