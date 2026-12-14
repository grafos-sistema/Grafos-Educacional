"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownTrayIcon,
  DocumentTextIcon,
  PrinterIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import {
  reportsService,
  type ReportCatalogItem,
  type ReportFilters,
  type ReportOrientation,
} from "@/services/reports.service";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { formatReportColumn, formatReportValue } from "./report-display";

const PAGE_SIZE = 50;
const studentReportIds = new Set([
  "student-record",
  "enrollment-certificate",
  "declarations",
  "academic-history",
]);

function catalogGroups(reports: ReportCatalogItem[]) {
  return reports.reduce<Record<string, ReportCatalogItem[]>>((groups, report) => {
    (groups[report.category] ??= []).push(report);
    return groups;
  }, {});
}

export function ReportCatalogPanel({
  filters,
  requiresInstitution = false,
}: {
  filters: ReportFilters;
  requiresInstitution?: boolean;
}) {
  const [selectedReportIds, setSelectedReportIds] = useState<string[]>([]);
  const [activeReportId, setActiveReportId] = useState("");
  const [page, setPage] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [declarationType, setDeclarationType] = useState("enrollment");
  const [orientation, setOrientation] = useState<ReportOrientation>("landscape");
  const [isPreparingPreview, setIsPreparingPreview] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewFilename, setPreviewFilename] = useState("relatorios-selecionados.pdf");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const catalogQuery = useQuery({
    queryKey: ["reports-catalog"],
    queryFn: () => reportsService.listCatalog(),
    staleTime: 60 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });
  const catalog = catalogQuery.data ?? [];
  const selectedReports = useMemo(
    () =>
      selectedReportIds
        .map((id) => catalog.find((report) => report.id === id))
        .filter((report): report is ReportCatalogItem => Boolean(report)),
    [catalog, selectedReportIds],
  );
  const activeReport = selectedReports.find(
    (report) => report.id === activeReportId,
  );
  const groups = useMemo(() => catalogGroups(catalog), [catalog]);
  const allSelected = catalog.length > 0 && selectedReportIds.length === catalog.length;
  const invalidDateRange = Boolean(startDate && endDate && startDate > endDate);
  const frequencyPeriodReady = Boolean(
    filters.academicYearId ||
      filters.academicPeriodId ||
      filters.month ||
      startDate ||
      endDate,
  );

  const isReportReady = (reportId: string) =>
    (!requiresInstitution || Boolean(filters.institutionId)) &&
    (!studentReportIds.has(reportId) || Boolean(filters.studentId)) &&
    (reportId !== "educacenso" || Boolean(filters.academicYearId)) &&
    (reportId !== "sistema-presenca" || frequencyPeriodReady) &&
    !invalidDateRange;

  const activeReady = Boolean(activeReport && isReportReady(activeReport.id));
  const allReportsReady =
    selectedReports.length > 0 && selectedReports.every((report) => isReportReady(report.id));

  const queryFilters = useMemo(
    () => ({
      ...filters,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      declarationType: selectedReportIds.includes("declarations")
        ? declarationType
        : undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [declarationType, endDate, filters, page, selectedReportIds, startDate],
  );

  useEffect(() => {
    setPage(1);
  }, [activeReportId, filters, startDate, endDate, declarationType]);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const reportQuery = useQuery({
    queryKey: ["reports-catalog-data", activeReportId, queryFilters],
    queryFn: () => reportsService.getCatalogReport(activeReportId, queryFilters),
    staleTime: 30 * 1000,
    enabled: Boolean(activeReport && activeReady),
  });
  const result = reportQuery.data;
  const columns = result?.rows.length ? Object.keys(result.rows[0]) : [];

  const toggleReport = (reportId: string) => {
    const next = selectedReportIds.includes(reportId)
      ? selectedReportIds.filter((id) => id !== reportId)
      : [...selectedReportIds, reportId];
    setSelectedReportIds(next);
    if (!selectedReportIds.length && next.length) {
      setActiveReportId(next[0]);
    } else if (!next.includes(activeReportId)) {
      setActiveReportId(next[0] ?? "");
    }
  };

  const toggleAllReports = () => {
    if (allSelected) {
      setSelectedReportIds([]);
      setActiveReportId("");
      return;
    }
    const ids = catalog.map((report) => report.id);
    setSelectedReportIds(ids);
    setActiveReportId(ids[0] ?? "");
  };

  const generatePreview = async (nextOrientation = orientation) => {
    if (!allReportsReady || !selectedReportIds.length) return;
    setIsPreparingPreview(true);
    setPreviewError("");
    try {
      const generated = await reportsService.previewCatalogPdf(
        selectedReportIds,
        {
          ...filters,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          declarationType: selectedReportIds.includes("declarations")
            ? declarationType
            : undefined,
        },
        nextOrientation,
      );
      const nextUrl = URL.createObjectURL(generated.blob);
      setPreviewUrl(nextUrl);
      setPreviewFilename(generated.filename);
      setOrientation(nextOrientation);
      setIsPreviewOpen(true);
    } catch (error) {
      setPreviewError(
        error instanceof Error
          ? error.message
          : "Não foi possível gerar a pré-visualização do documento.",
      );
    } finally {
      setIsPreparingPreview(false);
    }
  };

  const downloadPdf = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = previewFilename;
    link.click();
  };

  const printPdf = () => {
    const frame = document.getElementById(
      "catalog-report-pdf-preview",
    ) as HTMLIFrameElement | null;
    frame?.contentWindow?.focus();
    frame?.contentWindow?.print();
  };

  const readyMessage = selectedReports.some((report) => studentReportIds.has(report.id)) && !filters.studentId
    ? "Selecione um aluno nos filtros gerais para incluir os documentos individuais escolhidos."
    : selectedReports.some((report) => report.id === "educacenso") && !filters.academicYearId
      ? "Selecione um ano letivo para incluir a conferência do Educacenso."
      : selectedReports.some((report) => report.id === "sistema-presenca") && !frequencyPeriodReady
        ? "Selecione um ano, período ou intervalo de datas para incluir o sistema de frequência."
        : requiresInstitution && !filters.institutionId
          ? "Selecione um município nos filtros gerais para emitir os relatórios."
          : invalidDateRange
            ? "A data inicial não pode ser posterior à data final."
            : "";

  return (
    <section className="overflow-hidden rounded-lg border border-[#e3e5e9] bg-white dark:border-gray-700 dark:bg-gray-800">
      <div className="flex flex-col gap-4 border-b border-[#e3e5e9] p-5 dark:border-gray-700 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#258a4a]">
            Catálogo de relatórios
          </p>
          <h2 className="mt-1 text-lg font-semibold text-gray-900 dark:text-white">
            Selecione os documentos
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Marque um ou mais relatórios. Cada documento ficará em uma aba e poderá ser reunido na prévia em PDF.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void generatePreview()}
          disabled={!allReportsReady || isPreparingPreview}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-[5px] bg-[#258a4a] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1f743e] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <DocumentTextIcon className="h-4 w-4" />
          {isPreparingPreview ? "Preparando documento…" : "Pré-visualizar documento"}
        </button>
      </div>

      <div className="grid gap-3 border-b border-[#e3e5e9] p-5 dark:border-gray-700 md:grid-cols-2 xl:grid-cols-4">
        <Input
          label="Data inicial (opcional)"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
        <Input
          label="Data final (opcional)"
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
        />
        {selectedReportIds.includes("declarations") ? (
          <Select
            label="Tipo de declaração"
            value={declarationType}
            onChange={(event) => setDeclarationType(event.target.value)}
            options={[
              { value: "enrollment", label: "Matrícula" },
              { value: "attendance", label: "Frequência" },
              { value: "transfer", label: "Transferência" },
            ]}
          />
        ) : null}
        <div className="flex items-end justify-end">
          <button
            type="button"
            onClick={toggleAllReports}
            disabled={catalog.length === 0}
            className="h-10 rounded-[5px] border border-gray-200 px-3 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            {allSelected ? "Limpar seleção" : "Selecionar todos"}
          </button>
        </div>
      </div>

      {catalogQuery.isLoading ? (
        <div className="p-8 text-center text-sm text-gray-500">Carregando relatórios disponíveis…</div>
      ) : catalogQuery.isError ? (
        <div className="p-5 text-sm text-red-700">
          {catalogQuery.error instanceof Error
            ? catalogQuery.error.message
            : "Não foi possível carregar a lista de relatórios."}
        </div>
      ) : (
        <div className="space-y-4 p-5">
          {Object.entries(groups).map(([category, reports]) => (
            <div key={category}>
              <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                {category}
              </h3>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {reports.map((report) => {
                  const checked = selectedReportIds.includes(report.id);
                  return (
                    <label
                      key={report.id}
                      className={`flex min-h-[54px] cursor-pointer items-start gap-2 rounded-[5px] border px-3 py-2 transition-colors ${checked ? "border-[#258a4a] bg-[#f1faf4] dark:bg-green-950/20" : "border-[#e3e5e9] hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-500"}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReport(report.id)}
                        className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#258a4a] focus:ring-[#258a4a]"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-medium leading-4 text-gray-800 dark:text-gray-100">
                          <span className="mr-1 text-gray-400">{report.number}.</span>{report.title}
                        </span>
                        <span className="mt-1 block line-clamp-2 text-[10px] leading-4 text-gray-500 dark:text-gray-400">
                          {report.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedReports.length ? (
        <div className="border-t border-[#e3e5e9] dark:border-gray-700">
          <div className="flex items-center justify-between gap-3 px-5 pt-4">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {selectedReports.length} {selectedReports.length === 1 ? "relatório selecionado" : "relatórios selecionados"}
            </p>
            {previewError ? <p className="text-xs text-red-700 dark:text-red-300">{previewError}</p> : null}
          </div>
          <div role="tablist" aria-label="Relatórios selecionados" className="mt-2 flex gap-1 overflow-x-auto border-b border-[#e3e5e9] px-5 dark:border-gray-700">
            {selectedReports.map((report) => (
              <button
                key={report.id}
                type="button"
                role="tab"
                aria-selected={activeReportId === report.id}
                onClick={() => {
                  setActiveReportId(report.id);
                  setPage(1);
                }}
                className={`shrink-0 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors ${activeReportId === report.id ? "border-[#258a4a] text-[#258a4a]" : "border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"}`}
              >
                {report.number}. {report.title}
              </button>
            ))}
          </div>

          {activeReport ? (
            <div role="tabpanel" className="px-5 py-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <span className="rounded bg-[#eef8f1] px-2 py-1 text-[10px] font-semibold text-[#258a4a]">{activeReport.category}</span>
                  <h3 className="mt-2 font-semibold text-gray-900 dark:text-white">{activeReport.number}. {activeReport.title}</h3>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{activeReport.description}</p>
                </div>
                {result?.pagination ? (
                  <span className="shrink-0 text-xs text-gray-500">
                    {result.pagination.totalItems.toLocaleString("pt-BR")} registros
                  </span>
                ) : null}
              </div>

              {!allReportsReady && readyMessage ? (
                <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{readyMessage}</p>
              ) : null}

              {Object.keys(result?.summary ?? {}).length ? (
                <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {Object.entries(result!.summary).map(([key, value]) => (
                    <div key={key} className="rounded-md border border-[#e3e5e9] bg-[#fafbfc] px-3 py-2 dark:border-gray-700 dark:bg-gray-900/40">
                      <p className="text-[10px] uppercase tracking-wide text-gray-500">{formatReportColumn(key)}</p>
                      <p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">{formatReportValue(value)}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              {(result?.observations ?? activeReport.observations).length ? (
                <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                  <p className="font-semibold">Observações deste relatório</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    {(result?.observations ?? activeReport.observations).map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
                  </ul>
                </div>
              ) : null}

              {reportQuery.isLoading && activeReady ? (
                <div className="p-10 text-center text-sm text-gray-500">Carregando dados do relatório…</div>
              ) : reportQuery.isError ? (
                <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {reportQuery.error instanceof Error ? reportQuery.error.message : "Não foi possível carregar o relatório."}
                </div>
              ) : activeReady && result?.rows.length ? (
                <div className="mt-4 overflow-x-auto rounded-md border border-[#e3e5e9] dark:border-gray-700">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead className="bg-[#f6f7f8] text-[10px] uppercase tracking-wide text-gray-500 dark:bg-gray-700/50 dark:text-gray-300">
                      <tr>{columns.map((column) => <th key={column} className="whitespace-nowrap px-3 py-2">{formatReportColumn(column)}</th>)}</tr>
                    </thead>
                    <tbody>
                      {result.rows.map((row, index) => (
                        <tr key={`${activeReportId}-${index}`} className="border-t border-[#e9ebef] align-top text-gray-700 dark:border-gray-700 dark:text-gray-200">
                          {columns.map((column) => <td key={column} className="max-w-[420px] px-3 py-2">{formatReportValue(row[column])}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {result.pagination.totalPages > 1 ? (
                    <div className="flex items-center justify-between border-t border-[#e3e5e9] px-3 py-2 text-xs text-gray-500 dark:border-gray-700">
                      <span>Página {result.pagination.page} de {result.pagination.totalPages}</span>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1} className="rounded-[5px] border px-3 py-1 disabled:opacity-40">Anterior</button>
                        <button type="button" onClick={() => setPage((current) => Math.min(result.pagination.totalPages, current + 1))} disabled={page >= result.pagination.totalPages} className="rounded-[5px] border px-3 py-1 disabled:opacity-40">Próxima</button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : activeReady && result ? (
                <div className="mt-4 rounded-md border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-gray-600">
                  {studentReportIds.has(activeReportId)
                    ? "Não há dados cadastrados para o aluno e o escopo selecionados. Confira os filtros gerais."
                    : "Nenhum registro encontrado com os filtros selecionados."}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="border-t border-[#e3e5e9] p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
          Marque pelo menos um relatório para abrir sua prévia nesta área.
        </div>
      )}

      {isPreviewOpen ? (
        <div className="fixed inset-0 z-[100] flex flex-col bg-[#e9edf1] dark:bg-gray-950">
          <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-2 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={() => setIsPreviewOpen(false)} className="inline-flex h-9 items-center gap-2 rounded-[5px] border border-gray-200 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800">
                <XMarkIcon className="h-4 w-4" /> Fechar
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">Pré-visualização do documento</p>
                <p className="truncate text-[10px] text-gray-500">{selectedReports.map((report) => report.title).join(" · ")}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-9 items-center rounded-[5px] border border-gray-200 bg-gray-50 p-0.5 dark:border-gray-700 dark:bg-gray-800" aria-label="Orientação do PDF">
                {(["portrait", "landscape"] as const).map((value) => (
                  <button key={value} type="button" onClick={() => void generatePreview(value)} disabled={isPreparingPreview || value === orientation} className={`h-8 rounded-[4px] px-3 text-xs font-medium disabled:cursor-default ${orientation === value ? "bg-white text-[#258a4a] shadow-sm dark:bg-gray-700" : "text-gray-500 hover:text-gray-800 dark:text-gray-300"}`}>
                    {value === "portrait" ? "Retrato" : "Paisagem"}
                  </button>
                ))}
              </div>
              <button type="button" onClick={printPdf} disabled={!previewUrl || isPreparingPreview} className="inline-flex h-9 items-center gap-2 rounded-[5px] border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
                <PrinterIcon className="h-4 w-4" /> Imprimir PDF
              </button>
              <button type="button" onClick={downloadPdf} disabled={!previewUrl || isPreparingPreview} className="inline-flex h-9 items-center gap-2 rounded-[5px] bg-[#258a4a] px-3 text-xs font-semibold text-white hover:bg-[#1f743e] disabled:opacity-50">
                <ArrowDownTrayIcon className="h-4 w-4" /> Baixar PDF
              </button>
            </div>
          </header>
          <main className="relative flex min-h-0 flex-1 justify-center p-3 sm:p-5">
            {previewUrl ? <iframe id="catalog-report-pdf-preview" title="Documento PDF dos relatórios selecionados" src={previewUrl} className="h-full w-full max-w-[1500px] border-0 bg-white shadow-sm" /> : null}
            {isPreparingPreview ? (
              <div className="absolute inset-0 grid place-items-center bg-white/75 text-sm font-medium text-gray-700 backdrop-blur-[1px] dark:bg-gray-950/75 dark:text-gray-200">
                Preparando PDF institucional…
              </div>
            ) : null}
          </main>
        </div>
      ) : null}
    </section>
  );
}
