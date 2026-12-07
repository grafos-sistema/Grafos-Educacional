'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { Select } from '@/components/ui/Select';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { gradesService } from '@/services/grades.service';
import { academicPeriodsService } from '@/services/academic-periods.service';
import { Grade, GradeStatus } from '@/types/grade.types';
import { calculateGradeAverage } from '@/lib/grade-average';
import { getStudentAssessmentLabel, getStudentAssessmentOrder } from '@/lib/student-assessment-display';
import { useLearnerPortalTarget } from './useLearnerPortalTarget';
import { ResponsibleChildContext } from '@/components/parents/ResponsibleChildContext';
import styles from '../student-portal.module.css';

function formatDate(value?: string) {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
}

const periodKeyOf = (name: string) => name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[º°]/g, '').toLocaleLowerCase('pt-BR');

export default function LearnerGradesPortal({ studentUserId }: { studentUserId?: string }) {
  const router = useRouter();
  const { studentId, institutionId, isLoading: loadingLearner, isError: learnerError } = useLearnerPortalTarget(studentUserId);
  const [selectedPeriodKey, setSelectedPeriodKey] = useState('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState('all');
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  const { data: grades = [], isLoading, isError } = useQuery({
    queryKey: ['student-grades-portal', studentId, studentUserId],
    queryFn: async () => {
      if (!studentId) return [];
      if (studentUserId) {
        const response = await gradesService.findAllFromApi({ studentId, limit: 1000 });
        return response.data;
      }
      return gradesService.getStudentGrades(studentId);
    },
    enabled: Boolean(studentId),
  });
  const { data: periodsPage } = useQuery({
    queryKey: ['student-grade-periods', institutionId],
    queryFn: () => academicPeriodsService.findAllFromApi({ page: 1, limit: 100 }),
    enabled: Boolean(institutionId),
  });

  const periods = useMemo(() => {
    const byId = new Map<string, { id: string; name: string; orderNumber: number }>(
      (periodsPage?.data ?? []).map((period) => [period.id, {
        id: period.id,
        name: period.name,
        orderNumber: period.orderNumber,
      }] as const),
    );
    grades.forEach((grade) => {
      if (grade.academicPeriod) byId.set(grade.academicPeriod.id, {
        id: grade.academicPeriod.id,
        name: grade.academicPeriod.name,
        orderNumber: grade.academicPeriod.orderNumber,
      });
    });
    return Array.from(byId.values()).sort((a, b) => a.orderNumber - b.orderNumber || a.name.localeCompare(b.name, 'pt-BR'));
  }, [grades, periodsPage?.data]);

  const periodOptions = useMemo(() => {
    const unique = new Map<string, { key: string; name: string; orderNumber: number }>();
    periods.forEach((period) => {
      const key = periodKeyOf(period.name);
      const current = unique.get(key);
      if (!current || period.orderNumber < current.orderNumber) {
        unique.set(key, { key, name: period.name, orderNumber: period.orderNumber });
      }
    });
    return Array.from(unique.values()).sort((a, b) => a.orderNumber - b.orderNumber || a.name.localeCompare(b.name, 'pt-BR'));
  }, [periods]);

  const allGroups = useMemo(() => {
    const groups = new Map<string, { subjectId: string; subject: string; periodId: string; period: string; periodKey: string; periodOrder: number; grades: Grade[] }>();
    grades.forEach((grade) => {
      const key = `${grade.classSubjectId}:${grade.academicPeriodId}`;
      const subject = grade.classSubject?.subject?.name || 'Disciplina';
      const period = grade.academicPeriod?.name || periods.find((item) => item.id === grade.academicPeriodId)?.name || 'Período não informado';
      const periodOrder = grade.academicPeriod?.orderNumber || periods.find((item) => item.id === grade.academicPeriodId)?.orderNumber || 0;
      const periodKey = periodKeyOf(period);
      const group = groups.get(key) ?? { subjectId: grade.classSubjectId, subject, periodId: grade.academicPeriodId, period, periodKey, periodOrder, grades: [] };
      group.grades.push(grade);
      groups.set(key, group);
    });
    return Array.from(groups.entries()).map(([key, group]) => {
      const published = group.grades.filter((grade) => grade.status === GradeStatus.PUBLISHED || grade.status === GradeStatus.FINAL);
      return { key, ...group, average: calculateGradeAverage(published) };
    }).sort((a, b) => b.periodOrder - a.periodOrder || a.subject.localeCompare(b.subject, 'pt-BR'));
  }, [grades, periods]);

  const subjectOptions = useMemo(() => {
    const items = new Map<string, string>();
    grades.forEach((grade) => items.set(grade.classSubjectId, grade.classSubject?.subject?.name || 'Disciplina'));
    return Array.from(items.entries()).map(([value, label]) => ({ value, label }));
  }, [grades]);
  const filteredGroups = allGroups.filter((group) =>
    (selectedPeriodKey === 'all' || group.periodKey === selectedPeriodKey) &&
    (selectedSubjectId === 'all' || group.subjectId === selectedSubjectId),
  );
  const averages = filteredGroups.map((group) => group.average).filter((value): value is number => value !== null);
  const globalAverage = averages.length ? averages.reduce((sum, value) => sum + value, 0) / averages.length : null;
  const publishedCount = grades.filter((grade) => grade.status === GradeStatus.PUBLISHED || grade.status === GradeStatus.FINAL).length;

  return (
    <main className={`${styles.portal} ${styles.main}`}>
      <div className={styles.pageHeading}>
        <div><div className={styles.overline}>VIDA ACADÊMICA</div><h1>{studentUserId ? 'Notas' : 'Minhas notas'}</h1><p>{studentUserId ? 'Acompanhe médias e avaliações publicadas do aluno selecionado.' : 'Consulte o resultado de cada avaliação por disciplina e bimestre.'}</p></div>
      </div>
      {studentUserId && <ResponsibleChildContext childId={studentUserId} />}

      <section className={`${styles.panel} ${styles.gradesPanel}`}>
        <div className={styles.gradeFilters}>
          <div className={styles.gradeSelect}>
            <Select className={styles.compactSelect} label="Disciplina" value={selectedSubjectId} options={[{ value: 'all', label: 'Todas as disciplinas' }, ...subjectOptions]} onChange={(event) => { setSelectedSubjectId(event.target.value); setExpandedGroup(null); }} />
          </div>
          <div className={styles.gradeSelect}>
            <Select className={styles.compactSelect} label="Período letivo" value={selectedPeriodKey} options={[{ value: 'all', label: 'Todos os períodos' }, ...periodOptions.map((period) => ({ value: period.key, label: period.name }))]} onChange={(event) => { setSelectedPeriodKey(event.target.value); setExpandedGroup(null); }} />
          </div>
          <div className={styles.gradeCount}>{filteredGroups.length} resultados</div>
        </div>

        {loadingLearner || isLoading ? (
          <div className={styles.emptySchedule}><LoadingSpinner size="lg" text="Carregando suas notas..." /></div>
        ) : learnerError || isError ? (
          <div className={styles.emptyList} role="alert">Não foi possível carregar suas notas. Atualize a página para tentar novamente.</div>
        ) : !studentId ? (
          <div className={styles.emptyList}>Seu usuário ainda não tem um perfil de aluno vinculado. Peça à secretaria para conferir seu cadastro.</div>
        ) : filteredGroups.length ? (
          <>
            <div className={styles.gradeOverview}>
              <div><span>Média dos períodos exibidos</span><strong>{globalAverage === null ? '—' : globalAverage.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong></div>
              <div><span>Avaliações publicadas</span><strong>{publishedCount}</strong></div>
            </div>
            <div className={styles.gradeGroups}>
              {filteredGroups.map((group) => {
                const expanded = expandedGroup === group.key;
                const passing = group.average !== null && group.average >= 6;
                const averageLabel = group.average === null ? '—' : group.average.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
                return (
                  <section className={`${styles.gradeGroup} ${expanded ? styles.gradeGroupExpanded : ''}`} key={group.key}>
                    <button className={styles.gradeGroupHeader} type="button" aria-expanded={expanded} onClick={() => setExpandedGroup(expanded ? null : group.key)}>
                      <span className={styles.gradeSubjectTitle}><strong>{group.subject}</strong><small>{group.period}</small></span>
                      <span className={styles.averageDisplay}><small>Média</small><strong className={group.average === null ? '' : passing ? styles.metricOkay : styles.metricAttention}>{averageLabel}</strong></span>
                      <span className={`${styles.resultStatus} ${passing ? styles.approvedStatus : styles.recoveryStatus}`}>{group.average === null ? 'Sem média' : passing ? 'Aprovado' : 'Abaixo da média'}</span>
                      <ChevronDownIcon className={`${styles.groupChevron} ${expanded ? styles.groupChevronOpen : ''}`} aria-hidden="true" />
                    </button>
                    {expanded && (
                      <div className={styles.assessmentList}>
                        <div className={`${styles.assessmentRow} ${styles.assessmentHead}`}><span>AVALIAÇÃO</span><span>DATA</span><span>NOTA</span><span>PESO</span><span>SITUAÇÃO</span></div>
                        {[...group.grades].sort((a, b) => getStudentAssessmentOrder(a) - getStudentAssessmentOrder(b) || (a.examDate || a.createdAt).localeCompare(b.examDate || b.createdAt)).map((grade) => {
                          const label = getStudentAssessmentLabel(grade);
                          const statusLabel = grade.status === GradeStatus.PENDING ? 'Aguardando lançamento' : grade.status === GradeStatus.FINAL ? 'Nota final' : 'Publicada';
                          const visibleGrade = grade.status !== GradeStatus.PENDING && grade.isVisibleToStudents !== false;
                          return (
                            <div className={styles.assessmentRow} key={grade.id}>
                              <span className={styles.assessmentTitle}><strong>{label}</strong><small>{grade.description || grade.examType}</small><button className={styles.inlineLink} type="button" onClick={() => router.push(studentUserId ? `/responsaveis/children/${studentUserId}/grades/${grade.id}` : `/aluno/grades/${grade.id}`)}>Ver detalhes <ChevronRightIcon aria-hidden="true" /></button></span>
                              <span className={styles.assessmentDate}><small>Data</small>{formatDate(grade.examDate)}</span>
                              <span className={styles.assessmentGrade}><small>Nota</small><strong>{visibleGrade ? grade.value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—'}</strong></span>
                              <span className={styles.assessmentWeight}><small>Peso</small>{grade.weight}%</span>
                              <span className={styles.assessmentStatus}><small>Situação</small><span className={grade.status === GradeStatus.PENDING ? styles.pending : styles.published}>{statusLabel}</span></span>
                            </div>
                          );
                        })}
                        <div className={styles.groupFootnote}>A média considera somente as notas publicadas deste período.</div>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </>
        ) : (
          <div className={styles.emptyList}>Ainda não há notas para os filtros selecionados.</div>
        )}
      </section>
    </main>
  );
}
