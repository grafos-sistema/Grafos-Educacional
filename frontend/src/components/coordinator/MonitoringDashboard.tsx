'use client';

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AcademicCapIcon,
  ArrowLeftIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  MagnifyingGlassIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import { useAuthStore } from '@/stores/authStore';
import { UserRole } from '@/types/user.types';
import { classesService } from '@/services/classes.service';
import { gradesService } from '@/services/grades.service';
import { attendancesService } from '@/services/attendances.service';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { AttendanceStatus } from '@/types/attendance.types';
import type { Attendance } from '@/types/attendance.types';
import type { Class, ClassEnrollment, ClassSubject, PaginatedClasses } from '@/types/class.types';
import { GradeStatus, type Grade } from '@/types/grade.types';

const previewClassId = 'preview-ef1-ano-a';
const previewInstitutionId = 'preview-institution';
const previewTeacherId = 'preview-teacher';
const previewSubjectId = 'preview-biologia';
const previewCreatedAt = '2026-01-05T12:00:00.000Z';

const previewClass: Class = {
  id: previewClassId,
  name: 'EF1 | 1º Ano A',
  grade: '1º Ano',
  isActive: true,
  institutionId: previewInstitutionId,
  courseId: 'preview-course',
  academicYearId: 'preview-year',
  academicYear: { id: 'preview-year', name: '2026', year: 2026 },
  createdAt: previewCreatedAt,
  updatedAt: previewCreatedAt,
};

const previewClassesData: PaginatedClasses = {
  data: [previewClass],
  meta: {
    total: 1,
    page: 1,
    limit: 100,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
};

const previewStudentSeeds: Array<[string, string, string, string]> = [
  ['student-ana', 'Ana', 'Souza', 'PREV-001'],
  ['student-lucas', 'Lucas', 'Almeida', 'PREV-002'],
  ['student-marina', 'Marina', 'Santos', 'PREV-003'],
  ['student-pedro', 'Pedro', 'Lima', 'PREV-004'],
];

const previewStudents: ClassEnrollment[] = previewStudentSeeds.map(
  ([studentId, firstName, lastName, registrationNumber]) => ({
  id: `enrollment-${studentId}`,
  enrollmentDate: previewCreatedAt,
  isActive: true,
  classId: previewClassId,
  studentId,
  student: {
    id: studentId,
    userId: `user-${studentId}`,
    registrationNumber,
    isActive: true,
    firstName,
    lastName,
    email: `${studentId}@preview.local`,
  },
  })
);

const previewClassSubjects: ClassSubject[] = [
  {
    id: 'class-subject-biologia',
    classId: previewClassId,
    subjectId: previewSubjectId,
    teacherId: previewTeacherId,
    subject: {
      id: previewSubjectId,
      name: 'Biologia',
      isActive: true,
      institutionId: previewInstitutionId,
      createdAt: previewCreatedAt,
      updatedAt: previewCreatedAt,
    },
    teacher: {
      id: previewTeacherId,
      email: 'marcio.preview@grafos.local',
      role: UserRole.TEACHER,
      firstName: 'Ana Paula',
      lastName: 'Andrade',
      isActive: true,
      emailVerified: true,
      createdAt: previewCreatedAt,
      updatedAt: previewCreatedAt,
    },
    createdAt: previewCreatedAt,
    updatedAt: previewCreatedAt,
  },
];

type MonitoringPeriod = 'first' | 'second' | 'year';
type StudentFilter = 'all' | 'attention' | 'pending';
type StudentSort = 'priority' | 'name' | 'attendance' | 'grade';

type PreviewPeriodDefinition = {
  label: string;
  dates: string;
  grades: Array<number | null>;
  presentCounts: number[];
  recordsPerStudent: number;
};

const previewPeriodDefinitions: Record<MonitoringPeriod, PreviewPeriodDefinition> = {
  first: {
    label: '1º Bimestre',
    dates: 'fev. – abr. 2026',
    grades: [8, 8.4, 7.9, 8.8],
    presentCounts: [35, 33, 36, 34],
    recordsPerStudent: 38,
  },
  second: {
    label: '2º Bimestre',
    dates: 'mai. – ago. 2026',
    grades: [8.2, 7.6, null, 8.8],
    presentCounts: [32, 28, 35, 34],
    recordsPerStudent: 38,
  },
  year: {
    label: 'Ano letivo',
    dates: 'fev. – ago. 2026',
    grades: [8.1, 8, 7.9, 8.8],
    presentCounts: [67, 61, 71, 68],
    recordsPerStudent: 76,
  },
};

const previewPreviousPeriod: Record<MonitoringPeriod, MonitoringPeriod | null> = {
  first: null,
  second: 'first',
  year: 'second',
};

const buildPreviewGrades = (period: MonitoringPeriod): Grade[] =>
  previewStudents.flatMap((enrollment, index) => {
    const value = previewPeriodDefinitions[period].grades[index];
    if (value === null) return [];

    return [{
      id: `grade-${period}-${enrollment.studentId}`,
      value,
      weight: 1,
      examType: `Avaliação do ${previewPeriodDefinitions[period].label}`,
      status: GradeStatus.PUBLISHED,
      isVisibleToStudents: true,
      createdAt: previewCreatedAt,
      updatedAt: previewCreatedAt,
      studentId: enrollment.studentId,
      classSubjectId: previewClassSubjects[0].id,
      academicPeriodId: `preview-period-${period}`,
      teacherId: previewTeacherId,
    }];
  });

const buildPreviewAttendances = (period: MonitoringPeriod): Attendance[] =>
  previewStudents.flatMap((enrollment, studentIndex) =>
    Array.from({ length: previewPeriodDefinitions[period].recordsPerStudent }, (_, recordIndex) => ({
      id: `attendance-${period}-${studentIndex}-${recordIndex}`,
      date: `2026-${period === 'first' ? '03' : '08'}-${String((recordIndex % 28) + 1).padStart(2, '0')}`,
      status:
        recordIndex < previewPeriodDefinitions[period].presentCounts[studentIndex]
          ? AttendanceStatus.PRESENT
          : AttendanceStatus.ABSENT,
      createdAt: previewCreatedAt,
      updatedAt: previewCreatedAt,
      studentId: enrollment.studentId,
      classId: previewClassId,
      classSubjectId: previewClassSubjects[0].id,
      teacherId: previewTeacherId,
    }))
  );

const previewDatasets: Record<MonitoringPeriod, { grades: Grade[]; attendances: Attendance[] }> = {
  first: { grades: buildPreviewGrades('first'), attendances: buildPreviewAttendances('first') },
  second: { grades: buildPreviewGrades('second'), attendances: buildPreviewAttendances('second') },
  year: { grades: buildPreviewGrades('year'), attendances: buildPreviewAttendances('year') },
};

type MonitoredStudent = {
  enrollment: ClassEnrollment;
  studentAverage: number;
  gradeCount: number;
  attendanceRate: number;
  attendanceCount: number;
  isAtRisk: boolean;
  hasPendingData: boolean;
  issues: string[];
};

const formatPercent = (value: number) =>
  `${(Math.trunc(value * 100) / 100).toFixed(2)}%`;

export default function MonitoringDashboard({ preview = false }: { preview?: boolean }) {
  const router = useRouter();
  const { user } = useAuthStore();
  const [selectedClassId, setSelectedClassId] = useState(preview ? previewClassId : '');
  const [previewPeriod, setPreviewPeriod] = useState<MonitoringPeriod>('second');
  const [studentSearch, setStudentSearch] = useState('');
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('all');
  const [studentSort, setStudentSort] = useState<StudentSort>('priority');
  const dashboardRoute =
    user?.activeProfile === UserRole.COORDINATOR
      ? '/coordinator/dashboard'
      : '/admin/dashboard';

  const { data: fetchedClassesData, isLoading: loadingClasses } = useQuery({
    queryKey: ['classes-monitoring', user?.institutionId],
    queryFn: () =>
      classesService.findAll({
        institutionId: user?.institutionId,
        limit: 100,
      }),
    enabled: !preview && !!user?.institutionId,
  });

  const classesData = preview ? previewClassesData : fetchedClassesData;

  const { data: fetchedEnrollments, isLoading: loadingEnrollments } = useQuery({
    queryKey: ['enrollments-monitoring', selectedClassId],
    queryFn: () => classesService.getEnrollments(selectedClassId),
    enabled: !preview && !!selectedClassId,
  });

  const enrollments = preview ? previewStudents : fetchedEnrollments;

  const { data: fetchedClassSubjects, isLoading: loadingSubjects } = useQuery({
    queryKey: ['class-subjects-monitoring', selectedClassId],
    queryFn: () => classesService.getClassSubjects(selectedClassId),
    enabled: !preview && !!selectedClassId,
  });

  const classSubjects = preview ? previewClassSubjects : fetchedClassSubjects;

  const { data: fetchedClassGrades, isLoading: loadingGrades } = useQuery({
    queryKey: ['class-grades-monitoring', selectedClassId],
    queryFn: async () => {
      if (!classSubjects?.length) return [];

      const allGrades = await Promise.all(
        classSubjects.map(async (classSubject) => {
          try {
            return await gradesService.getClassSubjectGrades(classSubject.id);
          } catch {
            return [];
          }
        })
      );

      return allGrades.flat();
    },
    enabled: !preview && !!selectedClassId && !!classSubjects,
  });

  const classGrades = preview ? previewDatasets[previewPeriod].grades : fetchedClassGrades;

  const { data: fetchedClassAttendances, isLoading: loadingAttendances } = useQuery({
    queryKey: ['class-attendances-monitoring', selectedClassId],
    queryFn: async () => {
      if (!classSubjects?.length) return [];

      const allAttendances = await Promise.all(
        classSubjects.map(async (classSubject) => {
          try {
            return await attendancesService.getClassSubjectAttendances(classSubject.id);
          } catch {
            return [];
          }
        })
      );

      return allAttendances.flat();
    },
    enabled: !preview && !!selectedClassId && !!classSubjects,
  });

  const classAttendances = preview
    ? previewDatasets[previewPeriod].attendances
    : fetchedClassAttendances;

  const selectedClass = classesData?.data.find((classItem) => classItem.id === selectedClassId);
  const isLoading =
    loadingClasses ||
    loadingEnrollments ||
    loadingSubjects ||
    loadingGrades ||
    loadingAttendances;

  const studentMetrics = useMemo(
    () =>
      (enrollments ?? []).map((enrollment) => {
        const studentGrades =
          classGrades?.filter((grade) => grade.studentId === enrollment.studentId) ?? [];
        const studentAverage = studentGrades.length
          ? studentGrades.reduce((sum, grade) => sum + (grade.value || 0), 0) /
            studentGrades.length
          : 0;

        const studentAttendances =
          classAttendances?.filter((attendance) => attendance.studentId === enrollment.studentId) ??
          [];
        const presentCount = studentAttendances.filter(
          (attendance) => attendance.status === AttendanceStatus.PRESENT
        ).length;
        const attendanceRate = studentAttendances.length
          ? (presentCount / studentAttendances.length) * 100
          : 0;
        const hasPendingData = !studentGrades.length || !studentAttendances.length;
        const isAtRisk = preview
          ? (studentGrades.length > 0 && studentAverage < 6) ||
            (studentAttendances.length > 0 && attendanceRate < 75)
          : studentAverage < 6 || attendanceRate < 75;

        const issues = [];
        if (!studentGrades.length) issues.push('Sem notas lançadas');
        else if (studentAverage < 6) issues.push('Média abaixo de 6');
        if (!studentAttendances.length) issues.push('Frequência não registrada');
        else if (attendanceRate < 75) issues.push('Frequência abaixo de 75%');

        return {
          enrollment,
          studentAverage,
          gradeCount: studentGrades.length,
          attendanceRate,
          attendanceCount: studentAttendances.length,
          isAtRisk,
          hasPendingData,
          issues,
        };
      }),
    [enrollments, classGrades, classAttendances, preview]
  );

  const stats = useMemo(() => {
    const totalAttendances = classAttendances?.length ?? 0;
    const presentCount =
      classAttendances?.filter((attendance) => attendance.status === AttendanceStatus.PRESENT)
        .length ?? 0;
    const averageGrade = classGrades?.length
      ? classGrades.reduce((sum, grade) => sum + (grade.value || 0), 0) / classGrades.length
      : 0;

    return {
      totalStudents: enrollments?.length ?? 0,
      studentsAtRisk: studentMetrics.filter((student) => student.isAtRisk).length,
      studentsWithPendingData: preview
        ? studentMetrics.filter((student) => student.hasPendingData && !student.isAtRisk).length
        : 0,
      averageAttendance: totalAttendances ? (presentCount / totalAttendances) * 100 : 0,
      averageGrade,
      presentCount,
      totalAttendances,
      gradeCount: classGrades?.length ?? 0,
    };
  }, [enrollments, classGrades, classAttendances, studentMetrics, preview]);

  const atRiskStudents = studentMetrics.filter((student) => student.isAtRisk);
  const pendingDataStudents = studentMetrics.filter(
    (student) => student.hasPendingData && !student.isAtRisk
  );
  const normalizedSearch = studentSearch.trim().toLocaleLowerCase('pt-BR');
  const visibleStudents = studentMetrics
    .filter(({ enrollment, isAtRisk, hasPendingData }) => {
      const name = `${enrollment.student?.firstName ?? ''} ${enrollment.student?.lastName ?? ''}`
        .trim()
        .toLocaleLowerCase('pt-BR');
      const matchesSearch = !normalizedSearch || name.includes(normalizedSearch);
      const matchesFilter =
        studentFilter === 'all' ||
        (studentFilter === 'attention' && isAtRisk) ||
        (studentFilter === 'pending' && hasPendingData && !isAtRisk);
      return matchesSearch && matchesFilter;
    })
    .sort((left, right) => {
      const leftName = `${left.enrollment.student?.firstName ?? ''} ${left.enrollment.student?.lastName ?? ''}`;
      const rightName = `${right.enrollment.student?.firstName ?? ''} ${right.enrollment.student?.lastName ?? ''}`;

      if (studentSort === 'name') return leftName.localeCompare(rightName, 'pt-BR');
      if (studentSort === 'attendance') return left.attendanceRate - right.attendanceRate;
      if (studentSort === 'grade') return left.studentAverage - right.studentAverage;

      const priority = (student: MonitoredStudent) =>
        student.isAtRisk ? 0 : preview && student.hasPendingData ? 1 : 2;
      return priority(left) - priority(right) || leftName.localeCompare(rightName, 'pt-BR');
    });

  const currentPeriodSummary = preview ? previewPeriodDefinitions[previewPeriod] : null;
  const priorPeriod = preview ? previewPreviousPeriod[previewPeriod] : null;
  const priorDataset = priorPeriod ? previewDatasets[priorPeriod] : null;
  const priorAttendanceRate = priorDataset
    ? (priorDataset.attendances.filter((attendance) => attendance.status === AttendanceStatus.PRESENT).length /
        priorDataset.attendances.length) *
      100
    : null;
  const priorGradeAverage = priorDataset?.grades.length
    ? priorDataset.grades.reduce((sum, grade) => sum + grade.value, 0) / priorDataset.grades.length
    : null;
  const showStudents = (filter: StudentFilter) => {
    setStudentSearch('');
    setStudentFilter(filter);
    document.getElementById('student-roster')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-full bg-slate-50/70 dark:bg-gray-950">
      <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header className="mb-7">
          {!preview && <Button
            variant="ghost"
            onClick={() => router.push(dashboardRoute)}
            leftIcon={<ArrowLeftIcon className="h-4 w-4" />}
            className="mb-4 !px-2 !text-gray-500 hover:!text-gray-900 dark:hover:!text-white"
          >
            Voltar ao painel
          </Button>}

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary-700 dark:text-primary-300">
                {preview ? 'Prévia visual · dados ilustrativos' : 'Gestão escolar'}
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-white sm:text-3xl">
                Acompanhamento escolar
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-gray-600 dark:text-gray-400 sm:text-base">
                Veja frequência, desempenho e alunos que precisam de atenção em um só lugar.
              </p>
            </div>
            {selectedClass && (
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-3.5 py-2 text-sm font-medium text-primary-800 dark:border-primary-900 dark:bg-primary-950/50 dark:text-primary-200">
                <AcademicCapIcon className="h-4 w-4" />
                {selectedClass.name}
                {selectedClass.academicYear?.year ? ` · ${selectedClass.academicYear.year}` : ''}
              </div>
            )}
          </div>
        </header>

        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-5">
          <div
            className={`grid gap-4 sm:items-end ${
              preview
                ? 'sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(240px,0.45fr)_auto]'
                : 'sm:grid-cols-[minmax(0,1fr)_auto]'
            }`}
          >
            <Select
              label="Turma"
              value={selectedClassId}
              onChange={(event) => {
                setSelectedClassId(event.target.value);
                setStudentSearch('');
                setStudentFilter('all');
              }}
              required
              options={[
                { value: '', label: 'Selecione uma turma' },
                ...(classesData?.data.map((classItem) => ({
                  value: classItem.id,
                  label: `${classItem.name} · ${classItem.academicYear?.year ?? 'Sem ano letivo'}`,
                })) ?? []),
              ]}
            />
            {preview && (
              <Select
                label="Período"
                value={previewPeriod}
                onChange={(event) => setPreviewPeriod(event.target.value as MonitoringPeriod)}
                options={[
                  { value: 'first', label: '1º Bimestre' },
                  { value: 'second', label: '2º Bimestre' },
                  { value: 'year', label: 'Ano letivo' },
                ]}
              />
            )}
            <p className="pb-1 text-xs text-gray-500 dark:text-gray-400">
              {selectedClass
                ? `${classSubjects?.length ?? 0} disciplina(s) · ${preview && currentPeriodSummary ? currentPeriodSummary.dates : 'nesta turma'}`
                : 'Selecione uma turma para ver os indicadores'}
            </p>
          </div>
        </section>

        {!selectedClassId ? (
          <section className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center shadow-sm dark:border-gray-700 dark:bg-gray-900">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
              <ChartBarIcon className="h-7 w-7" />
            </span>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Escolha uma turma para começar
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500 dark:text-gray-400">
              Os indicadores, as disciplinas e a lista de alunos aparecerão aqui assim que você
              selecionar uma turma.
            </p>
          </section>
        ) : isLoading ? (
          <div className="rounded-2xl border border-gray-200 bg-white py-14 dark:border-gray-800 dark:bg-gray-900">
            <LoadingSpinner size="lg" text="Carregando dados da turma..." />
          </div>
        ) : (
          <>
            <section aria-label="Indicadores da turma" className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Alunos matriculados"
                value={String(stats.totalStudents)}
                detail={preview ? `na turma · ${currentPeriodSummary?.label}` : stats.totalStudents === 1 ? 'aluno nesta turma' : 'alunos nesta turma'}
                icon={<UserGroupIcon className="h-5 w-5" />}
                tone="blue"
              />
              <MetricCard
                label={preview ? 'Abaixo da meta' : 'Precisam de atenção'}
                value={String(stats.studentsAtRisk)}
                detail={preview
                  ? `${stats.studentsWithPendingData} com dados pendentes`
                  : stats.studentsAtRisk ? 'Confira os motivos abaixo' : 'Nenhum alerta ativo'}
                icon={<ExclamationTriangleIcon className="h-5 w-5" />}
                tone={stats.studentsAtRisk || stats.studentsWithPendingData ? 'amber' : 'green'}
              />
              <MetricCard
                label="Frequência média"
                value={formatPercent(stats.averageAttendance)}
                detail={preview
                  ? `${stats.presentCount}/${stats.totalAttendances} presenças · ${priorAttendanceRate === null
                    ? 'período de referência'
                    : `${stats.averageAttendance - priorAttendanceRate >= 0 ? '+' : ''}${(stats.averageAttendance - priorAttendanceRate).toFixed(2)} p.p. vs. ${previewPeriodDefinitions[priorPeriod!].label.toLowerCase()}`}`
                  : 'Presenças sobre os registros da turma'}
                icon={<CheckCircleIcon className="h-5 w-5" />}
                tone="green"
                compactValue
              />
              <MetricCard
                label="Média geral"
                value={stats.averageGrade.toFixed(1)}
                detail={preview
                  ? `${stats.gradeCount} nota(s) · ${priorGradeAverage === null
                    ? 'período de referência'
                    : `${stats.averageGrade - priorGradeAverage >= 0 ? '+' : ''}${(stats.averageGrade - priorGradeAverage).toFixed(1)} vs. período anterior`}`
                  : 'Considerando as notas lançadas'}
                icon={<ChartBarIcon className="h-5 w-5" />}
                tone="violet"
              />
            </section>

            {preview && (
              <div className="-mt-2 mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-sky-100 bg-sky-50/70 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
                <span className="font-semibold">{currentPeriodSummary?.label} · {currentPeriodSummary?.dates}</span>
                <span className="hidden text-sky-300 sm:inline">•</span>
                <span>Presença considera o registro marcado como “Presente”.</span>
                {priorPeriod && <span className="font-medium">Comparação: {previewPeriodDefinitions[priorPeriod].label.toLowerCase()}.</span>}
              </div>
            )}

            <section className="mb-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">
                      Ação recomendada
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-gray-900 dark:text-white">
                      Acompanhamento prioritário
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                      {stats.studentsAtRisk} abaixo da meta
                    </span>
                    {preview && (
                      <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800 dark:bg-sky-950/50 dark:text-sky-300">
                        {stats.studentsWithPendingData} com dados pendentes
                      </span>
                    )}
                  </div>
                </div>

                {atRiskStudents.length === 0 && (!preview || pendingDataStudents.length === 0) ? (
                  <div className="flex min-h-44 flex-col items-center justify-center rounded-xl bg-emerald-50/70 px-5 py-8 text-center dark:bg-emerald-950/20">
                    <CheckCircleIcon className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                    <p className="mt-3 font-medium text-gray-900 dark:text-white">
                      Nenhuma ação prioritária
                    </p>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      A turma está dentro das metas e com os registros em dia.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {atRiskStudents.slice(0, 3).map((student) => {
                      const firstName = student.enrollment.student?.firstName ?? '';
                      const lastName = student.enrollment.student?.lastName ?? '';
                      const fullName = `${firstName} ${lastName}`.trim() || 'Aluno sem nome';

                      return (
                        <article
                          key={student.enrollment.id}
                          className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/70 dark:bg-amber-950/20 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sm font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-gray-900 dark:text-amber-300 dark:ring-amber-900">
                              {`${firstName.slice(0, 1)}${lastName.slice(0, 1)}`.toUpperCase() || '?'}
                            </span>
                            <div className="min-w-0">
                              <h3 className="truncate font-medium text-gray-900 dark:text-white">
                                {fullName}
                              </h3>
                              <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                                {student.issues.join(' · ')}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-3 text-sm">
                            <span className="text-gray-600 dark:text-gray-300">
                              Média <strong className="text-gray-900 dark:text-white">
                                {student.gradeCount ? student.studentAverage.toFixed(1) : '—'}
                              </strong>
                            </span>
                            <span className="text-gray-600 dark:text-gray-300">
                              Freq. <strong className="text-gray-900 dark:text-white">
                                {student.attendanceCount ? `${student.attendanceRate.toFixed(0)}%` : '—'}
                              </strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => showStudents('attention')}
                            className="shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 focus:outline-none focus:ring-4 focus:ring-amber-100 dark:border-amber-800 dark:bg-gray-900 dark:text-amber-200 dark:hover:bg-amber-950/60"
                          >
                            Ver na lista
                          </button>
                        </article>
                      );
                    })}
                    {preview && pendingDataStudents.slice(0, 3).map((student) => {
                      const firstName = student.enrollment.student?.firstName ?? '';
                      const lastName = student.enrollment.student?.lastName ?? '';
                      const fullName = `${firstName} ${lastName}`.trim() || 'Aluno sem nome';

                      return (
                        <article
                          key={student.enrollment.id}
                          className="flex flex-col gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-900/70 dark:bg-sky-950/20 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sm font-semibold text-sky-800 ring-1 ring-sky-200 dark:bg-gray-900 dark:text-sky-300 dark:ring-sky-900">
                              {`${firstName.slice(0, 1)}${lastName.slice(0, 1)}`.toUpperCase() || '?'}
                            </span>
                            <div className="min-w-0">
                              <h3 className="truncate font-medium text-gray-900 dark:text-white">{fullName}</h3>
                              <p className="mt-1 text-xs text-sky-800 dark:text-sky-300">{student.issues.join(' · ')}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => showStudents('pending')}
                            className="shrink-0 rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs font-semibold text-sky-900 transition hover:bg-sky-100 focus:outline-none focus:ring-4 focus:ring-sky-100 dark:border-sky-800 dark:bg-gray-900 dark:text-sky-200 dark:hover:bg-sky-950/60"
                          >
                            Ver pendência
                          </button>
                        </article>
                      );
                    })}
                    {atRiskStudents.length > 3 && (
                      <p className="pt-1 text-center text-sm text-gray-500 dark:text-gray-400">
                        Mais {atRiskStudents.length - 3} aluno(s) aparecem na lista completa abaixo.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">
                      Visão por componente
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-gray-900 dark:text-white">
                      Disciplinas da turma
                    </h2>
                  </div>
                  <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-800 dark:bg-primary-950/60 dark:text-primary-200">
                    {classSubjects?.length ?? 0}
                  </span>
                </div>

                {!classSubjects?.length ? (
                  <div className="flex min-h-44 items-center justify-center rounded-xl bg-gray-50 px-5 text-center dark:bg-gray-800/60">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Nenhuma disciplina atribuída a esta turma.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {classSubjects.map((classSubject) => {
                      const subjectGrades =
                        classGrades?.filter((grade) => grade.classSubjectId === classSubject.id) ??
                        [];
                      const subjectAverage = subjectGrades.length
                        ? subjectGrades.reduce((sum, grade) => sum + (grade.value || 0), 0) /
                          subjectGrades.length
                        : 0;
                      const isLow = subjectGrades.length > 0 && subjectAverage < 6;
                      const progress = Math.max(0, Math.min(subjectAverage * 10, 100));

                      return (
                        <article
                          key={classSubject.id}
                          className="rounded-xl border border-gray-200 p-4 dark:border-gray-800"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="truncate font-medium text-gray-900 dark:text-white">
                                {classSubject.subject?.name ?? 'Disciplina sem nome'}
                              </h3>
                              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                {classSubject.teacher
                                  ? `Prof. ${classSubject.teacher.firstName} ${classSubject.teacher.lastName}`
                                  : 'Professor não definido'}
                              </p>
                            </div>
                            {isLow && <Badge variant="warning" size="sm">Abaixo da meta</Badge>}
                          </div>
                          <div className="mt-4 flex items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                              <div
                                className={`h-full rounded-full ${isLow ? 'bg-amber-500' : 'bg-primary-500'}`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <span className={`min-w-12 text-right text-sm font-semibold ${isLow ? 'text-amber-700 dark:text-amber-300' : 'text-gray-800 dark:text-gray-200'}`}>
                              {subjectGrades.length ? subjectAverage.toFixed(1) : '—'}
                              <span className="ml-1 font-normal text-gray-400">/ 10</span>
                            </span>
                          </div>
                          {!subjectGrades.length && (
                            <p className="mt-2 text-xs text-gray-400">Ainda sem notas lançadas</p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <section id="student-roster" className="scroll-mt-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
              <div className="border-b border-gray-100 p-5 dark:border-gray-800 sm:p-6">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">
                      Visão individual
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-gray-900 dark:text-white">
                      Alunos da turma
                    </h2>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      {stats.totalStudents} {stats.totalStudents === 1 ? 'aluno matriculado' : 'alunos matriculados'}
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap xl:flex-nowrap">
                    <label className="relative block sm:min-w-64">
                      <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                      <input
                        type="search"
                        value={studentSearch}
                        onChange={(event) => setStudentSearch(event.target.value)}
                        placeholder="Buscar aluno"
                        aria-label="Buscar aluno pelo nome"
                        className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:focus:ring-primary-900/30"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                      Ordenar
                      <select
                        value={studentSort}
                        onChange={(event) => setStudentSort(event.target.value as StudentSort)}
                        aria-label="Ordenar alunos"
                        className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-700 outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:focus:ring-primary-900/30"
                      >
                        <option value="priority">Prioridade</option>
                        <option value="attendance">Menor frequência</option>
                        <option value="grade">Menor média</option>
                        <option value="name">Nome</option>
                      </select>
                    </label>
                    <div className="inline-flex rounded-xl bg-gray-100 p-1 dark:bg-gray-800" aria-label="Filtrar alunos">
                      <FilterButton
                        active={studentFilter === 'all'}
                        onClick={() => setStudentFilter('all')}
                      >
                        Todos
                      </FilterButton>
                      <FilterButton
                        active={studentFilter === 'attention'}
                        onClick={() => setStudentFilter('attention')}
                      >
                        {preview ? 'Abaixo da meta' : 'Em atenção'}
                      </FilterButton>
                      {preview && (
                        <FilterButton
                          active={studentFilter === 'pending'}
                          onClick={() => setStudentFilter('pending')}
                        >
                          Dados pendentes ({stats.studentsWithPendingData})
                        </FilterButton>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {!studentMetrics.length ? (
                <div className="px-6 py-14 text-center">
                  <UserGroupIcon className="mx-auto h-9 w-9 text-gray-300 dark:text-gray-600" />
                  <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                    Nenhum aluno matriculado nesta turma.
                  </p>
                </div>
              ) : !visibleStudents.length ? (
                <div className="px-6 py-14 text-center">
                  <MagnifyingGlassIcon className="mx-auto h-9 w-9 text-gray-300 dark:text-gray-600" />
                  <p className="mt-3 font-medium text-gray-700 dark:text-gray-200">
                    Nenhum aluno encontrado
                  </p>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    Ajuste a busca ou o filtro para ver outros resultados.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-[780px] w-full text-left">
                    <thead className="bg-gray-50/80 dark:bg-gray-800/60">
                      <tr className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-500 dark:text-gray-400">
                        <th scope="col" className="px-6 py-3.5">Aluno</th>
                        <th scope="col" className="px-4 py-3.5">Matrícula</th>
                        <th scope="col" className="px-4 py-3.5">Média</th>
                        <th scope="col" className="px-4 py-3.5">Frequência</th>
                        <th scope="col" className="px-6 py-3.5 text-right">Situação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {visibleStudents.map((student) => {
                        const firstName = student.enrollment.student?.firstName ?? '';
                        const lastName = student.enrollment.student?.lastName ?? '';
                        const fullName = `${firstName} ${lastName}`.trim() || 'Aluno sem nome';

                        return (
                          <tr key={student.enrollment.id} className="transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-800 dark:bg-primary-950/60 dark:text-primary-200">
                                  {`${firstName.slice(0, 1)}${lastName.slice(0, 1)}`.toUpperCase() || '?'}
                                </span>
                                <span className="font-medium text-gray-900 dark:text-white">{fullName}</span>
                              </div>
                            </td>
                            <td className="px-4 py-4 text-sm text-gray-500 dark:text-gray-400">
                              {student.enrollment.student?.registrationNumber ||
                                student.enrollment.student?.enrollmentNumber ||
                                '—'}
                            </td>
                            <td className="px-4 py-4">
                              {student.gradeCount ? (
                                <span className={`text-sm font-semibold ${student.studentAverage < 6 ? 'text-rose-600 dark:text-rose-400' : 'text-gray-800 dark:text-gray-200'}`}>
                                  {student.studentAverage.toFixed(1)}
                                </span>
                              ) : (
                                <span className="text-sm text-gray-400">Sem notas</span>
                              )}
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-2.5">
                                <div className="h-1.5 w-16 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                                  <div
                                    className={`h-full rounded-full ${student.attendanceRate < 75 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                    style={{ width: `${Math.max(0, Math.min(student.attendanceRate, 100))}%` }}
                                  />
                                </div>
                                <span className={`text-sm font-medium ${student.attendanceCount && student.attendanceRate < 75 ? 'text-rose-600 dark:text-rose-400' : 'text-gray-700 dark:text-gray-300'}`}>
                                  {student.attendanceCount ? `${student.attendanceRate.toFixed(0)}%` : 'Sem registros'}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-right">
                              {student.isAtRisk ? (
                                <Badge variant="warning" size="sm">Atenção</Badge>
                              ) : preview && student.hasPendingData ? (
                                <Badge variant="info" size="sm">Dados pendentes</Badge>
                              ) : (
                                <Badge variant="success" size="sm">Regular</Badge>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {visibleStudents.length > 0 && (
                <div className="border-t border-gray-100 px-6 py-3 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
                  Exibindo {visibleStudents.length} de {studentMetrics.length} alunos
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

type MetricCardProps = {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  tone: 'blue' | 'amber' | 'green' | 'violet';
  compactValue?: boolean;
};

function MetricCard({ label, value, detail, icon, tone, compactValue = false }: MetricCardProps) {
  const tones = {
    blue: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    violet: 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300',
  };

  return (
    <article className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</p>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
          {icon}
        </span>
      </div>
      <p className={`mt-4 font-semibold tracking-tight tabular-nums text-gray-950 dark:text-white ${compactValue ? 'text-2xl sm:text-[1.75rem]' : 'text-3xl'}`}>
        {value}
      </p>
      <p className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">{detail}</p>
    </article>
  );
}

type FilterButtonProps = {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
};

function FilterButton({ active, children, onClick }: FilterButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
        active
          ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white'
          : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
      }`}
    >
      {children}
    </button>
  );
}
