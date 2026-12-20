'use client';

import { Fragment, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useAuthStore } from '@/stores/authStore';
import { classSchedulesService } from '@/services/class-schedules.service';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { DatePickerInput } from '@/components/ui/DatePickerInput';
import { useTeacherClassSubjects } from '@/hooks/useTeacherClassSubjects';
import { DAYS_OF_WEEK, getRelativeWeekDayPosition, getUniqueTimeSlots, sortByTime } from '@/lib/schedule-ui';
import styles from '@/components/teacher-portal/TeacherPortalOverview.module.css';

type EnrichedScheduleItem = {
  classId: string;
  className: string;
  classSubjectId: string;
  subjectName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room?: string;
  effectiveRoom?: string;
};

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

function shiftDate(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() + days);
  return getDateKey(date);
}

function getWeekStart(dateKey: string) {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
}

function formatDateLabel(date: Date) {
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    timeZone: 'America/Fortaleza',
  }).replace('.', '');
}

export default function ProfessorMySchedulePage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const teacherId = user?.teacherProfile?.id;
  const [viewMode, setViewMode] = useState<'grid' | 'agenda'>('grid');
  const [selectedDate, setSelectedDate] = useState(() => getDateKey(new Date()));
  const [selectedItem, setSelectedItem] = useState<EnrichedScheduleItem | null>(null);

  const { data: teacherAssignments = [], isLoading: loadingAssignments } = useTeacherClassSubjects();
  const teacherAssignmentIds = useMemo(
    () => teacherAssignments.map((assignment) => assignment.id).sort(),
    [teacherAssignments],
  );

  const { data: rawSchedule = [], isLoading: loadingSchedule } = useQuery({
    queryKey: ['my-teacher-schedule', teacherAssignmentIds],
    queryFn: async () => {
      const schedulesByAssignment = await Promise.all(
        teacherAssignments.map(async (assignment) => {
          const schedules = await classSchedulesService.getClassSubjectSchedules(assignment.id);
          return schedules.map((schedule) => ({
            classId: assignment.classId,
            className: assignment.class.name,
            classSubjectId: assignment.id,
            subjectName:
              assignment.subject?.name ||
              schedule.classSubject?.subject?.name ||
              assignment.assignmentLabel ||
              'Disciplina',
            dayOfWeek: schedule.dayOfWeek,
            startTime: schedule.startTime,
            endTime: schedule.endTime,
            room: schedule.room,
            effectiveRoom: schedule.effectiveRoom,
          }));
        }),
      );
      return schedulesByAssignment.flat();
    },
    enabled: Boolean(teacherId) && !loadingAssignments,
  });

  const assignmentByClassSubjectId = useMemo(
    () => new Map(teacherAssignments.map((assignment) => [assignment.id, assignment])),
    [teacherAssignments],
  );

  const schedule = useMemo<EnrichedScheduleItem[]>(
    () => rawSchedule.map((item) => {
      const assignment = assignmentByClassSubjectId.get(item.classSubjectId);
      return {
        ...item,
        className: assignment?.class?.name || item.className,
        subjectName: assignment?.subject?.name || item.subjectName,
      };
    }),
    [assignmentByClassSubjectId, rawSchedule],
  );

  const groupedSchedule = useMemo(
    () => DAYS_OF_WEEK.reduce<Record<string, EnrichedScheduleItem[]>>((groups, day) => {
      groups[day.value] = sortByTime(schedule.filter((item) => item.dayOfWeek === day.value));
      return groups;
    }, {}),
    [schedule],
  );

  const visibleDays = useMemo(() => {
    const weekdays = DAYS_OF_WEEK.slice(0, 5);
    const weekend = DAYS_OF_WEEK.slice(5).filter((day) => (groupedSchedule[day.value] ?? []).length > 0);
    return [...weekdays, ...weekend];
  }, [groupedSchedule]);
  const timeSlots = useMemo(() => getUniqueTimeSlots(schedule), [schedule]);

  const weekDays = useMemo(() => {
    const monday = getWeekStart(selectedDate);
    return visibleDays.map((day) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + getRelativeWeekDayPosition(day.value));
      return { ...day, date, dateKey: getDateKey(date), header: `${day.abbr} ${String(date.getDate()).padStart(2, '0')}` };
    });
  }, [selectedDate, visibleDays]);

  const agendaItems = useMemo(
    () => weekDays.flatMap((day) => (groupedSchedule[day.value] ?? []).map((item) => ({ ...item, date: day.date, dateKey: day.dateKey, dayLabel: day.shortLabel })))
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.startTime.localeCompare(b.startTime)),
    [groupedSchedule, weekDays],
  );

  const openAction = (path: string) => {
    if (!selectedItem) return;
    router.push(`${path}?classSubjectId=${encodeURIComponent(selectedItem.classSubjectId)}`);
  };

  return (
    <div className={styles.designRoot}>
      <header className={styles.pageHeading}>
        <div>
          <span className={styles.eyebrow}>PORTAL DO PROFESSOR</span>
          <h1>Minha Grade</h1>
          <p>Consulte sua semana letiva em grade ou acompanhe as aulas em sequência.</p>
        </div>
      </header>

      <section className={styles.panel}>
        <div className={styles.panelToolbar}>
          <div className={styles.segmented} aria-label="Visualização da grade">
            <button type="button" className={viewMode === 'grid' ? styles.segmentActive : ''} onClick={() => setViewMode('grid')} aria-pressed={viewMode === 'grid'}>
              Semana letiva
            </button>
            <button type="button" className={viewMode === 'agenda' ? styles.segmentActive : ''} onClick={() => setViewMode('agenda')} aria-pressed={viewMode === 'agenda'}>
              Agenda
            </button>
          </div>
          <div className={styles.dateControls}>
            <button type="button" className={styles.iconButton} aria-label="Semana anterior" onClick={() => setSelectedDate((date) => shiftDate(date, -7))}>
              <ChevronLeftIcon aria-hidden="true" />
            </button>
            <button type="button" className={styles.iconButton} aria-label="Próxima semana" onClick={() => setSelectedDate((date) => shiftDate(date, 7))}>
              <ChevronRightIcon aria-hidden="true" />
            </button>
            <DatePickerInput
              type="date"
              value={selectedDate}
              onChange={(event) => { if (event.target.value) setSelectedDate(event.target.value); }}
              aria-label="Filtrar por data"
              leftIcon={null}
              className="!h-[35px] !min-h-[35px] w-[174px] !px-2 text-xs"
            />
          </div>
        </div>

        {loadingAssignments || loadingSchedule ? (
          <div className={styles.emptyState}><LoadingSpinner size="md" text="Carregando sua grade..." /></div>
        ) : schedule.length === 0 ? (
          <div className={styles.emptyState}>
            <CalendarDaysIcon aria-hidden="true" />
            <strong>Nenhum horário cadastrado</strong>
            <span>Os horários das turmas e disciplinas vinculadas ao seu perfil aparecerão aqui.</span>
          </div>
        ) : viewMode === 'grid' ? (
          <div className={styles.weekGridViewport}>
            <div className={styles.weekGrid} style={{ gridTemplateColumns: `75px repeat(${weekDays.length}, minmax(0, 1fr))` }}>
              <div className={styles.weekCorner}>HORÁRIO</div>
              {weekDays.map((day) => <div className={styles.weekDayHead} key={day.value}>{day.header}</div>)}
              {timeSlots.map((time) => (
                <Fragment key={time}>
                  <span className={styles.weekTime}>{time}</span>
                  {weekDays.map((day) => {
                    const lessons = (groupedSchedule[day.value] ?? []).filter((item) => item.startTime === time);
                    return (
                      <div className={styles.weekCell} key={`${day.value}-${time}`}>
                        {lessons.map((lesson) => (
                          <button type="button" className={styles.weekLesson} key={`${lesson.classSubjectId}-${lesson.startTime}`} onClick={() => setSelectedItem(lesson)}>
                            <strong>{lesson.subjectName}</strong>
                            <small>{lesson.className}</small>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </Fragment>
              ))}
            </div>
          </div>
        ) : agendaItems.length > 0 ? (
          <div className={styles.agendaList}>
            {agendaItems.map((item) => (
              <article className={styles.agendaRow} key={`${item.classSubjectId}-${item.dateKey}-${item.startTime}`}>
                <div className={styles.dateColumn}><strong>{formatDateLabel(item.date)}</strong><small>{item.dayLabel}</small></div>
                <time>{item.startTime}–{item.endTime}</time>
                <div className={styles.agendaCopy}>
                  <strong>{item.subjectName}</strong>
                  <small>{item.className}{item.effectiveRoom ? ` · Sala ${item.effectiveRoom}` : item.room ? ` · ${item.room}` : ''}</small>
                </div>
                <button type="button" className={styles.iconButton} aria-label={`Ver ${item.subjectName}, ${item.className}`} onClick={() => setSelectedItem(item)}>
                  <ChevronRightIcon aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <CalendarDaysIcon aria-hidden="true" />
            <strong>Sem aulas nesta semana</strong>
            <span>Escolha outra semana para consultar os horários das suas turmas.</span>
          </div>
        )}

        <div className={styles.panelFoot}>Os horários seguem a grade das suas turmas e disciplinas.</div>
      </section>

      {selectedItem && (
        <div className={styles.detailOverlay} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedItem(null); }}>
          <section className={styles.detailDialog} role="dialog" aria-modal="true" aria-labelledby="teacher-schedule-detail-title">
            <header className={styles.detailHeader}>
              <div>
                <h2 id="teacher-schedule-detail-title">{selectedItem.subjectName}</h2>
                <p>{selectedItem.className} · {selectedItem.startTime}–{selectedItem.endTime}</p>
              </div>
              <button type="button" className={styles.iconButton} aria-label="Fechar detalhes" onClick={() => setSelectedItem(null)}><XMarkIcon aria-hidden="true" /></button>
            </header>
            <div className={styles.detailBody}>
              <p>Consulte as rotinas desta aula ou acesse diretamente a ação que deseja realizar.</p>
              {selectedItem.effectiveRoom && <p>Sala {selectedItem.effectiveRoom}</p>}
              {!selectedItem.effectiveRoom && selectedItem.room && <p>{selectedItem.room}</p>}
            </div>
            <footer className={styles.detailActions}>
              <button type="button" className={styles.buttonSecondary} onClick={() => openAction('/professor/attendance')}>Registrar frequência</button>
              <button type="button" className={styles.buttonSecondary} onClick={() => openAction('/professor/lesson-contents')}>Registrar conteúdo</button>
              <button type="button" className={styles.buttonPrimary} onClick={() => openAction('/professor/lesson-plans')}>Plano de aula <ArrowRightIcon aria-hidden="true" /></button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
