'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpenIcon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardDocumentCheckIcon,
} from '@heroicons/react/24/outline';
import { DatePickerInput } from '@/components/ui/DatePickerInput';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { classSchedulesService } from '@/services/class-schedules.service';
import { enrollmentsService } from '@/services/enrollments.service';
import { useLearnerPortalTarget } from './shared/useLearnerPortalTarget';
import { ResponsibleChildContext } from '@/components/parents/ResponsibleChildContext';
import styles from './student-portal.module.css';

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const pad = (value: number) => String(value).padStart(2, '0');
const dateValue = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const readDate = (value: string) => new Date(`${value}T12:00:00`);

function weekDays(value: string) {
  const selected = readDate(value);
  selected.setDate(selected.getDate() - ((selected.getDay() + 6) % 7));
  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(selected);
    date.setDate(selected.getDate() + index);
    return date;
  });
}

interface StudentAgendaProps {
  view: 'dashboard' | 'schedule';
  studentUserId?: string;
  embedded?: boolean;
}

export default function StudentAgenda({ view, studentUserId, embedded = false }: StudentAgendaProps) {
  const router = useRouter();
  const { learner, studentId, isLoading: loadingLearner, isError: learnerError } = useLearnerPortalTarget(studentUserId);
  const [selectedDate, setSelectedDate] = useState(() => dateValue(new Date()));
  const userSelectedDate = useRef(false);
  const initialDateAdjusted = useRef(false);

  const { data: ownEnrollment, isLoading: loadingEnrollment, isError: enrollmentError } = useQuery({
    queryKey: ['student-agenda-enrollment', studentId],
    queryFn: async () => {
      if (!studentId) return null;
      const response = await enrollmentsService.findAll({ studentId, isActive: true, limit: 1000 });
      return response.data.find((item) => item.class) ?? null;
    },
    enabled: Boolean(studentId && !studentUserId),
  });

  const enrollment = studentUserId
    ? learner?.studentProfile?.classEnrollments?.find((item) => item.class)
    : ownEnrollment;
  const classId = enrollment?.classId ?? enrollment?.class?.id;
  const { data: schedules = [], isLoading: loadingSchedules, isError: scheduleError } = useQuery({
    queryKey: ['student-agenda-schedules', classId],
    queryFn: () => classId ? classSchedulesService.getClassSchedulesFromApi(classId) : Promise.resolve([]),
    enabled: Boolean(classId),
  });

  useEffect(() => {
    if (loadingEnrollment || loadingSchedules || !classId || initialDateAdjusted.current) return;
    initialDateAdjusted.current = true;
    if (userSelectedDate.current || schedules.length === 0) return;

    const today = new Date();
    const nextClassDay = Array.from({ length: 7 }, (_, offset) => {
      const date = new Date(today);
      date.setDate(today.getDate() + offset);
      return date;
    }).find((date) => schedules.some((schedule) => schedule.dayOfWeek === DAYS[date.getDay()]));

    if (nextClassDay) setSelectedDate(dateValue(nextClassDay));
  }, [classId, loadingEnrollment, loadingSchedules, schedules]);

  const agendaDate = selectedDate || '2000-01-03';
  const weekdays = useMemo(() => weekDays(agendaDate), [agendaDate]);
  const selectedDay = readDate(agendaDate);
  const selectedSchedules = useMemo(() => {
    const day = DAYS[selectedDay.getDay()];
    return schedules
      .filter((schedule) => schedule.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [schedules, selectedDay]);
  const classLabel = enrollment?.class?.name;
  const shiftLabel = (enrollment?.class as { shift?: string } | undefined)?.shift;
  const studentName = [learner?.firstName, learner?.lastName].filter(Boolean).join(' ') || 'estudante';
  const headingDate = selectedDay.toLocaleDateString('pt-BR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  const moveDay = (offset: number) => {
    const next = readDate(selectedDate);
    next.setDate(next.getDate() + offset);
    userSelectedDate.current = true;
    setSelectedDate(dateValue(next));
  };

  const chooseDate = (value: string) => {
    userSelectedDate.current = true;
    setSelectedDate(value);
  };

  const isLoading = loadingLearner || loadingEnrollment || loadingSchedules || !selectedDate;
  const hasError = learnerError || enrollmentError || scheduleError;
  const Root = embedded ? 'section' : 'main';

  return (
    <Root className={`${styles.portal} ${styles.main} ${embedded ? styles.embeddedMain : ''}`}>
      {!embedded && <div className={styles.pageHeading}>
        <div>
          <div className={styles.overline}>{view === 'dashboard' ? 'PORTAL DO ALUNO' : 'ROTINA ESCOLAR'}</div>
          <h1>{view === 'dashboard' ? `Olá, ${studentName}` : 'Meus horários'}</h1>
          <p>{view === 'dashboard' ? 'Veja suas aulas e consulte os próximos dias.' : 'Consulte sua grade e veja as aulas em qualquer data.'}</p>
        </div>
        {classLabel && (
          <div className={styles.classTag}>
            {classLabel}{shiftLabel && <><span />{shiftLabel}</>}
          </div>
        )}
      </div>}
      {studentUserId && <ResponsibleChildContext childId={studentUserId} />}

      {isLoading ? (
        <section className={`${styles.panel} ${styles.emptySchedule}`}><LoadingSpinner size="lg" text="Carregando sua agenda..." /></section>
      ) : hasError ? (
        <section className={`${styles.panel} ${styles.emptyList}`} role="alert">
          Não foi possível carregar sua turma ou os horários. Atualize a página e tente novamente.
        </section>
      ) : !studentId || !enrollment?.class ? (
        <section className={`${styles.panel} ${styles.emptySchedule}`}>
          <CalendarDaysIcon aria-hidden="true" />
          <strong>Você ainda não tem uma turma ativa vinculada</strong>
          <span>Peça à secretaria para conferir sua matrícula.</span>
        </section>
      ) : (
        <div className={styles.agendaLayout}>
          <section className={styles.panel} aria-labelledby="student-agenda-title">
            <div className={styles.panelHeader}>
              <div>
                <h2 id="student-agenda-title">Agenda de aulas</h2>
                <p className={styles.dateTitle}>{headingDate}</p>
              </div>
              <div className={styles.dateActions}>
                <button className={styles.todayButton} type="button" onClick={() => chooseDate(dateValue(new Date()))}>Hoje</button>
                <button className={styles.dateArrow} type="button" aria-label="Dia anterior" onClick={() => moveDay(-1)}><ChevronLeftIcon /></button>
                <button className={styles.dateArrow} type="button" aria-label="Próximo dia" onClick={() => moveDay(1)}><ChevronRightIcon /></button>
                <label className={styles.agendaDateFilter}>
                  <span className={styles.visuallyHidden}>Filtrar agenda por data</span>
                  <DatePickerInput leftIcon={null} className={styles.agendaDatePicker} value={selectedDate} onChange={(event) => chooseDate(event.target.value)} />
                </label>
              </div>
            </div>

            <div className={styles.weekStrip} aria-label="Dias letivos desta semana">
              {weekdays.map((day) => {
                const value = dateValue(day);
                const active = value === selectedDate;
                return (
                  <button key={value} className={`${styles.weekDay} ${active ? styles.weekDayActive : ''}`} type="button" aria-pressed={active} onClick={() => chooseDate(value)}>
                    <span>{day.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</span>
                    <strong>{day.getDate()}</strong>
                  </button>
                );
              })}
            </div>

            {selectedSchedules.length ? (
              <div className={styles.lessonList}>
                {selectedSchedules.map((schedule, index) => {
                  const teacher = schedule.classSubject?.teacher?.user;
                  const teacherName = teacher ? `${teacher.firstName} ${teacher.lastName}`.trim() : 'Professor(a) não informado';
                  return (
                    <article className={styles.lessonRow} key={schedule.id}>
                      <div className={styles.lessonTime}><strong>{schedule.startTime}</strong><span>{schedule.endTime}</span></div>
                      <div className={styles.timeline} aria-hidden="true"><span className={index === 0 ? styles.firstDot : ''} /></div>
                      <div className={styles.lessonDetails}>
                        <strong>{schedule.classSubject?.subject?.name || 'Disciplina'}</strong>
                        <span>{teacherName}</span>
                      </div>
                      {schedule.room && <div className={styles.room}>{schedule.room}</div>}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className={styles.emptySchedule}>
                <CalendarDaysIcon aria-hidden="true" />
                <strong>Não há aulas previstas para este dia</strong>
                <span>Escolha outra data para consultar sua agenda.</span>
              </div>
            )}
            <div className={styles.panelFootnote}>Os horários seguem a grade da sua turma.</div>
          </section>

          <aside className={styles.agendaAside}>
            <section className={styles.nextClass}>
              <div className={styles.smallLabel}>{selectedDate === dateValue(new Date()) ? 'AULAS DE HOJE' : 'AULAS NESTA DATA'}</div>
              {selectedSchedules.length ? (
                <>
                  <strong>{selectedSchedules.length} {selectedSchedules.length === 1 ? 'aula' : 'aulas'} previstas</strong>
                  <span>{selectedSchedules[0].startTime} · {selectedSchedules[0].classSubject?.subject?.name}</span>
                  <p>Consulte os detalhes da grade ao lado.</p>
                </>
              ) : <p className={styles.asideEmpty}>Nenhuma aula nesta data.</p>}
            </section>
            <section className={styles.shortcuts}>
              <h2>Acesso rápido</h2>
              <button type="button" onClick={() => router.push(studentUserId ? `/responsaveis/children/${studentUserId}/grades` : '/aluno/grades')}><ClipboardDocumentCheckIcon aria-hidden="true" /><span>Consultar notas</span><ChevronRightIcon aria-hidden="true" /></button>
              <button type="button" onClick={() => router.push(studentUserId ? `/responsaveis/children/${studentUserId}/subjects` : '/aluno/subjects')}><BookOpenIcon aria-hidden="true" /><span>Ver disciplinas</span><ChevronRightIcon aria-hidden="true" /></button>
            </section>
            <section className={styles.weekNote}>
              <strong>Precisa consultar outra data?</strong>
              <span>Use o calendário, as setas ou os dias da semana.</span>
            </section>
          </aside>
        </div>
      )}
    </Root>
  );
}
