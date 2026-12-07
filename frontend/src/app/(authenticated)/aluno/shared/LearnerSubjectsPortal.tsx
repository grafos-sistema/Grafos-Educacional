'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ChevronRightIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { classesService } from '@/services/classes.service';
import { enrollmentsService } from '@/services/enrollments.service';
import { gradesService } from '@/services/grades.service';
import { attendancesService } from '@/services/attendances.service';
import { GradeStatus } from '@/types/grade.types';
import { AttendanceStatus } from '@/types/attendance.types';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { calculateGradeAverage } from '@/lib/grade-average';
import { useLearnerPortalTarget } from './useLearnerPortalTarget';
import { ResponsibleChildContext } from '@/components/parents/ResponsibleChildContext';
import styles from '../student-portal.module.css';

export default function LearnerSubjectsPortal({ studentUserId }: { studentUserId?: string }) {
  const router = useRouter();
  const { learner, studentId, isLoading: loadingLearner, isError: learnerError } = useLearnerPortalTarget(studentUserId);
  const [search, setSearch] = useState('');

  const { data: ownEnrollments = [], isLoading: loadingEnrollments, isError: enrollmentsError } = useQuery({
    queryKey: ['student-subjects-enrollments', studentId],
    queryFn: async () => {
      if (!studentId) return [];
      const response = await enrollmentsService.findAll({ studentId, isActive: true, limit: 1000 });
      return response.data.filter((enrollment) => enrollment.class);
    },
    enabled: Boolean(studentId && !studentUserId),
  });
  const enrollments = studentUserId ? learner?.studentProfile?.classEnrollments ?? [] : ownEnrollments;

  const classes = useMemo(() => {
    const unique = new Map<string, NonNullable<(typeof enrollments)[number]['class']>>();
    enrollments.forEach((enrollment) => {
      if (enrollment.class) unique.set(enrollment.classId, enrollment.class);
    });
    return Array.from(unique.values());
  }, [enrollments]);

  const { data: classSubjects = [], isLoading: loadingSubjects, isError: subjectsError } = useQuery({
    queryKey: ['student-subjects-class-subjects', classes.map((classItem) => classItem.id)],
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

  const { data: grades = [] } = useQuery({
    queryKey: ['student-subjects-grades', studentId, studentUserId],
    queryFn: async () => {
      if (!studentId) return [];
      if (studentUserId) return (await gradesService.findAllFromApi({ studentId, limit: 1000 })).data;
      return gradesService.getStudentGrades(studentId);
    },
    enabled: Boolean(studentId),
  });
  const { data: attendances = [] } = useQuery({
    queryKey: ['student-subjects-attendances', studentId],
    queryFn: () => studentId ? attendancesService.getStudentAttendances(studentId) : Promise.resolve([]),
    enabled: Boolean(studentId),
  });

  const cards = useMemo(() => classSubjects.map((classSubject) => {
    const published = grades.filter((grade) => grade.classSubjectId === classSubject.id &&
      (grade.status === GradeStatus.PUBLISHED || grade.status === GradeStatus.FINAL));
    const records = attendances.filter((attendance) => attendance.classSubjectId === classSubject.id);
    const countedPresent = records.filter((record) => [AttendanceStatus.PRESENT, AttendanceStatus.LATE, AttendanceStatus.EXCUSED].includes(record.status)).length;
    return {
      classSubject,
      average: calculateGradeAverage(published),
      attendanceRate: records.length ? (countedPresent / records.length) * 100 : null,
    };
  }), [attendances, classSubjects, grades]);

  const filteredCards = cards.filter(({ classSubject }) => {
    const teacher = classSubject.teacher;
    const teacherName = teacher ? `${teacher.firstName} ${teacher.lastName}` : '';
    const term = `${classSubject.subject?.name ?? ''} ${classSubject.subject?.code ?? ''} ${classSubject.class?.name ?? ''} ${teacherName}`;
    return term.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'));
  });

  const isLoading = loadingLearner || loadingEnrollments || loadingSubjects;
  const hasError = learnerError || enrollmentsError || subjectsError;
  const classLabel = classes.length === 1 ? classes[0].name : `${classes.length} turmas`;

  return (
    <main className={`${styles.portal} ${styles.main}`}>
      <div className={styles.pageHeading}>
        <div>
          <div className={styles.overline}>VIDA ACADÊMICA</div>
          <h1>{studentUserId ? 'Disciplinas' : 'Minhas disciplinas'}</h1>
          <p>{studentUserId ? 'Consulte as disciplinas, os professores e o desempenho do aluno.' : 'Disciplinas da sua turma, com professor e acompanhamento.'}</p>
        </div>
        {classLabel && <div className={styles.classTag}>{classLabel}</div>}
      </div>
      {studentUserId && <ResponsibleChildContext childId={studentUserId} />}

      <section className={styles.panel}>
        <div className={styles.listToolbar}>
          <div className={styles.resultCount}><strong>{filteredCards.length}</strong> disciplinas</div>
          <label className={styles.searchField}>
            <MagnifyingGlassIcon aria-hidden="true" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar disciplina ou professor" aria-label="Buscar disciplina ou professor" />
          </label>
        </div>

        {isLoading ? (
          <div className={styles.emptySchedule}><LoadingSpinner size="lg" text="Carregando suas disciplinas..." /></div>
        ) : hasError ? (
          <div className={styles.emptyList} role="alert">Não foi possível carregar suas disciplinas agora. Atualize a página para tentar novamente.</div>
        ) : !studentId ? (
          <div className={styles.emptyList}>Seu usuário ainda não tem um perfil de aluno vinculado. Peça à secretaria para conferir seu cadastro.</div>
        ) : filteredCards.length ? (
          <div className={styles.subjectTable}>
            <div className={`${styles.subjectRow} ${styles.subjectHead}`} aria-hidden="true">
              <span>DISCIPLINA</span><span>PROFESSOR</span><span>MÉDIA</span><span>FREQUÊNCIA</span><span />
            </div>
            {filteredCards.map(({ classSubject, average, attendanceRate }) => {
              const subject = classSubject.subject;
              const teacher = classSubject.teacher;
              const teacherName = teacher ? `${teacher.firstName} ${teacher.lastName}`.trim() : 'Professor não informado';
              const averageLabel = average === null ? '—' : average.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
              return (
                <article className={styles.subjectRow} key={classSubject.id}>
                  <span className={styles.subjectName}><strong>{subject?.name || 'Disciplina'}</strong><small>{[subject?.code, classSubject.class?.name].filter(Boolean).join(' · ')}</small></span>
                  <span className={styles.teacherName}>{teacherName}</span>
                  <span className={styles.subjectMetric}><small>Média</small><strong className={average === null ? '' : average >= 6 ? styles.metricOkay : styles.metricAttention}>{averageLabel}</strong></span>
                  <span className={styles.subjectMetric}><small>Frequência</small><strong className={attendanceRate === null ? '' : attendanceRate >= 75 ? styles.metricOkay : styles.metricAttention}>{attendanceRate === null ? '—' : `${Math.round(attendanceRate)}%`}</strong></span>
                  <div className={styles.subjectActions}>
                    <button type="button" onClick={() => router.push(studentUserId ? `/responsaveis/children/${studentUserId}/subjects/${classSubject.id}` : `/aluno/subjects/${classSubject.id}`)}>
                      Ver detalhes <ChevronRightIcon aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className={styles.emptyList}>{cards.length ? 'Nenhuma disciplina corresponde à busca.' : 'Nenhuma disciplina está vinculada à sua turma.'}</div>
        )}
      </section>
    </main>
  );
}
