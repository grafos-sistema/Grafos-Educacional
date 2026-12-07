'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDownIcon } from '@heroicons/react/24/outline';
import { DatePickerInput } from '@/components/ui/DatePickerInput';
import { Select } from '@/components/ui/Select';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { attendancesService } from '@/services/attendances.service';
import { enrollmentsService } from '@/services/enrollments.service';
import { classesService } from '@/services/classes.service';
import { academicPeriodsService } from '@/services/academic-periods.service';
import { AttendanceStatus } from '@/types/attendance.types';
import { useLearnerPortalTarget } from './useLearnerPortalTarget';
import { ResponsibleChildContext } from '@/components/parents/ResponsibleChildContext';
import styles from '../student-portal.module.css';

const todayValue = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};
const dateLabel = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
const periodKeyOf = (name: string) => name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[º°]/g, '').toLocaleLowerCase('pt-BR');

export default function LearnerAttendancePortal({ studentUserId }: { studentUserId?: string }) {
  const { learner, studentId, institutionId, isLoading: loadingLearner, isError: learnerError } = useLearnerPortalTarget(studentUserId);
  const [selectedPeriodKey, setSelectedPeriodKey] = useState('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(null);
  const [visibleRecordCounts, setVisibleRecordCounts] = useState<Record<string, number>>({});

  const { data: ownEnrollments = [], isLoading: loadingEnrollments, isError: enrollmentsError } = useQuery({
    queryKey: ['student-attendance-enrollments', studentId],
    queryFn: async () => {
      if (!studentId) return [];
      const response = await enrollmentsService.findAll({ studentId, isActive: true, limit: 1000 });
      return response.data.filter((item) => item.class);
    },
    enabled: Boolean(studentId && !studentUserId),
  });
  const enrollments = studentUserId ? learner?.studentProfile?.classEnrollments ?? [] : ownEnrollments;
  const classes = useMemo(() => Array.from(new Map(enrollments.flatMap((item) => item.class ? [[item.classId, item.class] as const] : [])).values()), [enrollments]);
  const { data: classSubjects = [], isLoading: loadingSubjects, isError: subjectsError } = useQuery({
    queryKey: ['student-attendance-subjects', classes.map((item) => item.id)],
    queryFn: async () => {
      const results = await Promise.all(classes.map(async (classItem) => {
        try {
          const subjects = await classesService.getClassSubjects(classItem.id);
          return subjects.map((subject) => ({ ...subject, class: classItem }));
        } catch (error) {
          if (studentUserId) return [];
          throw error;
        }
      }));
      return results.flat();
    },
    enabled: classes.length > 0,
  });
  const { data: attendances = [], isLoading: loadingAttendances, isError: attendancesError } = useQuery({
    queryKey: ['student-attendance-records', studentId],
    queryFn: () => studentId ? attendancesService.getStudentAttendances(studentId) : Promise.resolve([]),
    enabled: Boolean(studentId),
  });
  const { data: periodPage } = useQuery({
    queryKey: ['student-attendance-periods', institutionId],
    queryFn: () => academicPeriodsService.findAllFromApi({ page: 1, limit: 100 }),
    enabled: Boolean(institutionId),
  });
  const periods = periodPage?.data ?? [];
  const periodOptions = useMemo(() => {
    const unique = new Map<string, { key: string; name: string; periods: typeof periods }>();
    periods.forEach((period) => {
      const key = periodKeyOf(period.name);
      const option = unique.get(key) ?? { key, name: period.name, periods: [] };
      option.periods.push(period);
      unique.set(key, option);
    });
    return Array.from(unique.values());
  }, [periods]);

  useEffect(() => {
    setVisibleRecordCounts({});
  }, [selectedPeriodKey, selectedSubjectId, startDate, endDate]);

  const filteredAttendances = attendances.filter((record) => {
    if (selectedSubjectId !== 'all' && record.classSubjectId !== selectedSubjectId) return false;
    if (startDate && record.date.slice(0, 10) < startDate) return false;
    if (endDate && record.date.slice(0, 10) > endDate) return false;
    if (selectedPeriodKey !== 'all') {
      const option = periodOptions.find((item) => item.key === selectedPeriodKey);
      const belongsById = option?.periods.some((period) => period.id === record.academicPeriodId) ?? false;
      const belongsByDate = option?.periods.some((period) => record.date.slice(0, 10) >= period.startDate.slice(0, 10) && record.date.slice(0, 10) <= period.endDate.slice(0, 10)) ?? false;
      if (!belongsById && !belongsByDate) return false;
    }
    return true;
  });

  const countsFor = (records: typeof attendances) => ({
    total: records.length,
    present: records.filter((item) => item.status === AttendanceStatus.PRESENT).length,
    absent: records.filter((item) => item.status === AttendanceStatus.ABSENT).length,
    late: records.filter((item) => item.status === AttendanceStatus.LATE).length,
    excused: records.filter((item) => item.status === AttendanceStatus.EXCUSED).length,
  });
  const totalCounts = countsFor(filteredAttendances);
  const countedPresent = totalCounts.present + totalCounts.late + totalCounts.excused;
  const totalRate = totalCounts.total ? (countedPresent / totalCounts.total) * 100 : null;
  const groups = classSubjects.map((subject) => {
    const records = filteredAttendances.filter((record) => record.classSubjectId === subject.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const counts = countsFor(records);
    return { subject, records, counts, rate: counts.total ? ((counts.present + counts.late + counts.excused) / counts.total) * 100 : 0 };
  }).filter((group) => group.records.length > 0);

  const isLoading = loadingLearner || loadingEnrollments || loadingSubjects || loadingAttendances;
  const hasError = learnerError || enrollmentsError || subjectsError || attendancesError;

  return (
    <main className={`${styles.portal} ${styles.main}`}>
      <div className={styles.pageHeading}>
        <div><div className={styles.overline}>ROTINA ESCOLAR</div><h1>{studentUserId ? 'Frequência' : 'Minha frequência'}</h1><p>Consulte as presenças e ocorrências registradas em cada aula.</p></div>
      </div>
      {studentUserId && <ResponsibleChildContext childId={studentUserId} />}

      <section className={styles.panel}>
        <div className={styles.attendanceFilters}>
          <div className={styles.attendanceSelect}>
            <Select className={styles.compactSelect} label="Período letivo" value={selectedPeriodKey} options={[{ value: 'all', label: 'Todos os períodos' }, ...periodOptions.map((period) => ({ value: period.key, label: period.name }))]} onChange={(event) => setSelectedPeriodKey(event.target.value)} />
          </div>
          <div className={styles.attendanceSelect}>
            <Select className={styles.compactSelect} label="Disciplina" value={selectedSubjectId} options={[{ value: 'all', label: 'Todas as disciplinas' }, ...classSubjects.map((subject) => ({ value: subject.id, label: subject.subject?.name || 'Disciplina' }))]} onChange={(event) => setSelectedSubjectId(event.target.value)} />
          </div>
          <label><span>De</span><DatePickerInput leftIcon={null} className={styles.compactDatePicker} value={startDate} onChange={(event) => setStartDate(event.target.value)} max={endDate || undefined} /></label>
          <label><span>Até</span><DatePickerInput leftIcon={null} className={styles.compactDatePicker} value={endDate} onChange={(event) => setEndDate(event.target.value)} min={startDate || undefined} max={todayValue()} /></label>
        </div>
        <div className={styles.filterCaption}>O resumo considera apenas as aulas registradas no período e intervalo selecionados.</div>
      </section>

      <div className={styles.attendanceKpis}>
        <div><span>Aulas registradas</span><strong>{isLoading ? '—' : totalCounts.total}</strong></div>
        <div><span>Presenças</span><strong className={styles.metricOkay}>{isLoading ? '—' : totalCounts.present}</strong></div>
        <div><span>Ausências</span><strong className={styles.metricAttention}>{isLoading ? '—' : totalCounts.absent}</strong></div>
        <div><span>Atrasos</span><strong className={styles.metricLate}>{isLoading ? '—' : totalCounts.late}</strong></div>
        <div><span>Justificadas</span><strong className={styles.metricInfo}>{isLoading ? '—' : totalCounts.excused}</strong></div>
        <div><span>Taxa de presença</span><strong className={totalRate === null || totalRate >= 75 ? styles.metricOkay : styles.metricAttention}>{isLoading || totalRate === null ? '—' : `${totalRate.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}</strong></div>
      </div>

      <div className={styles.sectionHeading}><h2>Resumo por disciplina</h2><span>{groups.length} disciplina(s) com aulas no filtro</span></div>
      {isLoading ? (
        <section className={`${styles.panel} ${styles.emptySchedule}`}><LoadingSpinner size="lg" text="Carregando frequências..." /></section>
      ) : hasError ? (
        <section className={`${styles.panel} ${styles.emptyList}`} role="alert">Não foi possível carregar as frequências. Atualize a página para tentar novamente.</section>
      ) : groups.length ? (
        <div className={styles.attendanceGroups}>
          {groups.map(({ subject, records, counts, rate }) => {
            const expanded = expandedSubjectId === subject.id;
            const visibleRecords = records.slice(0, visibleRecordCounts[subject.id] ?? 5);
            return (
              <section className={styles.attendanceGroup} key={subject.id}>
                <button className={styles.attendanceSummary} type="button" aria-expanded={expanded} onClick={() => setExpandedSubjectId(expanded ? null : subject.id)}>
                  <span className={styles.attendanceSubject}><strong>{subject.subject?.name || 'Disciplina'}</strong><small>{counts.total} aulas no intervalo</small></span>
                  <span className={styles.attendanceCounts}>
                    <span><small>Pres.</small><strong className={styles.metricOkay}>{counts.present}</strong></span>
                    <span><small>Aus.</small><strong className={styles.metricAttention}>{counts.absent}</strong></span>
                    <span><small>Atras.</small><strong className={styles.metricLate}>{counts.late}</strong></span>
                    <span><small>Just.</small><strong className={styles.metricInfo}>{counts.excused}</strong></span>
                  </span>
                  <span className={styles.attendanceRate}><small>Presença</small><strong className={rate >= 75 ? styles.metricOkay : styles.metricAttention}>{rate.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</strong></span>
                  <ChevronDownIcon className={`${styles.groupChevron} ${expanded ? styles.groupChevronOpen : ''}`} aria-hidden="true" />
                </button>
                {expanded && (
                  <div className={styles.attendanceRecordList}>
                    <div className={styles.attendanceRecordHead}><span>DATA DA AULA</span><span>STATUS</span><span>OBSERVAÇÃO</span></div>
                    {visibleRecords.map((record) => {
                      const statusLabel = record.status === AttendanceStatus.PRESENT ? 'Presente' : record.status === AttendanceStatus.ABSENT ? 'Ausente' : record.status === AttendanceStatus.LATE ? 'Atrasado' : 'Justificado';
                      const statusStyle = record.status === AttendanceStatus.PRESENT ? styles.statusPresent : record.status === AttendanceStatus.ABSENT ? styles.statusAbsent : record.status === AttendanceStatus.LATE ? styles.statusLate : styles.statusExcused;
                      return <div className={styles.attendanceRecord} key={record.id}><span>{dateLabel(record.date)}</span><span className={`${styles.attendanceStatus} ${statusStyle}`}>{statusLabel}</span><span>{record.notes || record.authorizationReason || '—'}</span></div>;
                    })}
                    {visibleRecords.length < records.length && (
                      <button className={styles.attendanceShowMore} type="button" onClick={() => setVisibleRecordCounts((current) => ({ ...current, [subject.id]: (current[subject.id] ?? 5) + 5 }))}>
                        Ver mais frequências
                      </button>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <section className={`${styles.panel} ${styles.emptyList}`}>{studentId ? 'Nenhuma aula encontrada nesse período e intervalo de datas.' : 'Seu usuário não tem um perfil de aluno vinculado.'}</section>
      )}
    </main>
  );
}
