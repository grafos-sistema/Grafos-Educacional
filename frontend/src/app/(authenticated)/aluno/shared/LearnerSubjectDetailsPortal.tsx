'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { classesService } from '@/services/classes.service';
import { enrollmentsService } from '@/services/enrollments.service';
import { classSchedulesService } from '@/services/class-schedules.service';
import { gradesService } from '@/services/grades.service';
import { attendancesService } from '@/services/attendances.service';
import { GradeStatus, Grade } from '@/types/grade.types';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { calculateGradeAverage } from '@/lib/grade-average';
import { getStudentAssessmentLabel, getStudentAssessmentOrder } from '@/lib/student-assessment-display';
import { useLearnerPortalTarget } from './useLearnerPortalTarget';
import { ResponsibleChildContext } from '@/components/parents/ResponsibleChildContext';
import styles from '../student-portal.module.css';

function formatDate(value?: string) {
  if (!value) return 'Data não informada';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? 'Data não informada' : date.toLocaleDateString('pt-BR');
}

export default function LearnerSubjectDetailsPortal({ classSubjectId, studentUserId }: { classSubjectId: string; studentUserId?: string }) {
  const router = useRouter();
  const { learner, studentId, isLoading: loadingLearner, isError: learnerError } = useLearnerPortalTarget(studentUserId);

  const { data: ownEnrollments = [] } = useQuery({
    queryKey: ['student-subject-details-enrollments', studentId],
    queryFn: async () => {
      if (!studentId) return [];
      const response = await enrollmentsService.findAll({ studentId, isActive: true, limit: 1000 });
      return response.data.filter((enrollment) => enrollment.class);
    },
    enabled: Boolean(studentId && !studentUserId),
  });
  const enrollments = studentUserId ? learner?.studentProfile?.classEnrollments ?? [] : ownEnrollments;
  const { data: classSubjects = [], isLoading: loadingSubject, isError } = useQuery({
    queryKey: ['student-subject-details-scope', studentId, studentUserId],
    queryFn: async () => {
      if (!studentId) return [];
      const result = await Promise.all(enrollments.map(async (enrollment) => {
        try {
          const classId = enrollment.class?.id ?? enrollment.classId;
          if (!classId) return [];
          const subjects = await classesService.getClassSubjects(classId);
          return subjects.map((subject) => ({ ...subject, class: enrollment.class }));
        } catch {
          return [];
        }
      }));
      return result.flat();
    },
    enabled: Boolean(studentId && (studentUserId ? learner : ownEnrollments.length)),
  });

  const subject = classSubjects.find((item) => item.id === classSubjectId);
  const { data: grades = [], isLoading: loadingGrades } = useQuery({
    queryKey: ['student-subject-details-grades', studentId, classSubjectId],
    queryFn: async () => {
      if (!studentId) return [];
      if (studentUserId) return (await gradesService.findAllFromApi({ studentId, classSubjectId, limit: 1000 })).data;
      return gradesService.getStudentGrades(studentId, { classSubjectId });
    },
    enabled: Boolean(studentId && classSubjectId),
  });
  const { data: attendances = [] } = useQuery({
    queryKey: ['student-subject-details-attendance', studentId, classSubjectId],
    queryFn: () => studentId ? attendancesService.getStudentAttendances(studentId, classSubjectId) : Promise.resolve([]),
    enabled: Boolean(studentId && classSubjectId),
  });
  const { data: schedules = [] } = useQuery({
    queryKey: ['student-subject-details-schedule', subject?.classId],
    queryFn: () => subject?.classId ? classSchedulesService.getClassSchedulesFromApi(subject.classId) : Promise.resolve([]),
    enabled: Boolean(subject?.classId),
  });

  const publishedGrades = grades.filter((grade) => grade.status === GradeStatus.PUBLISHED || grade.status === GradeStatus.FINAL);
  const average = calculateGradeAverage(publishedGrades);
  const attendanceRate = attendances.length
    ? (attendances.filter((record) => ['PRESENT', 'LATE', 'EXCUSED'].includes(record.status)).length / attendances.length) * 100
    : null;
  const groupedGrades = useMemo(() => {
    const groups = new Map<string, { periodName: string; order: number; rows: Grade[] }>();
    grades.forEach((grade) => {
      const key = grade.academicPeriodId || 'periodo-nao-informado';
      const existing = groups.get(key) ?? {
        periodName: grade.academicPeriod?.name || 'Período não informado',
        order: grade.academicPeriod?.orderNumber || 0,
        rows: [],
      };
      existing.rows.push(grade);
      groups.set(key, existing);
    });
    return Array.from(groups.entries())
      .map(([id, group]) => ({ id, ...group, average: calculateGradeAverage(group.rows.filter((grade) => grade.status !== GradeStatus.PENDING)) }))
      .sort((a, b) => b.order - a.order);
  }, [grades]);

  const schedulesForSubject = schedules.filter((schedule) => schedule.classSubjectId === classSubjectId);
  const teacher = subject?.teacher;
  const teacherName = teacher ? `${teacher.firstName} ${teacher.lastName}`.trim() : 'Professor não informado';
  const academicYear = (subject?.class as { academicYear?: { year: number } } | undefined)?.academicYear?.year;
  const averageLabel = average === null ? '—' : average.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  return (
    <main className={`${styles.portal} ${styles.main}`}>
      {studentUserId && <ResponsibleChildContext childId={studentUserId} />}
      <button className={styles.backLink} type="button" onClick={() => router.push(studentUserId ? `/responsaveis/children/${studentUserId}/subjects` : '/aluno/subjects')}>
        <ChevronLeftIcon aria-hidden="true" /> {studentUserId ? 'Disciplinas' : 'Minhas disciplinas'}
      </button>
      {loadingLearner || loadingSubject ? (
        <section className={`${styles.panel} ${styles.emptySchedule}`}><LoadingSpinner size="lg" text="Carregando disciplina..." /></section>
      ) : learnerError || isError ? (
        <section className={`${styles.panel} ${styles.emptyList}`} role="alert">Não foi possível carregar esta disciplina.</section>
      ) : !subject ? (
        <section className={`${styles.panel} ${styles.emptyList}`}>Esta disciplina não está vinculada à sua matrícula ativa.</section>
      ) : (
        <>
          <div className={styles.pageHeading}>
            <div>
              <div className={styles.overline}>DETALHES DA DISCIPLINA</div>
              <h1>{subject.subject?.name || 'Disciplina'}</h1>
              <p>{[subject.subject?.code, subject.class?.name, academicYear].filter(Boolean).join(' · ')}</p>
            </div>
            <button className={styles.secondaryAction} type="button" onClick={() => router.push(studentUserId ? `/responsaveis/children/${studentUserId}/attendance` : '/aluno/attendance')}>Ver frequência</button>
          </div>

          <section className={styles.detailMetrics} aria-label="Resumo da disciplina">
            <div><span>Professor(a)</span><strong>{teacherName}</strong></div>
            <div><span>Aulas semanais</span><strong>{schedulesForSubject.length || subject.scheduledClassCount || 0}</strong></div>
            <div><span>Média atual</span><strong className={average === null ? '' : average >= 6 ? styles.metricOkay : styles.metricAttention}>{averageLabel}</strong></div>
            <div><span>Frequência</span><strong className={attendanceRate === null ? '' : attendanceRate >= 75 ? styles.metricOkay : styles.metricAttention}>{attendanceRate === null ? '—' : `${Math.round(attendanceRate)}%`}</strong></div>
          </section>

          <section className={`${styles.panel} ${styles.subjectGradesPanel}`}>
            <div className={styles.sectionHeading}>
              <div><h2>Notas da disciplina</h2><p>Expanda um período para consultar as avaliações lançadas.</p></div>
              <span>{groupedGrades.length} período(s)</span>
            </div>
            {loadingGrades ? (
              <div className={styles.emptySchedule}><LoadingSpinner size="md" text="Carregando notas..." /></div>
            ) : groupedGrades.length ? (
              <div className={styles.subjectGradeGroups}>
                {groupedGrades.map((group) => (
                  <details className={styles.subjectGradeGroup} key={group.id}>
                    <summary className={styles.subjectGradeSummary}>
                      <span className={styles.subjectGradeTerm}><strong>{group.periodName}</strong><small>{group.rows.length} avaliação(ões)</small></span>
                      <span className={styles.subjectGradeAverage}><small>Média</small><strong className={group.average === null ? '' : group.average >= 6 ? styles.metricOkay : styles.metricAttention}>{group.average === null ? '—' : group.average.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong></span>
                      <span className={styles.subjectGradePassing}>{group.average === null ? 'Sem média' : group.average >= 6 ? 'Aprovado' : 'Em recuperação'}</span>
                      <ChevronRightIcon className={styles.groupChevron} aria-hidden="true" />
                    </summary>
                    <div className={styles.subjectGradeAssessments}>
                      <div className={styles.subjectGradeAssessmentHead}><span>AVALIAÇÃO</span><span>DATA</span><span>NOTA</span><span>PESO</span><span /></div>
                      {[...group.rows].sort((a, b) => getStudentAssessmentOrder(a) - getStudentAssessmentOrder(b) || a.createdAt.localeCompare(b.createdAt)).map((grade) => {
                        const isPending = grade.status === GradeStatus.PENDING;
                        return (
                          <div className={styles.subjectGradeAssessment} key={grade.id}>
                            <span><strong>{getStudentAssessmentLabel(grade)}</strong><small>{grade.description || grade.examType}</small></span>
                            <span>{formatDate(grade.examDate)}</span>
                            <strong>{isPending ? '—' : grade.value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong>
                            <span>{grade.weight}%</span>
                            <button className={styles.inlineLink} type="button" onClick={() => router.push(studentUserId ? `/responsaveis/children/${studentUserId}/grades/${grade.id}` : `/aluno/grades/${grade.id}`)}>Ver detalhes <ChevronRightIcon aria-hidden="true" /></button>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                ))}
              </div>
            ) : (
              <div className={styles.emptyList}>Ainda não há notas registradas nesta disciplina.</div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
