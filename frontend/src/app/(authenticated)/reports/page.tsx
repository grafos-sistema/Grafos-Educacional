"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  AcademicCapIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  UserGroupIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Modal } from "@/components/ui/Modal";
import { useAuthStore } from "@/stores/authStore";
import { UserRole } from "@/types/user.types";
import { classesService } from "@/services/classes.service";
import { academicPeriodsService } from "@/services/academic-periods.service";
import {
  reportsService,
  type ReportOrientation,
} from "@/services/reports.service";
import { useTeacherClassSubjects } from "@/hooks/useTeacherClassSubjects";

type ReportTab = "grades" | "attendance";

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

export default function ReportsPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const role = user?.activeProfile || user?.role;
  const isTeacher = role === UserRole.TEACHER;

  const [tab, setTab] = useState<ReportTab>("grades");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [academicPeriodId, setAcademicPeriodId] = useState("");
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

  const { data: teacherSubjects = [], isLoading: loadingTeacherSubjects } =
    useTeacherClassSubjects();

  const { data: classesData, isLoading: loadingClasses } = useQuery({
    queryKey: ["reports-classes", user?.institutionId, isTeacher],
    queryFn: () =>
      classesService.findAll({ page: 1, limit: 100, isActive: true }),
    enabled: Boolean(user && !isTeacher),
  });

  const classes = useMemo(() => {
    if (isTeacher) {
      return Array.from(
        new Map(
          teacherSubjects
            .filter((item) => item.class?.id)
            .map((item) => [item.class!.id, item.class!]),
        ).values(),
      );
    }
    return classesData?.data ?? [];
  }, [classesData?.data, isTeacher, teacherSubjects]);

  const { data: adminSubjects = [], isLoading: loadingAdminSubjects } =
    useQuery({
      queryKey: ["reports-class-subjects", classId],
      queryFn: () => reportsService.getClassSubjects(classId),
      enabled: Boolean(classId && !isTeacher),
    });

  const subjects = useMemo(() => {
    if (isTeacher) {
      return teacherSubjects.filter(
        (item) => !classId || item.classId === classId,
      );
    }
    return adminSubjects;
  }, [adminSubjects, classId, isTeacher, teacherSubjects]);

  const { data: periodsData, isLoading: loadingPeriods } = useQuery({
    queryKey: ["reports-academic-periods", user?.institutionId],
    queryFn: () =>
      academicPeriodsService.findAllFromApi({
        page: 1,
        limit: 100,
        isActive: true,
      }),
    enabled: Boolean(user),
  });

  const filters = {
    classId: classId || undefined,
    subjectId: subjectId || undefined,
    academicPeriodId: academicPeriodId || undefined,
  };

  const {
    data: overview,
    isLoading: loadingOverview,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ["reports-overview", academicPeriodId],
    queryFn: () => reportsService.getOverview(academicPeriodId || undefined),
    enabled: Boolean(user && allowedRoles.includes(role as UserRole)),
  });

  const {
    data: gradesReport,
    isLoading: loadingGrades,
    refetch: refetchGrades,
  } = useQuery({
    queryKey: ["reports-grades", filters],
    queryFn: () => reportsService.getGrades(filters),
    enabled: Boolean(
      user && tab === "grades" && allowedRoles.includes(role as UserRole),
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
      user && tab === "attendance" && allowedRoles.includes(role as UserRole),
    ),
  });

  const handleClassChange = (value: string) => {
    setClassId(value);
    setSubjectId("");
  };

  const refresh = () => {
    refetchOverview();
    if (tab === "grades") refetchGrades();
    else refetchAttendance();
  };

  const replacePreviewUrl = (nextUrl: string | null) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  };

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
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
            Consulte notas, frequência e a ocupação das turmas em um só lugar.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={refresh}
            leftIcon={<ArrowPathIcon className="h-4 w-4" />}
          >
            Atualizar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={openPreview}
            isLoading={isPreparingPreview}
            leftIcon={<ArrowDownTrayIcon className="h-4 w-4" />}
          >
            Baixar relatório
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
            label: "Frequência",
            value: `${formatPercentage(overview?.summary.attendanceRate)}%`,
            icon: CalendarDaysIcon,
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
            <p className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
              {loadingOverview ? "—" : (value ?? 0)}
            </p>
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-[#e3e5e9] bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Select
            label="Turma"
            value={classId}
            onChange={(event) => handleClassChange(event.target.value)}
            disabled={loadingClasses || loadingTeacherSubjects}
            options={[
              {
                value: "",
                label:
                  loadingClasses || loadingTeacherSubjects
                    ? "Carregando..."
                    : "Todas as turmas",
              },
              ...classes.map((item) => ({
                value: item.id,
                label: `${item.name}${item.shift ? ` • ${item.shift}` : ""}`,
              })),
            ]}
          />
          <Select
            label="Disciplina"
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
            disabled={!classId || loadingAdminSubjects}
            options={[
              {
                value: "",
                label: !classId
                  ? "Selecione a turma primeiro"
                  : "Todas as disciplinas",
              },
              ...subjects.map((item) => ({
                value: item.subjectId,
                label: item.subject?.name || "Disciplina",
              })),
            ]}
          />
          <Select
            label="Período acadêmico"
            value={academicPeriodId}
            onChange={(event) => setAcademicPeriodId(event.target.value)}
            disabled={loadingPeriods}
            options={[
              {
                value: "",
                label: loadingPeriods ? "Carregando..." : "Todos os períodos",
              },
              ...(periodsData?.data ?? []).map((period) => ({
                value: period.id,
                label: period.name,
              })),
            ]}
          />
        </div>
      </section>

      <div className="flex gap-1 border-b border-[#e3e5e9]">
        <button
          type="button"
          onClick={() => setTab("grades")}
          className={`border-b-2 px-4 py-3 text-sm font-medium ${tab === "grades" ? "border-primary-600 text-primary-700" : "border-transparent text-gray-500"}`}
        >
          Notas
        </button>
        <button
          type="button"
          onClick={() => setTab("attendance")}
          className={`border-b-2 px-4 py-3 text-sm font-medium ${tab === "attendance" ? "border-primary-600 text-primary-700" : "border-transparent text-gray-500"}`}
        >
          Frequência
        </button>
      </div>

      {tab === "grades" ? (
        <div className="overflow-hidden rounded-lg border border-[#e0e0e0] bg-white dark:border-gray-700 dark:bg-gray-800">
          <div className="flex items-center justify-between border-b border-[#e0e0e0] px-5 py-4 dark:border-gray-700">
            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white">
                Desempenho dos alunos
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                As colunas especiais registram 2ª chamada, recuperação e nota
                final.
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
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#e0e0e0] bg-white dark:border-gray-700 dark:bg-gray-800">
          <div className="flex items-center gap-3 border-b border-[#e0e0e0] px-5 py-4 dark:border-gray-700">
            <CalendarDaysIcon className="h-5 w-5 text-primary-600" />
            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white">
                Frequência por aluno
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Presença, ausências, atrasos e justificativas no período.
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
        </div>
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

      <Modal
        isOpen={isPreviewOpen}
        onClose={closePreview}
        title="Pré-visualização do relatório"
        description="Confira o relatório antes de baixar ou imprimir. A orientação escolhida será aplicada ao PDF."
        size="full"
        contentClassName="flex flex-col gap-4 bg-slate-100 px-4 py-4 dark:bg-slate-900"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={closePreview}>
              Fechar
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={printPreview}
              disabled={!previewUrl || isPreparingPreview}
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
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e3e5e9] bg-white px-4 py-3 dark:border-gray-700 dark:bg-gray-800">
          <div>
            <p className="text-sm font-semibold text-gray-900 dark:text-white">
              Folha A4
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Escolha como o conteúdo será distribuído na página.
            </p>
          </div>
          <div
            className="flex rounded-lg border border-[#e3e5e9] bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-900"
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
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${previewOrientation === value ? "bg-white text-primary-700 shadow-sm dark:bg-gray-800 dark:text-primary-300" : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex min-h-[55vh] items-center justify-center rounded-lg border border-[#d8dde3] bg-gray-200 p-3 dark:border-gray-700 dark:bg-gray-950">
          {isPreparingPreview ? (
            <LoadingSpinner size="lg" text="Preparando pré-visualização..." />
          ) : previewUrl ? (
            <iframe
              title="Pré-visualização do relatório PDF"
              src={previewUrl}
              className="h-[68vh] w-full rounded-md border border-gray-300 bg-white shadow-sm dark:border-gray-700"
            />
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Não foi possível carregar a pré-visualização.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
