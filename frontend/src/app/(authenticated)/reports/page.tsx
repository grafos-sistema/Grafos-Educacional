"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  AcademicCapIcon,
  ArrowDownTrayIcon,
  ArrowLeftIcon,
  ArrowPathIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  PrinterIcon,
  UserGroupIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MonthPicker } from "@/components/ui/MonthPicker";
import { Select } from "@/components/ui/Select";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useAuthStore } from "@/stores/authStore";
import { UserRole } from "@/types/user.types";
import {
  reportsService,
  type ReportFilters,
  type ReportOrientation,
} from "@/services/reports.service";

type ReportTab = "grades" | "attendance";
type PeriodMode = "monthly" | "bimonthly" | "annual";

const allowedRoles = [
  UserRole.SUPER_ADMIN_GLOBAL,
  UserRole.SUPER_ADMIN,
  UserRole.DIRECTOR,
  UserRole.INSTITUTION_ADMIN,
  UserRole.COORDINATOR,
  UserRole.TEACHER,
];

const formatScore = (value: number | string | null | undefined) =>
  value === null || value === undefined || value === ""
    ? "—"
    : Number(value).toLocaleString("pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      });

const formatPercentage = (value: number | string | null | undefined) =>
  value === null || value === undefined || value === ""
    ? "0,00"
    : Number(value).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

const monthLabel = (value: string) => {
  if (!value) return "";
  return new Date(`${value}-02T00:00:00`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
};

export default function ReportsPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const role = user?.activeProfile || user?.role;
  const isTeacher = role === UserRole.TEACHER;
  const isGlobalScope =
    role === UserRole.SUPER_ADMIN_GLOBAL || role === UserRole.SUPER_ADMIN;

  const [tab, setTab] = useState<ReportTab>("grades");
  const [institutionId, setInstitutionId] = useState("");
  const [institutionUnitId, setInstitutionUnitId] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [educationLevel, setEducationLevel] = useState("");
  const [periodMode, setPeriodMode] = useState<PeriodMode>("bimonthly");
  const [academicPeriodId, setAcademicPeriodId] = useState("");
  const [academicYearId, setAcademicYearId] = useState("");
  const [month, setMonth] = useState(() =>
    new Date().toISOString().slice(0, 7),
  );
  const [isPreparingPreview, setIsPreparingPreview] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFilename, setPreviewFilename] = useState("relatorio.pdf");
  const [previewOrientation, setPreviewOrientation] =
    useState<ReportOrientation>("landscape");
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (user && !allowedRoles.includes(role as UserRole)) {
      router.replace("/dashboard");
    }
  }, [role, router, user]);

  const { data: filterOptions, isLoading: loadingFilterOptions } = useQuery({
    queryKey: [
      "reports-filter-options",
      user?.institutionId,
      isTeacher,
      institutionId,
      institutionUnitId,
    ],
    queryFn: () =>
      reportsService.getFilterOptions({
        institutionId: institutionId || undefined,
        institutionUnitId: institutionUnitId || undefined,
      }),
    enabled: Boolean(user && allowedRoles.includes(role as UserRole)),
  });

  const { data: classSubjects = [], isLoading: loadingClassSubjects } =
    useQuery({
      queryKey: ["reports-class-subjects", classId, isTeacher],
      queryFn: () => reportsService.getClassSubjects(classId),
      enabled: Boolean(classId),
    });

  const classes = filterOptions?.classes ?? [];
  const students = useMemo(
    () =>
      (filterOptions?.students ?? []).filter(
        (student) => !classId || student.classIds.includes(classId),
      ),
    [classId, filterOptions?.students],
  );
  const teachers = useMemo(
    () =>
      (filterOptions?.teachers ?? []).filter(
        (teacher) =>
          (!classId || teacher.classIds.includes(classId)) &&
          (!subjectId || teacher.subjectIds.includes(subjectId)),
      ),
    [classId, filterOptions?.teachers, subjectId],
  );
  const visibleClasses = useMemo(
    () =>
      classes.filter(
        (item) => !academicYearId || item.academicYearId === academicYearId,
      ),
    [academicYearId, classes],
  );
  const academicPeriods = filterOptions?.academicPeriods ?? [];
  const periodYears = useMemo(
    () => new Set(academicPeriods.map((period) => period.academicYear.id)),
    [academicPeriods],
  );

  const subjects = useMemo(() => {
    if (classId) {
      return classSubjects
        .map((item) => item.subject)
        .filter((subject): subject is NonNullable<typeof subject> =>
          Boolean(subject),
        );
    }
    return filterOptions?.subjects ?? [];
  }, [classId, classSubjects, filterOptions?.subjects]);

  const filters = useMemo<ReportFilters>(
    () => ({
      institutionId: isGlobalScope ? institutionId || undefined : undefined,
      institutionUnitId: isGlobalScope
        ? institutionUnitId || undefined
        : undefined,
      classId: classId || undefined,
      subjectId: subjectId || undefined,
      studentId: studentId || undefined,
      teacherId: isTeacher ? undefined : teacherId || undefined,
      educationLevel: educationLevel || undefined,
      periodMode,
      academicPeriodId:
        periodMode === "bimonthly" ? academicPeriodId || undefined : undefined,
      academicYearId:
        periodMode !== "monthly" ? academicYearId || undefined : undefined,
      month: periodMode === "monthly" ? month || undefined : undefined,
    }),
    [
      academicPeriodId,
      academicYearId,
      classId,
      educationLevel,
      institutionId,
      institutionUnitId,
      isGlobalScope,
      isTeacher,
      month,
      periodMode,
      studentId,
      subjectId,
      teacherId,
    ],
  );
  const reportScopeReady = !isGlobalScope || Boolean(institutionId);

  const {
    data: overview,
    isLoading: loadingOverview,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ["reports-overview", filters],
    queryFn: () => reportsService.getOverview(filters),
    enabled: Boolean(
      user && allowedRoles.includes(role as UserRole) && reportScopeReady,
    ),
  });

  const {
    data: gradesReport,
    isLoading: loadingGrades,
    refetch: refetchGrades,
  } = useQuery({
    queryKey: ["reports-grades", filters],
    queryFn: () => reportsService.getGrades(filters),
    enabled: Boolean(
      user &&
        tab === "grades" &&
        allowedRoles.includes(role as UserRole) &&
        reportScopeReady,
    ),
  });

  const {
    data: attendanceReport,
    isLoading: loadingAttendance,
    refetch: refetchAttendance,
  } = useQuery({
    queryKey: ["reports-attendance", filters],
    queryFn: () => reportsService.getAttendance(filters),
    enabled: Boolean(
      user &&
        tab === "attendance" &&
        allowedRoles.includes(role as UserRole) &&
        reportScopeReady,
    ),
  });

  const handleClassChange = (value: string) => {
    setClassId(value);
    setSubjectId("");
    setStudentId("");
    setTeacherId("");
    setEducationLevel("");
  };

  const selectedClass = classes.find((item) => item.id === classId);
  const selectedPeriod = academicPeriods.find(
    (period) => period.id === academicPeriodId,
  );

  const refresh = () => {
    refetchOverview();
    if (tab === "grades") refetchGrades();
    else refetchAttendance();
  };

  const replacePreviewUrl = (nextUrl: string | null) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  };

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const loadPreview = async (orientation: ReportOrientation) => {
    setIsPreparingPreview(true);
    try {
      const { blob, filename } = await reportsService.downloadPdf({
        ...filters,
        tab,
        orientation,
      });
      replacePreviewUrl(URL.createObjectURL(blob));
      setPreviewFilename(filename);
    } finally {
      setIsPreparingPreview(false);
    }
  };

  const openPreview = async () => {
    setIsPreviewOpen(true);
    await loadPreview(previewOrientation);
  };

  const closePreview = () => {
    setIsPreviewOpen(false);
    replacePreviewUrl(null);
  };

  const changePreviewOrientation = async (orientation: ReportOrientation) => {
    setPreviewOrientation(orientation);
    await loadPreview(orientation);
  };

  const downloadPreview = () => {
    if (!previewUrl) return;
    const anchor = document.createElement("a");
    anchor.href = previewUrl;
    anchor.download = previewFilename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const printPreview = () => {
    if (!previewUrl) return;
    const printWindow = window.open(previewUrl, "_blank");
    if (!printWindow) return;
    window.setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 800);
  };

  if (!user || !allowedRoles.includes(role as UserRole)) return null;

  if (isPreviewOpen) {
    return (
      <div className="fixed inset-0 z-[200] flex min-h-screen flex-col bg-slate-100 dark:bg-slate-950">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[#e3e5e9] bg-white px-4 py-3 dark:border-gray-800 dark:bg-gray-900 sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={closePreview}
              leftIcon={<ArrowLeftIcon className="h-4 w-4" />}
            >
              Voltar ao relatório
            </Button>
            <div className="hidden border-l border-[#e3e5e9] pl-3 sm:block dark:border-gray-700">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Pré-visualização
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Folha A4 antes de imprimir ou baixar
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <div
              className="flex border border-[#e3e5e9] bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-800"
              role="group"
              aria-label="Orientação da folha"
            >
              {(
                [
                  ["portrait", "Retrato"],
                  ["landscape", "Paisagem"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={previewOrientation === value}
                  onClick={() => changePreviewOrientation(value)}
                  disabled={isPreparingPreview}
                  className={`px-3 py-1.5 text-sm font-medium transition-colors ${previewOrientation === value ? "bg-white text-primary-700 shadow-sm dark:bg-gray-700 dark:text-primary-300" : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={printPreview}
              disabled={!previewUrl || isPreparingPreview}
              leftIcon={<PrinterIcon className="h-4 w-4" />}
            >
              Imprimir
            </Button>
            <Button
              size="sm"
              onClick={downloadPreview}
              disabled={!previewUrl || isPreparingPreview}
              leftIcon={<ArrowDownTrayIcon className="h-4 w-4" />}
            >
              Baixar PDF
            </Button>
          </div>
        </header>

        <main className="flex min-h-0 flex-1 items-center justify-center bg-slate-200 dark:bg-slate-950">
          {isPreparingPreview ? (
            <LoadingSpinner size="lg" text="Preparando pré-visualização..." />
          ) : previewUrl ? (
            <iframe
              title="Pré-visualização do relatório PDF"
              src={previewUrl}
              className="h-full w-full border-0 bg-white"
            />
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Não foi possível carregar a pré-visualização.
            </p>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-600">
            Gestão e acompanhamento
          </p>
          <h1 className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            Relatórios
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Consulte alunos, professores, notas e frequência em uma visão
            mensal, bimestral ou anual.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={refresh}
            disabled={!reportScopeReady}
            leftIcon={<ArrowPathIcon className="h-4 w-4" />}
          >
            Atualizar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={openPreview}
            disabled={!reportScopeReady}
            isLoading={isPreparingPreview}
            leftIcon={<ArrowDownTrayIcon className="h-4 w-4" />}
          >
            Visualizar relatório
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: "Alunos",
            value: overview?.summary.students,
            icon: UserGroupIcon,
          },
          {
            label: "Professores",
            value: overview?.summary.teachers,
            icon: UsersIcon,
          },
          {
            label: "Turmas",
            value: overview?.summary.classes,
            icon: AcademicCapIcon,
          },
          {
            label: "Média geral",
            value: formatScore(overview?.summary.averageGrade),
            icon: ChartBarIcon,
          },
          {
            label: "Frequência",
            value: `${formatPercentage(overview?.summary.attendanceRate)}%`,
            icon: CalendarDaysIcon,
          },
          {
            label: "Lançamentos",
            value: overview?.summary.gradeCount,
            icon: BookOpenIcon,
          },
        ].map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-lg border border-[#e3e5e9] bg-white p-4 dark:border-gray-700 dark:bg-gray-800"
          >
            <Icon className="h-5 w-5 text-primary-600" />
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              {label}
            </p>
            <p className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">
              {loadingOverview || !reportScopeReady ? "—" : (value ?? 0)}
            </p>
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-[#e3e5e9] bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {isGlobalScope ? (
            <>
              <Select
                label="Município"
                value={institutionId}
                onChange={(event) => {
                  setInstitutionId(event.target.value);
                  setInstitutionUnitId("");
                  setAcademicYearId("");
                  setAcademicPeriodId("");
                  setClassId("");
                  setSubjectId("");
                  setStudentId("");
                  setTeacherId("");
                  setEducationLevel("");
                }}
                disabled={loadingFilterOptions}
                options={[
                  {
                    value: "",
                    label: loadingFilterOptions
                      ? "Carregando municípios..."
                      : "Selecione um município",
                  },
                  ...(filterOptions?.institutions ?? []).map((item) => ({
                    value: item.id,
                    label: item.name,
                  })),
                ]}
              />
              <Select
                label="Escola ou anexo"
                value={institutionUnitId}
                onChange={(event) => {
                  setInstitutionUnitId(event.target.value);
                  setAcademicYearId("");
                  setAcademicPeriodId("");
                  setClassId("");
                  setSubjectId("");
                  setStudentId("");
                  setTeacherId("");
                  setEducationLevel("");
                }}
                disabled={!institutionId || loadingFilterOptions}
                options={[
                  { value: "", label: "Todas as escolas e anexos" },
                  ...(filterOptions?.institutionUnits ?? []).map((item) => ({
                    value: item.id,
                    label: item.displayName || item.name,
                  })),
                ]}
              />
            </>
          ) : null}
          <Select
            label="Visão do período"
            value={periodMode}
            onChange={(event) => {
              setPeriodMode(event.target.value as PeriodMode);
              setAcademicPeriodId("");
              setAcademicYearId("");
            }}
            disabled={!reportScopeReady}
            options={[
              { value: "monthly", label: "Mensal" },
              { value: "bimonthly", label: "Bimestral" },
              { value: "annual", label: "Anual" },
            ]}
          />
          {periodMode !== "monthly" ? (
            <Select
              label="Ano letivo"
              value={academicYearId}
              onChange={(event) => {
                setAcademicYearId(event.target.value);
                setAcademicPeriodId("");
                setClassId("");
                setSubjectId("");
                setStudentId("");
                setTeacherId("");
              }}
              disabled={loadingFilterOptions || !reportScopeReady}
              options={[
                { value: "", label: "Todos os anos" },
                ...(filterOptions?.academicYears ?? []).map((item) => ({
                  value: item.id,
                  label: item.name,
                })),
              ]}
            />
          ) : (
            <MonthPicker
              label="Mês de referência"
              value={month}
              onChange={setMonth}
              disabled={!reportScopeReady}
            />
          )}
          {periodMode === "bimonthly" ? (
            <Select
              label="Período acadêmico"
              value={academicPeriodId}
              onChange={(event) => setAcademicPeriodId(event.target.value)}
              disabled={loadingFilterOptions || !reportScopeReady}
              options={[
                { value: "", label: "Todos os períodos" },
                ...academicPeriods
                  .filter(
                    (period) =>
                      !academicYearId ||
                      period.academicYear.id === academicYearId,
                  )
                  .map((period) => ({
                    value: period.id,
                    label:
                      periodYears.size > 1
                        ? `${period.name} • ${period.academicYear.name}`
                        : period.name,
                  })),
              ]}
            />
          ) : null}
          <Select
            label="Turma"
            value={classId}
            onChange={(event) => handleClassChange(event.target.value)}
            disabled={loadingFilterOptions || !reportScopeReady}
            options={[
              {
                value: "",
                label: loadingFilterOptions
                  ? "Carregando..."
                  : "Todas as turmas",
              },
              ...visibleClasses.map((item) => ({
                value: item.id,
                label: `${item.name}${item.shift ? ` • ${item.shift}` : ""}`,
              })),
            ]}
          />
          <Select
            label="Disciplina"
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
            disabled={
              loadingClassSubjects || loadingFilterOptions || !reportScopeReady
            }
            options={[
              { value: "", label: "Todas as disciplinas" },
              ...subjects.map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
          {!isTeacher ? (
            <Select
              label="Professor"
              value={teacherId}
              onChange={(event) => setTeacherId(event.target.value)}
              disabled={loadingFilterOptions || !reportScopeReady}
              options={[
                { value: "", label: "Todos os professores" },
                ...teachers.map((item) => ({
                  value: item.id,
                  label: item.name,
                })),
              ]}
            />
          ) : null}
          <Select
            label="Aluno"
            value={studentId}
            onChange={(event) => setStudentId(event.target.value)}
            disabled={loadingFilterOptions || !reportScopeReady}
            options={[
              { value: "", label: "Todos os alunos" },
              ...students.map((item) => ({
                value: item.id,
                label: `${item.name} • ${item.registrationNumber}`,
              })),
            ]}
          />
          {!classId ? (
            <Select
              label="Nível de ensino"
              value={educationLevel}
              onChange={(event) => setEducationLevel(event.target.value)}
              disabled={loadingFilterOptions || !reportScopeReady}
              options={[
                { value: "", label: "Todos os níveis" },
                ...(filterOptions?.educationLevels ?? []).map((item) => ({
                  value: item,
                  label: item,
                })),
              ]}
            />
          ) : (
            <div className="flex min-h-[70px] flex-col justify-center rounded-md border border-[#e3e5e9] bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-900/40">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                Nível de ensino
              </span>
              <span className="mt-1 text-sm font-semibold text-gray-800 dark:text-gray-200">
                {selectedClass?.educationLevel || "Definido pela turma"}
              </span>
            </div>
          )}
        </div>
        {isGlobalScope && !institutionId ? (
          <p className="mt-4 rounded-md border border-primary-200 bg-primary-50 px-3 py-2 text-sm text-primary-800 dark:border-primary-900 dark:bg-primary-950/30 dark:text-primary-200">
            Selecione um município para carregar os dados do relatório.
          </p>
        ) : null}
        <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
          {periodMode === "monthly"
            ? `Mostrando os lançamentos de ${monthLabel(month)}.`
            : periodMode === "annual"
              ? "A visão anual consolida os períodos do ano letivo selecionado."
              : selectedPeriod
                ? `Período selecionado: ${selectedPeriod.name}.`
                : "Selecione o ano e o período para delimitar os dados do relatório."}
        </p>
      </section>

      <div className="flex gap-1 border-b border-[#e3e5e9]">
        {(["grades", "attendance"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`border-b-2 px-4 py-3 text-sm font-medium ${tab === value ? "border-primary-600 text-primary-700" : "border-transparent text-gray-500"}`}
          >
            {value === "grades" ? "Notas e boletim" : "Frequência"}
          </button>
        ))}
      </div>

      {tab === "grades" ? (
        <>
          <section className="overflow-hidden rounded-lg border border-[#e0e0e0] bg-white dark:border-gray-700 dark:bg-gray-800">
            <div className="flex items-center justify-between border-b border-[#e0e0e0] px-5 py-4 dark:border-gray-700">
              <div>
                <h2 className="font-semibold text-gray-900 dark:text-white">
                  Desempenho dos alunos
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Notas, 2ª chamada, recuperação e resultado final no período
                  escolhido.
                </p>
              </div>
              <ChartBarIcon className="h-5 w-5 text-primary-600" />
            </div>
            {loadingGrades ? (
              <div className="p-10">
                <LoadingSpinner size="lg" text="Gerando relatório..." />
              </div>
            ) : gradesReport?.byStudent?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-sm">
                  <thead className="bg-[#f6f6f6] text-left text-xs uppercase tracking-wide text-gray-600 dark:bg-gray-700/50 dark:text-gray-300">
                    <tr>
                      <th className="px-4 py-3">Aluno</th>
                      <th className="px-4 py-3">Matrícula</th>
                      {["VA1", "VA2", "VA3", "VA4"].map((slot) => (
                        <th key={slot} className="px-4 py-3 text-center">
                          {slot}
                        </th>
                      ))}
                      <th className="px-4 py-3 text-center">2ª chamada</th>
                      <th className="px-4 py-3 text-center">Recuperação</th>
                      <th className="px-4 py-3 text-center">Final</th>
                      <th className="px-4 py-3 text-center">Média</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gradesReport.byStudent.map((student) => (
                      <tr
                        key={student.studentId}
                        className="border-t border-[#e0e0e0] odd:bg-white even:bg-[#f6f6f6] dark:border-gray-700 dark:odd:bg-gray-800 dark:even:bg-gray-800/80"
                      >
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                          {student.studentName}
                        </td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                          {student.registrationNumber || "—"}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {formatScore(student.va1)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {formatScore(student.va2)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {formatScore(student.va3)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {formatScore(student.va4)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {student.secondCall
                            ? `${formatScore(student.secondCall.score)}${student.secondCall.replacesSlot ? ` (${student.secondCall.replacesSlot})` : ""}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {formatScore(student.recovery)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {formatScore(student.final)}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold">
                          {formatScore(student.average)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-gray-500">
                Nenhum lançamento encontrado para os filtros selecionados.
              </div>
            )}
          </section>

          {studentId ? (
            <section className="overflow-hidden rounded-lg border border-[#e0e0e0] bg-white dark:border-gray-700 dark:bg-gray-800">
              <div className="border-b border-[#e0e0e0] px-5 py-4 dark:border-gray-700">
                <h2 className="font-semibold text-gray-900 dark:text-white">
                  Boletim individual
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Média por disciplina do aluno selecionado.
                </p>
              </div>
              {gradesReport?.bySubject?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#f6f6f6] text-left text-xs uppercase tracking-wide text-gray-600 dark:bg-gray-700/50 dark:text-gray-300">
                      <tr>
                        <th className="px-4 py-3">Disciplina</th>
                        <th className="px-4 py-3 text-center">Lançamentos</th>
                        <th className="px-4 py-3 text-center">Média</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gradesReport.bySubject.map((subject) => (
                        <tr
                          key={subject.subjectId}
                          className="border-t border-[#e0e0e0] odd:bg-white even:bg-[#f6f6f6] dark:border-gray-700 dark:odd:bg-gray-800 dark:even:bg-gray-800/80"
                        >
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                            {subject.subjectName}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {subject.gradeCount}
                          </td>
                          <td className="px-4 py-3 text-center font-semibold">
                            {formatScore(subject.average)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-sm text-gray-500">
                  Nenhuma nota encontrada para o aluno no período.
                </div>
              )}
            </section>
          ) : null}
        </>
      ) : (
        <section className="overflow-hidden rounded-lg border border-[#e0e0e0] bg-white dark:border-gray-700 dark:bg-gray-800">
          <div className="flex items-center gap-3 border-b border-[#e0e0e0] px-5 py-4 dark:border-gray-700">
            <CalendarDaysIcon className="h-5 w-5 text-primary-600" />
            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white">
                Frequência por aluno
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Presença, ausências, atrasos e justificativas na visão
                selecionada.
              </p>
            </div>
          </div>
          {loadingAttendance ? (
            <div className="p-10">
              <LoadingSpinner size="lg" text="Gerando relatório..." />
            </div>
          ) : attendanceReport?.byStudent?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-sm">
                <thead className="bg-[#f6f6f6] text-left text-xs uppercase tracking-wide text-gray-600 dark:bg-gray-700/50 dark:text-gray-300">
                  <tr>
                    <th className="px-4 py-3">Aluno</th>
                    <th className="px-4 py-3 text-center">Aulas</th>
                    <th className="px-4 py-3 text-center">Presentes</th>
                    <th className="px-4 py-3 text-center">Ausentes</th>
                    <th className="px-4 py-3 text-center">Atrasos</th>
                    <th className="px-4 py-3 text-center">Justificadas</th>
                    <th className="px-4 py-3 text-center">Frequência</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceReport.byStudent.map((student) => (
                    <tr
                      key={student.studentId}
                      className="border-t border-[#e0e0e0] odd:bg-white even:bg-[#f6f6f6] dark:border-gray-700 dark:odd:bg-gray-800 dark:even:bg-gray-800/80"
                    >
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                        {student.studentName}
                      </td>
                      <td className="px-4 py-3 text-center">{student.total}</td>
                      <td className="px-4 py-3 text-center">
                        {student.present}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {student.absent}
                      </td>
                      <td className="px-4 py-3 text-center">{student.late}</td>
                      <td className="px-4 py-3 text-center">
                        {student.excused}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">
                        {formatPercentage(student.attendanceRate)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-10 text-center text-sm text-gray-500">
              Nenhum registro de frequência encontrado para os filtros
              selecionados.
            </div>
          )}
        </section>
      )}

      <section className="rounded-lg border border-[#e3e5e9] bg-white dark:border-gray-700 dark:bg-gray-800">
        <div className="border-b border-[#e0e0e0] px-5 py-4 dark:border-gray-700">
          <h2 className="font-semibold text-gray-900 dark:text-white">
            Alunos por turma
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Quantidade de matrículas ativas em cada turma acessível.
          </p>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {overview?.classes.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between rounded-md border border-[#e3e5e9] px-4 py-3 dark:border-gray-700"
            >
              <div className="flex items-center gap-3">
                <BookOpenIcon className="h-5 w-5 text-gray-400" />
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {item.name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {item.grade}
                    {item.shift ? ` • ${item.shift}` : ""}
                  </p>
                </div>
              </div>
              <span className="font-semibold text-gray-900 dark:text-white">
                {item.students}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-[#e3e5e9] bg-white dark:border-gray-700 dark:bg-gray-800">
        <div className="border-b border-[#e0e0e0] px-5 py-4 dark:border-gray-700">
          <h2 className="font-semibold text-gray-900 dark:text-white">
            Professores e disciplinas
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Professores cadastrados no escopo e as disciplinas associadas a
            eles.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="bg-[#f6f6f6] text-left text-xs uppercase tracking-wide text-gray-600 dark:bg-gray-700/50 dark:text-gray-300">
              <tr>
                <th className="px-5 py-3">Professor</th>
                <th className="px-5 py-3">Disciplinas</th>
                <th className="px-5 py-3">Turmas</th>
              </tr>
            </thead>
            <tbody>
              {(overview?.teachers ?? []).map((teacher) => (
                <tr
                  key={teacher.id}
                  className="border-t border-[#e0e0e0] odd:bg-white even:bg-[#f6f6f6] dark:border-gray-700 dark:odd:bg-gray-800 dark:even:bg-gray-800/80"
                >
                  <td className="px-5 py-3 font-medium text-gray-900 dark:text-white">
                    {teacher.name}
                  </td>
                  <td className="px-5 py-3 text-gray-600 dark:text-gray-300">
                    {teacher.subjects.join(", ") ||
                      "Nenhuma disciplina vinculada"}
                  </td>
                  <td className="px-5 py-3 text-gray-600 dark:text-gray-300">
                    {teacher.classes.join(", ") || "Nenhuma turma vinculada"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
