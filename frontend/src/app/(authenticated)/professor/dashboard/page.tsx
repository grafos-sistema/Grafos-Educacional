'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AcademicCapIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import { useAuthStore } from '@/stores/authStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Button } from '@/components/ui/Button';
import { useTeacherClassSubjects } from '@/hooks/useTeacherClassSubjects';
import { useTeacherSubjects } from '@/hooks/useTeacherSubjects';
import { classSchedulesService } from '@/services/class-schedules.service';
import { formatScheduleLoad } from '@/lib/schedule-load';
import { ROLE_LABELS } from '@/constants/roles';
import { DashboardEmpty, DashboardPageHeader, DashboardSection, DashboardStat } from '@/components/dashboard/DashboardUI';

const WEEKDAY_BY_NAME: Record<string, string> = {
  Monday: 'MONDAY',
  Tuesday: 'TUESDAY',
  Wednesday: 'WEDNESDAY',
  Thursday: 'THURSDAY',
  Friday: 'FRIDAY',
  Saturday: 'SATURDAY',
  Sunday: 'SUNDAY',
};

function getSchoolWeekday(date: Date) {
  const name = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    timeZone: 'America/Fortaleza',
  }).format(date);
  return WEEKDAY_BY_NAME[name] ?? 'MONDAY';
}

function getGreeting(date: Date) {
  const hour = Number(new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone: 'America/Fortaleza',
  }).format(date));

  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export default function ProfessorDashboard() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { data: teacherAssignments = [], isLoading: isLoadingAssignments } = useTeacherClassSubjects();
  const { data: assignedSubjects = [], isLoading: isLoadingSubjects } = useTeacherSubjects();

  const teacherAssignmentIds = useMemo(
    () => teacherAssignments.map((assignment) => assignment.id).sort(),
    [teacherAssignments],
  );

  const { data: scheduleItems = [], isLoading: isLoadingSchedule, isError: scheduleError } = useQuery({
    queryKey: ['teacher-dashboard-schedule', teacherAssignmentIds],
    queryFn: async () => {
      const schedulesByAssignment = await Promise.all(
        teacherAssignments.map(async (assignment) => {
          const schedules = await classSchedulesService.getClassSubjectSchedules(assignment.id);
          return schedules.map((schedule) => ({
            id: schedule.id,
            classId: assignment.classId,
            dayOfWeek: schedule.dayOfWeek,
            startTime: schedule.startTime,
            endTime: schedule.endTime,
            room: schedule.effectiveRoom || schedule.room,
            className: assignment.class.name,
            subjectName:
              assignment.subject?.name ||
              schedule.classSubject?.subject?.name ||
              assignment.assignmentLabel ||
              'Disciplina',
          }));
        }),
      );

      return schedulesByAssignment.flat().sort((a, b) => a.startTime.localeCompare(b.startTime));
    },
    enabled: Boolean(user?.teacherProfile?.id) && !isLoadingAssignments,
    staleTime: 2 * 60 * 1000,
  });

  const classGroups = useMemo(() => {
    const groups = new Map<string, {
      classId: string;
      name: string;
      studentCount: number;
      subjects: string[];
    }>();

    teacherAssignments.forEach((assignment) => {
      const existing = groups.get(assignment.classId);
      const subjectName = assignment.subject?.name || 'Disciplina não informada';

      if (existing) {
        if (!existing.subjects.includes(subjectName)) existing.subjects.push(subjectName);
        return;
      }

      groups.set(assignment.classId, {
        classId: assignment.classId,
        name: assignment.class?.name || 'Turma sem nome',
        studentCount: assignment.class?._count?.enrollments || 0,
        subjects: [subjectName],
      });
    });

    return Array.from(groups.values());
  }, [teacherAssignments]);

  const scheduledMinutes = teacherAssignments.reduce((total, item) => total + (item.scheduledMinutes ?? 0), 0);
  const scheduledClassCount = teacherAssignments.reduce((total, item) => total + (item.scheduledClassCount ?? 0), 0);
  const totalStudents = classGroups.reduce((total, group) => total + group.studentCount, 0);
  const totalSubjects = new Set(assignedSubjects.map((item) => item.subjectId)).size;

  const agenda = useMemo(() => {
    const now = new Date();
    const todayWeekday = getSchoolWeekday(now);
    const scheduledDays = new Set(scheduleItems.map((item) => item.dayOfWeek));
    let date = now;
    let weekday = todayWeekday;

    if (scheduleItems.length > 0 && !scheduledDays.has(todayWeekday)) {
      for (let offset = 1; offset <= 7; offset += 1) {
        const candidate = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
        const candidateWeekday = getSchoolWeekday(candidate);
        if (scheduledDays.has(candidateWeekday)) {
          date = candidate;
          weekday = candidateWeekday;
          break;
        }
      }
    }

    return { date, weekday, isToday: getSchoolWeekday(now) === weekday };
  }, [scheduleItems]);

  const todayLessons = scheduleItems.filter((item) => item.dayOfWeek === agenda.weekday);
  const classesWithoutSchedule = classGroups.filter((group) =>
    !teacherAssignments
      .filter((assignment) => assignment.classId === group.classId)
      .some((assignment) => scheduleItems.some((item) => item.classId === assignment.classId)),
  );
  const agendaDateLabel = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Fortaleza',
  }).format(agenda.date);

  if (!user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingSpinner size="lg" text="Carregando seu portal..." />
      </div>
    );
  }

  const quickActions = [
    { title: 'Lançar notas', description: 'Atualize as avaliações dos alunos', icon: ClipboardDocumentCheckIcon, href: '/professor/grades' },
    { title: 'Registrar frequência', description: 'Marque a presença da turma', icon: ClockIcon, href: '/professor/attendance' },
    { title: 'Registrar conteúdo', description: 'Informe o que foi trabalhado', icon: BookOpenIcon, href: '/professor/lesson-contents' },
  ];

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        eyebrow="Portal do professor"
        title="Dashboard"
        description={
          <>
            <span className="block font-medium text-primary-700 dark:text-primary-300">
              {ROLE_LABELS[user.activeProfile ?? user.role] ?? 'Professor'}
            </span>
            <span className="mt-1 block">Acompanhe sua agenda e acesse as tarefas da rotina escolar.</span>
          </>
        }
      />

      <section className="rounded-[6px] border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary-700 dark:text-primary-300">
              <CalendarDaysIcon className="h-4 w-4" aria-hidden="true" />
              {agenda.isToday ? 'Agenda de hoje' : 'Próximo dia com aula'}
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              {getGreeting(new Date())}, Prof. {user.firstName}
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              {agendaDateLabel.charAt(0).toLocaleUpperCase('pt-BR') + agendaDateLabel.slice(1)}
              {todayLessons.length > 0 ? ` · ${todayLessons.length} ${todayLessons.length === 1 ? 'aula prevista' : 'aulas previstas'}` : ''}
            </p>
          </div>
          <Button onClick={() => router.push('/professor/attendance')} leftIcon={<ClockIcon className="h-4 w-4" />}>
            Registrar frequência
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardStat label="Minhas turmas" value={isLoadingAssignments ? '…' : classGroups.length} helper="Turmas vinculadas" icon={UserGroupIcon} tone="blue" onClick={() => router.push('/professor/my-classes')} />
        <DashboardStat label="Disciplinas" value={isLoadingSubjects ? '…' : totalSubjects} helper="Componentes vinculados" icon={BookOpenIcon} tone="green" onClick={() => router.push('/professor/my-subjects')} />
        <DashboardStat label="Alunos" value={isLoadingAssignments ? '…' : totalStudents} helper="Nas suas turmas" icon={AcademicCapIcon} tone="purple" />
        <DashboardStat label="Carga semanal" value={formatScheduleLoad(scheduledMinutes, scheduledClassCount)} helper="Calculada pela grade de horários" icon={ClockIcon} tone="amber" onClick={() => router.push('/professor/my-schedule')} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,1fr)]">
        <DashboardSection
          title="Próximas aulas"
          description={agendaDateLabel.charAt(0).toLocaleUpperCase('pt-BR') + agendaDateLabel.slice(1)}
          action={<Button variant="ghost" size="sm" onClick={() => router.push('/professor/my-schedule')} rightIcon={<ArrowRightIcon className="h-4 w-4" />}>Ver minha grade</Button>}
        >
          {isLoadingAssignments || isLoadingSchedule ? (
            <div className="flex justify-center py-8"><LoadingSpinner size="md" text="Carregando aulas..." /></div>
          ) : scheduleError ? (
            <p className="rounded-[5px] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              Não foi possível carregar a agenda agora. Acesse Minha Grade para consultar seus horários.
            </p>
          ) : todayLessons.length === 0 ? (
            <DashboardEmpty
              icon={CalendarDaysIcon}
              title="Nenhuma aula prevista para este dia"
              description="Os horários cadastrados para suas turmas aparecerão aqui. Você pode consultar outros dias em Minha Grade."
            />
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {todayLessons.slice(0, 5).map((lesson) => (
                <div key={lesson.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="w-24 shrink-0">
                    <strong className="block text-sm font-semibold text-gray-900 dark:text-white">{lesson.startTime}</strong>
                    <span className="text-xs text-gray-500 dark:text-gray-400">até {lesson.endTime}</span>
                  </div>
                  <span className="h-9 w-1 shrink-0 rounded-full bg-primary-600" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate text-sm font-semibold text-gray-900 dark:text-white">{lesson.subjectName}</strong>
                    <span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-gray-400">
                      {lesson.className}{lesson.room ? ` · ${lesson.room}` : ''}
                    </span>
                  </div>
                </div>
              ))}
              {todayLessons.length > 5 && (
                <button type="button" className="pt-3 text-sm font-medium text-primary-700 hover:underline dark:text-primary-300" onClick={() => router.push('/professor/my-schedule')}>
                  Ver mais {todayLessons.length - 5} aulas na grade
                </button>
              )}
            </div>
          )}
        </DashboardSection>

        <DashboardSection title="Precisa de atenção" description="Pendências reais da sua rotina.">
          {isLoadingAssignments || isLoadingSchedule ? (
            <div className="flex justify-center py-8"><LoadingSpinner size="md" /></div>
          ) : classesWithoutSchedule.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3 rounded-[5px] border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
                <ExclamationTriangleIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                <div><strong className="block text-sm text-gray-900 dark:text-white">{classesWithoutSchedule.length} {classesWithoutSchedule.length === 1 ? 'turma sem horário' : 'turmas sem horário'}</strong><span className="mt-1 block text-xs text-gray-600 dark:text-gray-300">Confira se a grade de horários foi cadastrada pela direção ou coordenação.</span></div>
              </div>
              {classesWithoutSchedule.slice(0, 3).map((group) => (
                <button key={group.classId} type="button" onClick={() => router.push('/professor/my-schedule')} className="flex w-full items-center gap-3 rounded-[5px] border border-gray-200 p-3 text-left hover:border-primary-300 dark:border-gray-700">
                  <span className="min-w-0 flex-1"><strong className="block truncate text-sm text-gray-900 dark:text-white">{group.name}</strong><span className="text-xs text-gray-500 dark:text-gray-400">{group.subjects.join(' · ')}</span></span>
                  <ArrowRightIcon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-[5px] border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
              <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
              <div><strong className="block text-sm text-gray-900 dark:text-white">Tudo certo com seus horários</strong><span className="mt-1 block text-xs text-gray-600 dark:text-gray-300">Suas turmas vinculadas têm horários cadastrados.</span></div>
            </div>
          )}
        </DashboardSection>
      </div>

      <DashboardSection title="Acesso rápido" description="Atalhos para as tarefas mais usadas.">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button key={action.title} type="button" onClick={() => router.push(action.href)} className="group flex items-center gap-3 rounded-[5px] border border-gray-200 p-3 text-left transition hover:border-primary-300 hover:bg-primary-50/40 dark:border-gray-700 dark:hover:border-primary-700 dark:hover:bg-primary-950/20">
                <span className="rounded-[5px] bg-gray-100 p-2.5 text-gray-700 group-hover:bg-primary-100 group-hover:text-primary-700 dark:bg-gray-700 dark:text-gray-200 dark:group-hover:bg-primary-950 dark:group-hover:text-primary-300"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1"><strong className="block text-sm text-gray-900 dark:text-white">{action.title}</strong><span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-gray-400">{action.description}</span></span>
                <ArrowRightIcon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </DashboardSection>
    </div>
  );
}
