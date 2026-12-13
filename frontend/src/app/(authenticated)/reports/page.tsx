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
  CheckCircleIcon,
  ChevronRightIcon,
  PrinterIcon,
  QuestionMarkCircleIcon,
  UserGroupIcon,
  UsersIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MonthPicker } from "@/components/ui/MonthPicker";
import { Select } from "@/components/ui/Select";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { ReportCatalogPanel } from "@/components/reports/ReportCatalogPanel";
import { useAuthStore } from "@/stores/authStore";
import { UserRole } from "@/types/user.types";
import {
  reportsService,
  type ReportFilters,
  type ReportOrientation,
  type ReportPagination,
} from "@/services/reports.service";

type ReportTab = "grades" | "attendance";
type PeriodMode = "monthly" | "bimonthly" | "annual";
type TeacherReportDetail = "students" | "grades" | "attendance";
const REPORT_PAGE_SIZE = 50;

function ReportPaginationControls({
  pagination,
  onPageChange,
  itemLabel = "alunos",
}: {
  pagination?: ReportPagination;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}) {
  if (!pagination || pagination.totalItems <= 0) return null;

  const firstItem = (pagination.page - 1) * pagination.pageSize + 1;
  const lastItem = Math.min(
    pagination.page * pagination.pageSize,
    pagination.totalItems,
  );
  const totalPages = Math.max(1, pagination.totalPages);

  return (
    <div className="flex flex-col gap-2 border-t border-[#e3e5e9] px-4 py-3 text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400 sm:flex-row sm:items-center sm:justify-between">
      <span>
        Exibindo {firstItem}–{lastItem} de {pagination.totalItems} {itemLabel}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(pagination.page - 1)}
          disabled={pagination.page <= 1}
          className="h-8 rounded-[5px] border border-gray-200 bg-white px-3 font-medium text-gray-700 enabled:hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
        >
          Anterior
        </button>
        <span className="min-w-[86px] text-center">
          Página {pagination.page} de {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={pagination.page >= totalPages}
          className="h-8 rounded-[5px] border border-gray-200 bg-white px-3 font-medium text-gray-700 enabled:hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
        >
          Próxima
        </button>
      </div>
    </div>
  );
}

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
  const canFilterInstitutionUnit =
    isGlobalScope || role === UserRole.INSTITUTION_ADMIN;

  const [tab, setTab] = useState<ReportTab>("grades");
  const [teacherReportDetail, setTeacherReportDetail] =
    useState<TeacherReportDetail | null>(null);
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
  const [gradePage, setGradePage] = useState(1);
  const [attendancePage, setAttendancePage] = useState(1);
  const [classesPage, setClassesPage] = useState(1);
  const [teachersPage, setTeachersPage] = useState(1);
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
      role,
      isTeacher,
      institutionId,
      institutionUnitId,
    ],
    queryFn: () =>
      reportsService.getFilterOptions({
        institutionId: institutionId || undefined,
        institutionUnitId: institutionUnitId || undefined,
      }),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    enabled: Boolean(user && allowedRoles.includes(role as UserRole)),
  });

  const { data: classSubjects = [], isLoading: loadingClassSubjects } =
    useQuery({
      queryKey: ["reports-class-subjects", classId, isTeacher],
      queryFn: () => reportsService.getClassSubjects(classId),
      staleTime: 5 * 60 * 1000,
      gcTime: 15 * 60 * 1000,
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

  useEffect(() => {
    if (periodMode === "monthly" || loadingFilterOptions || !filterOptions) {
      return;
    }

    setAcademicYearId((selectedYearId) => {
      if (
        selectedYearId &&
        filterOptions.academicYears.some((year) => year.id === selectedYearId)
      ) {
        return selectedYearId;
      }

      const currentYear = new Date().getFullYear();
      const defaultYear =
        filterOptions.academicYears.find((year) => year.year === currentYear) ??
        filterOptions.academicYears[0];

      return defaultYear?.id ?? "";
    });
  }, [academicYearId, filterOptions, loadingFilterOptions, periodMode]);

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
      institutionUnitId: canFilterInstitutionUnit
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
  useEffect(() => {
    setGradePage(1);
    setAttendancePage(1);
    setClassesPage(1);
    setTeachersPage(1);
  }, [filters]);
  const reportContextReady = !isGlobalScope || Boolean(institutionId);
  const reportPeriodReady =
    periodMode === "monthly" ? Boolean(month) : Boolean(academicYearId);
  const reportScopeReady = reportContextReady && reportPeriodReady;

  const {
    data: overview,
    isLoading: loadingOverview,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ["reports-overview", filters, classesPage, teachersPage],
    queryFn: () =>
      reportsService.getOverview({
        ...filters,
        classesPage,
        teachersPage,
        pageSize: REPORT_PAGE_SIZE,
      }),
    staleTime: 30 * 1000,
    enabled: Boolean(
      user && allowedRoles.includes(role as UserRole) && reportScopeReady,
    ),
  });

  const {
    data: gradesReport,
    isLoading: loadingGrades,
    refetch: refetchGrades,
  } = useQuery({
    queryKey: ["reports-grades", filters, gradePage],
    queryFn: () =>
      reportsService.getGrades({
        ...filters,
        page: gradePage,
        pageSize: REPORT_PAGE_SIZE,
      }),
    staleTime: 30 * 1000,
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
    queryKey: ["reports-attendance", filters, attendancePage],
    queryFn: () =>
      reportsService.getAttendance({
        ...filters,
        page: attendancePage,
        pageSize: REPORT_PAGE_SIZE,
      }),
    staleTime: 30 * 1000,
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
  const selectedSubject = subjects.find((subject) => subject.id === subjectId);
  const selectedPeriodLabel = selectedPeriod
    ? periodYears.size > 1
      ? `${selectedPeriod.name} • ${selectedPeriod.academicYear.name}`
      : selectedPeriod.name
    : "Todos os períodos";
  const teacherPeriodSummary = [
    selectedClass?.name || "Todas as turmas",
    selectedSubject?.name || "Todas as disciplinas",
    selectedPeriodLabel,
  ].join(" · ");
  const gradeRows = gradesReport?.byStudent ?? [];
  const assessmentSlotCount = (["va1", "va2", "va3", "va4"] as const).filter(
    (slot) => gradeRows.some((student) => student[slot] !== null),
  ).length;
  const studentsAtOrAboveMinimum =
    gradesReport?.summary.studentsAtOrAboveMinimum ?? 0;
  const teacherAttendanceRate = attendanceReport?.summary.attendanceRate;
  const roundedPercentage = (value: number | string | null | undefined) =>
    value === null || value === undefined || value === ""
      ? "—"
      : `${Math.round(Number(value)).toLocaleString("pt-BR")}%`;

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

  if (isTeacher) {
    const reportCards: Array<{
      id: TeacherReportDetail;
      title: string;
      helper: string;
      value: string;
      icon: typeof UserGroupIcon;
    }> = [
      {
        id: "students",
        title: "Alunos e situação",
        helper: "Matrículas, turma e situação escolar",
        value: loadingOverview || !overview
          ? "—"
          : `${overview.summary.students} alunos`,
        icon: UserGroupIcon,
      },
      {
        id: "grades",
        title: "Notas e avaliações",
        helper: "Médias, AVs e resultados do período",
        value: loadingGrades
          ? "—"
          : `${assessmentSlotCount} avaliações`,
        icon: ChartBarIcon,
      },
      {
        id: "attendance",
        title: "Frequência",
        helper: "Presenças, faltas e percentual da turma",
        value: loadingAttendance || !attendanceReport?.summary.totalRecords
          ? "—"
          : `${roundedPercentage(teacherAttendanceRate)} de presença`,
        icon: CheckCircleIcon,
      },
    ];

    return (
      <div className="mx-auto w-full max-w-[1540px] p-6">
        <div className="mb-[19px] flex items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-primary-600">
              Portal do professor
            </span>
            <h1 className="mt-1.5 text-[25px] font-semibold tracking-[-0.025em] text-gray-900 dark:text-white">
              Relatórios
            </h1>
            <p className="mt-1.5 max-w-[760px] text-[13px] leading-5 text-gray-600 dark:text-gray-400">
              Gere consultas práticas das turmas e períodos vinculados a você.
            </p>
          </div>

          <a
            href="https://docs.grafoseducacional.com.br/documentacao"
            target="_blank"
            rel="noreferrer"
            className="hidden h-9 items-center gap-2 rounded-[5px] border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-600 transition-colors hover:border-green-200 hover:bg-green-50 sm:inline-flex dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            <QuestionMarkCircleIcon className="h-4 w-4" />
            Ajuda
          </a>
        </div>

        <section className="mb-[13px] grid grid-cols-1 gap-3 rounded-[6px] border border-[#e3e5e9] bg-white p-[14px] dark:border-gray-700 dark:bg-gray-800 md:grid-cols-3">
          <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
            <Select
              label="Turma"
              value={classId}
              onChange={(event) => {
                handleClassChange(event.target.value);
                setTeacherReportDetail(null);
              }}
              disabled={loadingFilterOptions}
              className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]"
              options={[
                {
                  value: "",
                  label: loadingFilterOptions ? "Carregando..." : "Todas as turmas",
                },
                ...classes.map((item) => ({
                  value: item.id,
                  label: `${item.name}${item.shift ? ` • ${item.shift}` : ""}`,
                })),
              ]}
            />
          </div>
          <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
            <Select
              label="Disciplina"
              value={subjectId}
              onChange={(event) => {
                setSubjectId(event.target.value);
                setTeacherReportDetail(null);
              }}
              disabled={loadingClassSubjects || loadingFilterOptions || !classId && !subjects.length}
              className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]"
              options={[
                { value: "", label: "Todas as disciplinas" },
                ...subjects.map((item) => ({ value: item.id, label: item.name })),
              ]}
            />
          </div>
          <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
            <Select
              label="Período letivo"
              value={academicPeriodId}
              onChange={(event) => {
                setAcademicPeriodId(event.target.value);
                setTeacherReportDetail(null);
              }}
              disabled={loadingFilterOptions}
              className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]"
              options={[
                { value: "", label: "Todos os períodos" },
                ...academicPeriods.map((period) => ({
                  value: period.id,
                  label:
                    periodYears.size > 1
                      ? `${period.name} • ${period.academicYear.name}`
                      : period.name,
                })),
              ]}
            />
          </div>
        </section>

        <section className="mb-[13px] flex flex-col items-start justify-between gap-4 rounded-[6px] border border-[#e3e5e9] bg-white p-[15px] dark:border-gray-700 dark:bg-gray-800 sm:flex-row sm:items-center">
          <div>
            <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-primary-600">
              Relatórios da minha turma
            </span>
            <h2 className="mb-[3px] mt-[5px] text-base font-semibold text-[#26364a] dark:text-white">
              O que você precisa consultar?
            </h2>
            <p className="text-[10px] text-gray-500 dark:text-gray-400">
              Os dados abaixo consideram somente turmas e disciplinas vinculadas ao seu perfil.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={openPreview}
            disabled={isPreparingPreview}
            isLoading={isPreparingPreview}
            leftIcon={<ArrowDownTrayIcon className="h-4 w-4" />}
          >
            Pré-visualizar
          </Button>
        </section>

        <div className="mb-[15px] grid grid-cols-1 gap-3 md:grid-cols-3">
          {reportCards.map(({ id, title, helper, value, icon: Icon }) => {
            const isExpanded = teacherReportDetail === id;
            return (
              <button
                key={id}
                type="button"
                aria-expanded={isExpanded}
                onClick={() => {
                  setTeacherReportDetail(isExpanded ? null : id);
                  if (id === "grades") setTab("grades");
                  if (id === "attendance") setTab("attendance");
                }}
                className={`group relative grid min-h-[150px] gap-2 rounded-[6px] border bg-white p-[15px] text-left transition-colors hover:border-[#b7d6c1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:bg-gray-800 ${isExpanded ? "border-primary-400 dark:border-primary-500" : "border-[#e3e5e9] dark:border-gray-700"}`}
              >
                <span className="grid h-[30px] w-[30px] place-items-center rounded-[5px] bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
                  <Icon className="h-4 w-4" />
                </span>
                <strong className="text-xs font-semibold text-[#29384a] dark:text-white">
                  {title}
                </strong>
                <small className="text-[10px] text-gray-500 dark:text-gray-400">
                  {helper}
                </small>
                <b className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">
                  {value}
                </b>
                <ChevronRightIcon className="absolute right-[14px] top-[17px] h-4 w-4 text-gray-400 transition-transform group-hover:translate-x-0.5" />
              </button>
            );
          })}
        </div>

        <section className="overflow-hidden rounded-[6px] border border-[#e3e5e9] bg-white dark:border-gray-700 dark:bg-gray-800">
          <div className="border-b border-[#e3e5e9] px-[17px] py-[13px]">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
              Resumo do período
            </h2>
            <p className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">
              {teacherPeriodSummary}
            </p>
          </div>
          <div className="grid grid-cols-1 px-[18px] py-[14px] md:grid-cols-3">
            <div className="grid gap-[7px] border-b border-[#eef0f3] py-[9px] md:border-b-0 md:border-r md:px-[14px] md:py-1 md:pl-0 dark:border-gray-700">
              <span className="text-[10px] text-gray-500 dark:text-gray-400">
                Média da turma
              </span>
              <strong className="text-base font-semibold text-[#26364a] dark:text-white">
                {loadingGrades || !gradesReport || !gradesReport.summary.totalGrades
                  ? "—"
                  : formatScore(gradesReport.summary.averageScore)}
              </strong>
            </div>
            <div className="grid gap-[7px] border-b border-[#eef0f3] py-[9px] md:border-b-0 md:border-r md:px-[14px] md:py-1 dark:border-gray-700">
              <span className="text-[10px] text-gray-500 dark:text-gray-400">
                Alunos com média igual ou acima de 6
              </span>
              <strong className="text-base font-semibold text-[#26364a] dark:text-white">
                {loadingGrades || loadingOverview
                  ? "—"
                  : `${studentsAtOrAboveMinimum} de ${overview?.summary.students ?? 0}`}
              </strong>
            </div>
            <div className="grid gap-[7px] py-[9px] md:px-[14px] md:py-1 md:pr-0">
              <span className="text-[10px] text-gray-500 dark:text-gray-400">
                Frequência média
              </span>
              <strong className="text-base font-semibold text-[#26364a] dark:text-white">
                {loadingAttendance || !attendanceReport?.summary.totalRecords
                  ? "—"
                  : roundedPercentage(teacherAttendanceRate)}
              </strong>
            </div>
          </div>
        </section>

        {teacherReportDetail ? (
          <section className="mt-4 overflow-hidden rounded-[6px] border border-[#e3e5e9] bg-white dark:border-gray-700 dark:bg-gray-800">
            <div className="flex items-start justify-between gap-3 border-b border-[#e3e5e9] px-4 py-3 dark:border-gray-700">
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                  {reportCards.find((card) => card.id === teacherReportDetail)?.title}
                </h2>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {teacherPeriodSummary}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar detalhes"
                onClick={() => setTeacherReportDetail(null)}
                className="rounded-[5px] p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>

            {teacherReportDetail === "students" ? (
              loadingFilterOptions ? (
                <div className="p-8"><LoadingSpinner size="lg" text="Carregando alunos..." /></div>
              ) : students.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-sm">
                    <thead className="bg-[#f6f7f8] text-left text-[10px] uppercase tracking-wide text-gray-500 dark:bg-gray-700/50 dark:text-gray-300">
                      <tr>
                        <th className="px-4 py-3">Aluno</th>
                        <th className="px-4 py-3">Matrícula</th>
                        <th className="px-4 py-3">Turma(s)</th>
                        <th className="px-4 py-3">Situação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((student) => (
                        <tr key={student.id} className="border-t border-[#eef0f3] dark:border-gray-700">
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{student.name}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{student.registrationNumber || "—"}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                            {student.classIds
                              .map((id) => classes.find((item) => item.id === id)?.name)
                              .filter(Boolean)
                              .join(", ") || "—"}
                          </td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">Matrícula ativa</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-sm text-gray-500">Nenhum aluno encontrado para os filtros selecionados.</div>
              )
            ) : teacherReportDetail === "grades" ? (
              loadingGrades ? (
                <div className="p-8"><LoadingSpinner size="lg" text="Carregando notas..." /></div>
              ) : gradeRows.length ? (
                <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-sm">
                    <thead className="bg-[#f6f7f8] text-left text-[10px] uppercase tracking-wide text-gray-500 dark:bg-gray-700/50 dark:text-gray-300">
                      <tr>
                        <th className="px-4 py-3">Aluno</th>
                        {(["VA1", "VA2", "VA3", "VA4"] as const).map((slot) => <th key={slot} className="px-3 py-3 text-center">{slot}</th>)}
                        <th className="px-3 py-3 text-center">2ª chamada</th>
                        <th className="px-3 py-3 text-center">Recuperação</th>
                        <th className="px-3 py-3 text-center">Final</th>
                        <th className="px-3 py-3 text-center">Média</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gradeRows.map((student) => (
                        <tr key={student.studentId} className="border-t border-[#eef0f3] dark:border-gray-700">
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{student.studentName}</td>
                          <td className="px-3 py-3 text-center">{formatScore(student.va1)}</td>
                          <td className="px-3 py-3 text-center">{formatScore(student.va2)}</td>
                          <td className="px-3 py-3 text-center">{formatScore(student.va3)}</td>
                          <td className="px-3 py-3 text-center">{formatScore(student.va4)}</td>
                          <td className="px-3 py-3 text-center">{student.secondCall ? formatScore(student.secondCall.score) : "—"}</td>
                          <td className="px-3 py-3 text-center">{formatScore(student.recovery)}</td>
                          <td className="px-3 py-3 text-center">{formatScore(student.final)}</td>
                          <td className="px-3 py-3 text-center font-semibold">{formatScore(student.average)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ReportPaginationControls
                  pagination={gradesReport?.pagination}
                  onPageChange={setGradePage}
                />
                </>
              ) : (
                <div className="p-8 text-center text-sm text-gray-500">Nenhuma nota encontrada para os filtros selecionados.</div>
              )
            ) : loadingAttendance ? (
              <div className="p-8"><LoadingSpinner size="lg" text="Carregando frequência..." /></div>
            ) : attendanceReport?.byStudent.length ? (
              <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-sm">
                  <thead className="bg-[#f6f7f8] text-left text-[10px] uppercase tracking-wide text-gray-500 dark:bg-gray-700/50 dark:text-gray-300">
                    <tr>
                      <th className="px-4 py-3">Aluno</th>
                      <th className="px-3 py-3 text-center">Aulas</th>
                      <th className="px-3 py-3 text-center">Presenças</th>
                      <th className="px-3 py-3 text-center">Faltas</th>
                      <th className="px-3 py-3 text-center">Atrasos</th>
                      <th className="px-3 py-3 text-center">Justificadas</th>
                      <th className="px-3 py-3 text-center">Frequência</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceReport.byStudent.map((student) => (
                      <tr key={student.studentId} className="border-t border-[#eef0f3] dark:border-gray-700">
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{student.studentName}</td>
                        <td className="px-3 py-3 text-center">{student.total}</td>
                        <td className="px-3 py-3 text-center">{student.present}</td>
                        <td className="px-3 py-3 text-center">{student.absent}</td>
                        <td className="px-3 py-3 text-center">{student.late}</td>
                        <td className="px-3 py-3 text-center">{student.excused}</td>
                        <td className="px-3 py-3 text-center font-semibold">{roundedPercentage(student.attendanceRate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ReportPaginationControls
                pagination={attendanceReport.pagination}
                onPageChange={setAttendancePage}
              />
              </>
            ) : (
              <div className="p-8 text-center text-sm text-gray-500">Nenhum registro de frequência encontrado para os filtros selecionados.</div>
            )}
          </section>
        ) : null}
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
          {canFilterInstitutionUnit ? (
            <>
              {isGlobalScope ? (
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
              ) : null}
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
                disabled={(isGlobalScope && !institutionId) || loadingFilterOptions}
                options={[
                  {
                    value: "",
                    label: isGlobalScope
                      ? "Todas as escolas e anexos"
                      : "Toda a rede",
                  },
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
            disabled={!reportContextReady}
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
              disabled={loadingFilterOptions || !reportContextReady}
              options={[
                { value: "", label: "Selecione o ano letivo" },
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
              disabled={!reportContextReady}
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

      <ReportCatalogPanel
        filters={filters}
        requiresInstitution={isGlobalScope}
      />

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
              <>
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
              <ReportPaginationControls
                pagination={gradesReport.pagination}
                onPageChange={setGradePage}
              />
              </>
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
            <>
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
            <ReportPaginationControls
              pagination={attendanceReport.pagination}
              onPageChange={setAttendancePage}
            />
            </>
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
        <ReportPaginationControls
          pagination={overview?.classesPagination}
          onPageChange={setClassesPage}
          itemLabel="turmas"
        />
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
        <ReportPaginationControls
          pagination={overview?.teachersPagination}
          onPageChange={setTeachersPage}
          itemLabel="professores"
        />
      </section>
    </div>
  );
}
