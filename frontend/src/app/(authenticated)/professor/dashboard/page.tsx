'use client';

import { useMemo, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline';
import { useAuthStore } from '@/stores/authStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useTeacherClassSubjects } from '@/hooks/useTeacherClassSubjects';
import { classSchedulesService } from '@/services/class-schedules.service';
import { gradesService } from '@/services/grades.service';
import { worksheetsService } from '@/services/worksheets.service';
import { GradeStatus } from '@/types/grade.types';
import styles from '@/components/teacher-portal/TeacherPortalOverview.module.css';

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

function getDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function SectionHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className={styles.sectionHeading}>
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

function StatCard({
  label,
  value,
  helper,
  tone,
}: {
  label: string;
  value: string;
  helper: string;
  tone: 'green' | 'amber' | 'blue';
}) {
  return (
    <article className={`${styles.statCard} ${styles[`tone_${tone}`]}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{helper}</small>
    </article>
  );
}

export default function ProfessorDashboard() {
  const router = useRouter();
  const { user } = useAuthStore();
  const teacherId = user?.teacherProfile?.id;
  const { data: teacherAssignments = [], isLoading: isLoadingAssignments } = useTeacherClassSubjects();

  const teacherAssignmentIds = useMemo(
    () => teacherAssignments.map((assignment) => assignment.id).sort(),
    [teacherAssignments],
  );

  const {
    data: scheduleItems = [],
    isLoading: isLoadingSchedule,
    isError: scheduleError,
  } = useQuery({
    queryKey: ['teacher-dashboard-schedule', teacherAssignmentIds],
    queryFn: async () => {
      const schedulesByAssignment = await Promise.all(
        teacherAssignments.map(async (assignment) => {
          const schedules = await classSchedulesService.getClassSubjectSchedules(assignment.id);
          return schedules.map((schedule) => ({
            id: schedule.id,
            classId: assignment.classId,
            classSubjectId: assignment.id,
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
    enabled: Boolean(teacherId) && !isLoadingAssignments,
    staleTime: 2 * 60 * 1000,
  });

  const { data: pendingGrades, isLoading: isLoadingGrades, isError: gradesError } = useQuery({
    queryKey: ['teacher-dashboard-pending-grades', teacherId],
    queryFn: async () => {
      if (!teacherId) return 0;
      const result = await gradesService.findAllFromApi({
        teacherId,
        status: GradeStatus.PENDING,
        limit: 1000,
      });
      return result.meta.total;
    },
    enabled: Boolean(teacherId),
    staleTime: 2 * 60 * 1000,
  });

  const { data: activities, isLoading: isLoadingActivities, isError: activitiesError } = useQuery({
    queryKey: ['teacher-dashboard-activities', teacherId],
    queryFn: async () => {
      if (!teacherId) return [];
      const result = await worksheetsService.findAll({
        authorId: teacherId,
        isTemplate: false,
        limit: 100,
      });
      return result.data;
    },
    enabled: Boolean(teacherId),
    staleTime: 2 * 60 * 1000,
  });

  const classGroups = useMemo(() => {
    const groups = new Map<string, { classId: string; name: string; subjects: string[]; assignmentIds: string[] }>();

    teacherAssignments.forEach((assignment) => {
      const current = groups.get(assignment.classId);
      const subjectName = assignment.subject?.name || 'Disciplina não informada';
      if (current) {
        if (!current.subjects.includes(subjectName)) current.subjects.push(subjectName);
        current.assignmentIds.push(assignment.id);
        return;
      }
      groups.set(assignment.classId, {
        classId: assignment.classId,
        name: assignment.class?.name || 'Turma sem nome',
        subjects: [subjectName],
        assignmentIds: [assignment.id],
      });
    });

    return Array.from(groups.values());
  }, [teacherAssignments]);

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
    group.assignmentIds.every((assignmentId) =>
      !scheduleItems.some((item) => item.classSubjectId === assignmentId),
    ),
  );
  const agendaDateLabel = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Fortaleza',
  }).format(agenda.date);
  const agendaEyebrow = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    timeZone: 'America/Fortaleza',
  }).format(agenda.date).toLocaleUpperCase('pt-BR');

  const todayKey = getDateKey(new Date());
  const upcomingActivities = (activities ?? [])
    .filter((activity) => activity.activityDate && activity.activityDate.slice(0, 10) >= todayKey)
    .sort((a, b) => (a.activityDate ?? '').localeCompare(b.activityDate ?? ''));
  const nextActivityDate = upcomingActivities[0]?.activityDate;
  const nextActivityLabel = nextActivityDate
    ? new Date(`${nextActivityDate.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')
    : undefined;
  const activityHelper = isLoadingActivities
    ? 'Consultando prazos'
    : activitiesError
      ? 'Não foi possível consultar'
      : nextActivityLabel
        ? `Próximo prazo: ${nextActivityLabel}`
        : 'Nenhum prazo futuro';

  if (!user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingSpinner size="lg" text="Carregando seu portal..." />
      </div>
    );
  }

  const attentionItems: Array<{
    count: string;
    title: string;
    detail: string;
    tone: 'attentionCount' | 'attentionBlue' | 'attentionGray';
    href: string;
  }> = [];
  if ((pendingGrades ?? 0) > 0) {
    attentionItems.push({
      count: String(pendingGrades),
      title: 'Notas para lançar',
      detail: 'Revise as notas pendentes',
      tone: 'attentionCount',
      href: '/professor/grades',
    });
  }
  if (upcomingActivities.length > 0) {
    attentionItems.push({
      count: String(upcomingActivities.length),
      title: 'Atividades abertas',
      detail: nextActivityLabel ? `Próximo prazo · ${nextActivityLabel}` : 'Acompanhe os prazos',
      tone: 'attentionBlue',
      href: '/professor/worksheets',
    });
  }
  classesWithoutSchedule.slice(0, 1).forEach((group) => {
    attentionItems.push({
      count: '1',
      title: 'Turma sem horário',
      detail: group.name,
      tone: 'attentionGray',
      href: '/professor/my-schedule',
    });
  });

  const quickActions = [
    { title: 'Lançar notas', description: 'Atualize as avaliações', icon: ClipboardDocumentCheckIcon, href: '/professor/grades' },
    { title: 'Registrar frequência', description: 'Marque a presença da turma', icon: ClockIcon, href: '/professor/attendance' },
    { title: 'Registrar conteúdo', description: 'Informe o que foi trabalhado', icon: DocumentTextIcon, href: '/professor/lesson-contents' },
  ];

  return (
    <div className={styles.designRoot}>
      <header className={styles.pageHeading}>
        <div>
          <span className={styles.eyebrow}>PORTAL DO PROFESSOR</span>
          <h1>Dashboard</h1>
          <p>Acompanhe sua rotina e resolva primeiro o que precisa de atenção.</p>
        </div>
      </header>

      <div className={styles.welcomeRow}>
        <div>
          <span className={styles.eyebrow}>{agendaEyebrow}</span>
          <h2>{getGreeting(new Date())}, Prof. {user.firstName}</h2>
          <p>
            Você tem {todayLessons.length} {todayLessons.length === 1 ? 'aula' : 'aulas'} {agenda.isToday ? 'hoje' : `em ${agendaDateLabel.split(',')[0]}`}.
            {' '}Veja o que vem a seguir e acesse as tarefas do dia.
          </p>
        </div>
        <button type="button" className={styles.buttonPrimary} onClick={() => router.push('/professor/attendance')}>
          <CheckCircleIcon aria-hidden="true" /> Registrar frequência
        </button>
      </div>

      <div className={styles.statsGrid}>
        <StatCard
          label={agenda.isToday ? 'Aulas de hoje' : 'Próximas aulas'}
          value={isLoadingAssignments || isLoadingSchedule ? '…' : String(todayLessons.length)}
          helper={todayLessons.length ? `Em ${new Set(todayLessons.map((lesson) => lesson.classId)).size} ${new Set(todayLessons.map((lesson) => lesson.classId)).size === 1 ? 'turma' : 'turmas'}` : 'Sem aulas previstas'}
          tone="green"
        />
        <StatCard
          label="Notas pendentes"
          value={isLoadingGrades ? '…' : gradesError ? '—' : String(pendingGrades ?? 0)}
          helper={gradesError ? 'Não foi possível consultar' : 'Notas com status pendente'}
          tone="amber"
        />
        <StatCard
          label="Atividades abertas"
          value={isLoadingActivities ? '…' : activitiesError ? '—' : String(upcomingActivities.length)}
          helper={activityHelper}
          tone="blue"
        />
      </div>

      <div className={styles.dashboardColumns}>
        <section className={styles.panel}>
          <SectionHeading
            title="Próximas aulas"
            description={agenda.isToday ? 'Sua agenda para hoje.' : `Sua agenda para ${agendaDateLabel}.`}
            action={
              <button type="button" className={styles.linkButton} onClick={() => router.push('/professor/my-schedule')}>
                Ver grade <ArrowRightIcon aria-hidden="true" />
              </button>
            }
          />
          {isLoadingAssignments || isLoadingSchedule ? (
            <div className="flex justify-center py-8"><LoadingSpinner size="md" text="Carregando aulas..." /></div>
          ) : scheduleError ? (
            <div className={styles.emptyState} role="status">
              <CalendarDaysIcon aria-hidden="true" />
              <strong>Não foi possível carregar a agenda</strong>
              <span>Acesse Minha Grade para consultar seus horários.</span>
            </div>
          ) : todayLessons.length === 0 ? (
            <div className={styles.emptyState}>
              <CalendarDaysIcon aria-hidden="true" />
              <strong>Nenhuma aula prevista para este dia</strong>
              <span>Os horários cadastrados para suas turmas aparecerão aqui.</span>
            </div>
          ) : (
            <div className={styles.lessonFeed}>
              {todayLessons.slice(0, 5).map((lesson) => (
                <article key={lesson.id} className={styles.feedRow}>
                  <div className={styles.timeBadge}>
                    <strong>{lesson.startTime}</strong>
                    <small>{lesson.endTime}</small>
                  </div>
                  <div className={styles.feedCopy}>
                    <strong>{lesson.subjectName}</strong>
                    <span>{lesson.className}{lesson.room ? ` · ${lesson.room}` : ''}</span>
                  </div>
                  <ChevronRightIcon className={styles.rowChevron} aria-hidden="true" />
                </article>
              ))}
              {todayLessons.length > 5 && (
                <button type="button" className={styles.linkButton} onClick={() => router.push('/professor/my-schedule')}>
                  Ver mais {todayLessons.length - 5} aulas
                </button>
              )}
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <SectionHeading title="Precisa de atenção" description="Pendências que você pode resolver agora." />
          {isLoadingGrades || isLoadingActivities || isLoadingAssignments || isLoadingSchedule ? (
            <div className="flex justify-center py-8"><LoadingSpinner size="md" /></div>
          ) : attentionItems.length > 0 ? (
            <div className={styles.attentionList}>
              {attentionItems.map((item) => (
                <button type="button" key={`${item.title}-${item.detail}`} onClick={() => router.push(item.href)}>
                  <span className={`${styles.attentionCount} ${item.tone === 'attentionCount' ? '' : styles[item.tone]}`}>{item.count}</span>
                  <span><strong>{item.title}</strong><small>{item.detail}</small></span>
                  <ChevronRightIcon aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : (
            <div className={styles.attentionEmpty}>
              <CheckCircleIcon aria-hidden="true" />
              <span>Tudo certo. Não há pendências para resolver agora.</span>
            </div>
          )}
        </section>
      </div>

      <section className={styles.panel}>
        <SectionHeading title="Acesso rápido" description="Atalhos para as tarefas mais usadas." />
        <div className={styles.quickLinks}>
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button type="button" key={action.title} onClick={() => router.push(action.href)}>
                <Icon aria-hidden="true" />
                <span><strong>{action.title}</strong><small>{action.description}</small></span>
                <ArrowRightIcon aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
