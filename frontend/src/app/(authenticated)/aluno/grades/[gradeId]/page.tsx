'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeftIcon } from '@heroicons/react/24/outline';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useAuthStore } from '@/stores/authStore';
import { gradesService } from '@/services/grades.service';
import { classesService } from '@/services/classes.service';
import { enrollmentsService } from '@/services/enrollments.service';
import { GradeStatus } from '@/types/grade.types';
import { getStudentAssessmentLabel } from '@/lib/student-assessment-display';
import styles from '../../student-portal.module.css';

export default function StudentGradeDetailsPage() {
  const router = useRouter();
  const params = useParams<{ gradeId: string }>();
  const { user } = useAuthStore();
  const studentId = user?.studentProfile?.id;
  const { data: grades = [], isLoading, isError } = useQuery({
    queryKey: ['student-grade-detail', studentId],
    queryFn: () => studentId ? gradesService.getStudentGrades(studentId) : Promise.resolve([]),
    enabled: Boolean(studentId),
  });
  const { data: enrollments = [] } = useQuery({
    queryKey: ['student-grade-detail-enrollments', studentId],
    queryFn: async () => {
      if (!studentId) return [];
      const response = await enrollmentsService.findAll({ studentId, isActive: true, limit: 1000 });
      return response.data.filter((item) => item.class);
    },
    enabled: Boolean(studentId),
  });
  const classIds = Array.from(new Set(enrollments.map((item) => item.classId)));
  const { data: classSubjects = [] } = useQuery({
    queryKey: ['student-grade-detail-class-subjects', classIds],
    queryFn: async () => (await Promise.all(classIds.map((id) => classesService.getClassSubjects(id)))).flat(),
    enabled: classIds.length > 0,
  });
  const grade = grades.find((item) => item.id === params.gradeId);
  const isPending = grade?.status === GradeStatus.PENDING;
  const canSeeValue = Boolean(grade && !isPending && grade.isVisibleToStudents !== false);
  const date = grade?.examDate ? new Date(`${grade.examDate.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : 'Não informada';
  const teacher = grade?.teacher?.user ?? classSubjects.find((item) => item.id === grade?.classSubjectId)?.teacher;
  const teacherName = [teacher?.firstName, teacher?.lastName].filter(Boolean).join(' ').trim();
  const removeDemoText = (value?: string) => value
    ?.replace(/(?:\s*[•·|–—-]\s*)?simulação\s*\(escola de demonstração\)/gi, '')
    .replace(/^[\s•·|–—:-]+|[\s•·|–—:-]+$/g, '')
    .trim();
  const description = removeDemoText(grade?.description);
  const observation = removeDemoText(grade?.observations);

  return (
    <main className={`${styles.portal} ${styles.main}`}>
      <button className={styles.backLink} type="button" onClick={() => router.push('/aluno/grades')}><ChevronLeftIcon aria-hidden="true" /> Minhas notas</button>
      {isLoading ? (
        <section className={`${styles.panel} ${styles.emptySchedule}`}><LoadingSpinner size="lg" text="Carregando avaliação..." /></section>
      ) : isError ? (
        <section className={`${styles.panel} ${styles.emptyList}`} role="alert">Não foi possível carregar os detalhes desta avaliação.</section>
      ) : !grade ? (
        <section className={`${styles.panel} ${styles.emptyList}`}>Esta avaliação não foi encontrada entre as notas vinculadas ao seu perfil.</section>
      ) : (
        <>
          <div className={styles.pageHeading}>
            <div><div className={styles.overline}>DETALHES DA AVALIAÇÃO</div><h1>{getStudentAssessmentLabel(grade)}</h1><p>{grade.description || grade.examType} · {grade.classSubject?.subject?.name || 'Disciplina'}</p></div>
            <div className={styles.classTag}>{grade.academicPeriod?.name || 'Período não informado'}</div>
          </div>
          <section className={styles.panel}>
            <div className={styles.sectionHeading}><h2>Resultado registrado</h2><span className={isPending ? styles.pending : styles.published}>{isPending ? 'Aguardando lançamento' : grade.status === GradeStatus.FINAL ? 'Nota final' : 'Publicada'}</span></div>
            <div className={styles.assessmentDetailMetrics}>
              <div><span>Nota</span><strong>{canSeeValue ? grade.value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : 'Ainda não disponível'}</strong></div>
              <div><span>Peso na média</span><strong>{grade.weight}%</strong></div>
              <div><span>Data</span><strong>{date}</strong></div>
              <div><span>Professor(a)</span><strong>{teacherName || 'Professor(a) não vinculado à disciplina'}</strong></div>
            </div>
            <div className={styles.assessmentDescription}>
              <h3>Sobre esta avaliação</h3>
              <p>{description || `Esta avaliação integra a composição da nota de ${grade.academicPeriod?.name || 'seu período letivo'}.`}</p>
              {observation && <p className={styles.gradeObservation}>{observation}</p>}
            </div>
            <div className={styles.panelFootnote}>O peso corresponde à participação desta avaliação no resultado do período.</div>
          </section>
        </>
      )}
    </main>
  );
}
