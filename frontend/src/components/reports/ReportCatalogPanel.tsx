"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownTrayIcon, PrinterIcon } from "@heroicons/react/24/outline";
import { reportsService, type ReportFilters } from "@/services/reports.service";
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

function csvCell(value: unknown) {
  let text = formatReportValue(value).replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function ReportCatalogPanel({
  filters,
  requiresInstitution = false,
}: {
  filters: ReportFilters;
  requiresInstitution?: boolean;
}) {
  const [reportId, setReportId] = useState("");
  const [page, setPage] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [declarationType, setDeclarationType] = useState("enrollment");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const catalogQuery = useQuery({
    queryKey: ["reports-catalog"],
    queryFn: () => reportsService.listCatalog(),
    staleTime: 60 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });
  const catalog = catalogQuery.data ?? [];

  useEffect(() => {
    setPage(1);
  }, [reportId, filters, startDate, endDate, declarationType]);

  const selectedReport = catalog.find((item) => item.id === reportId);
  const queryFilters = useMemo(
    () => ({
      ...filters,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      declarationType:
        reportId === "declarations" ? declarationType : undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [declarationType, endDate, filters, page, reportId, startDate],
  );
  const needsStudent = studentReportIds.has(reportId);
  const needsYear = reportId === "educacenso";
  const needsFrequencyPeriod = reportId === "sistema-presenca";
  const invalidDateRange = Boolean(startDate && endDate && startDate > endDate);
  const frequencyPeriodReady = Boolean(
    filters.academicYearId ||
    filters.academicPeriodId ||
    filters.month ||
    startDate ||
    endDate,
  );
  const ready = Boolean(
    selectedReport &&
    (!requiresInstitution || filters.institutionId) &&
    (!needsStudent || filters.studentId) &&
    (!needsYear || filters.academicYearId) &&
    (!needsFrequencyPeriod || frequencyPeriodReady) &&
    !invalidDateRange,
  );

  const reportQuery = useQuery({
    queryKey: ["reports-catalog-data", reportId, queryFilters],
    queryFn: () => reportsService.getCatalogReport(reportId, queryFilters),
    staleTime: 30 * 1000,
    enabled: ready,
  });
  const result = reportQuery.data;
  const columns = result?.rows.length ? Object.keys(result.rows[0]) : [];

  const exportCsv = async () => {
    if (!reportId) return;
    setExporting(true);
    setExportError("");
    try {
      const exported = await reportsService.exportCatalogReport(reportId, {
        ...queryFilters,
        page: undefined,
      });
      const headers = exported.rows.length ? Object.keys(exported.rows[0]) : [];
      const content = [
        headers.map(csvCell).join(";"),
        ...exported.rows.map((row) =>
          headers.map((header) => csvCell(row[header])).join(";"),
        ),
      ].join("\r\n");
      const blob = new Blob(["\uFEFF", content], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const prefix = ["educacenso", "sistema-presenca"].includes(reportId)
        ? "PRELIMINAR-"
        : "";
      link.download = `${prefix}relatorio-${reportId}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      if (exported.pagination.truncated) {
        setExportError(
          "O arquivo foi limitado aos primeiros 10.000 registros. Ajuste os filtros para exportar o restante.",
        );
      }
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : "Não foi possível exportar o relatório.",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-lg border border-[#e3e5e9] bg-white dark:border-gray-700 dark:bg-gray-800">
      <div className="flex flex-col gap-4 border-b border-[#e3e5e9] p-5 dark:border-gray-700 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#258a4a]">
            Catálogo de relatórios
          </p>
          <h2 className="mt-1 text-lg font-semibold text-gray-900 dark:text-white">
            Relatórios da rede escolar
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Consulte, imprima ou exporte os relatórios disponíveis para seu
            perfil.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!result?.rows.length}
            className="inline-flex h-9 items-center gap-2 rounded-[5px] border border-gray-200 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200"
          >
            <PrinterIcon className="h-4 w-4" /> Imprimir
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!ready || exporting}
            className="inline-flex h-9 items-center gap-2 rounded-[5px] bg-[#258a4a] px-3 text-sm font-medium text-white hover:bg-[#1f743e] disabled:opacity-50"
          >
            <ArrowDownTrayIcon className="h-4 w-4" />
            {exporting ? "Preparando…" : "Exportar tudo (CSV)"}
          </button>
        </div>
      </div>

      <div
        id="report-catalog-controls"
        className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-4"
      >
        <Select
          label="Tipo de relatório"
          value={reportId}
          onChange={(event) => setReportId(event.target.value)}
          options={[
            {
              value: "",
              label: catalogQuery.isLoading
                ? "Carregando relatórios…"
                : "Selecione um relatório",
            },
            ...catalog.map((item) => ({
              value: item.id,
              label: `${item.number}. ${item.title}`,
            })),
          ]}
          disabled={catalogQuery.isLoading || catalog.length === 0}
        />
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
        {reportId === "declarations" ? (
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
      </div>

      {requiresInstitution && !filters.institutionId ? (
        <p className="mx-5 mb-4 rounded-md border border-primary-200 bg-primary-50 px-3 py-2 text-sm text-primary-800 dark:border-primary-900 dark:bg-primary-950/30 dark:text-primary-200">
          Selecione um município nos filtros acima para consultar os relatórios.
        </p>
      ) : null}
      {invalidDateRange ? (
        <p className="mx-5 mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          A data inicial não pode ser posterior à data final.
        </p>
      ) : null}
      {catalogQuery.isError ? (
        <p className="mx-5 mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          {catalogQuery.error instanceof Error
            ? catalogQuery.error.message
            : "Não foi possível carregar a lista de relatórios."}
        </p>
      ) : null}

      {!selectedReport && catalog.length > 0 ? (
        <p className="mx-5 mb-4 rounded-md border border-[#e3e5e9] bg-[#fafbfc] px-3 py-2 text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-900/40 dark:text-gray-300">
          Selecione um relatório para consultar os dados. A busca começa depois
          da escolha.
        </p>
      ) : null}

      {selectedReport ? (
        <div className="border-t border-[#e3e5e9] px-5 py-4 dark:border-gray-700">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#eef8f1] px-2 py-1 text-[10px] font-semibold text-[#258a4a]">
                  {selectedReport.category}
                </span>
                <h3 className="font-semibold text-gray-900 dark:text-white">
                  {selectedReport.number}. {selectedReport.title}
                </h3>
                {["educacenso", "sistema-presenca"].includes(reportId) ? (
                  <span className="rounded bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">
                    Prévia preliminar
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {selectedReport.description}
              </p>
            </div>
            {result?.pagination ? (
              <span className="shrink-0 text-xs text-gray-500">
                {result.pagination.totalItems.toLocaleString("pt-BR")} registros
              </span>
            ) : null}
          </div>

          {needsStudent && !filters.studentId ? (
            <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {reportId === "declarations"
                ? "Este aviso explica a situação da emissão. Para gerar o texto da declaração, selecione um aluno no filtro geral “Aluno” acima."
                : "Selecione um aluno no filtro geral “Aluno” acima para consultar este documento."}
            </p>
          ) : needsYear && !filters.academicYearId ? (
            <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Selecione o ano letivo para preparar a base de conferência.
            </p>
          ) : needsFrequencyPeriod && !frequencyPeriodReady ? (
            <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Selecione um ano, período ou mês antes de consolidar a frequência.
            </p>
          ) : null}

          {Object.keys(result?.summary ?? {}).length ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {Object.entries(result!.summary).map(([key, value]) => (
                <div
                  key={key}
                  className="rounded-md border border-[#e3e5e9] bg-[#fafbfc] px-3 py-2 dark:border-gray-700 dark:bg-gray-900/40"
                >
                  <p className="text-[10px] uppercase tracking-wide text-gray-500">
                    {key.replace(/([A-Z])/g, " $1")}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
                    {formatReportValue(value)}
                  </p>
                </div>
              ))}
            </div>
          ) : null}

          {(result?.observations ?? selectedReport.observations).length ? (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              <p className="font-semibold">Observações para esta emissão</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {(result?.observations ?? selectedReport.observations).map(
                  (item, index) => (
                    <li key={`${index}-${item}`}>{item}</li>
                  ),
                )}
              </ul>
            </div>
          ) : null}

          {reportQuery.isLoading ? (
            <div className="p-10 text-center text-sm text-gray-500">
              Carregando dados do relatório…
            </div>
          ) : reportQuery.isError ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {reportQuery.error instanceof Error
                ? reportQuery.error.message
                : "Não foi possível carregar o relatório."}
            </div>
          ) : ready && result?.rows.length ? (
            <div className="mt-4 overflow-x-auto rounded-md border border-[#e3e5e9] dark:border-gray-700">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="bg-[#f6f7f8] text-[10px] uppercase tracking-wide text-gray-500 dark:bg-gray-700/50 dark:text-gray-300">
                  <tr>
                    {columns.map((column) => (
                      <th key={column} className="whitespace-nowrap px-3 py-2">
                        {formatReportColumn(column)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, index) => (
                    <tr
                      key={`${reportId}-${index}`}
                      className="border-t border-[#e9ebef] align-top text-gray-700 dark:border-gray-700 dark:text-gray-200"
                    >
                      {columns.map((column) => (
                        <td key={column} className="max-w-[420px] px-3 py-2">
                          {formatReportValue(row[column])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {result.pagination.totalPages > 1 ? (
                <div className="flex items-center justify-between border-t border-[#e3e5e9] px-3 py-2 text-xs text-gray-500 dark:border-gray-700">
                  <span>
                    Página {result.pagination.page} de{" "}
                    {result.pagination.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPage((current) => Math.max(1, current - 1))
                      }
                      disabled={page <= 1}
                      className="rounded-[5px] border px-3 py-1 disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPage((current) =>
                          Math.min(result.pagination.totalPages, current + 1),
                        )
                      }
                      disabled={page >= result.pagination.totalPages}
                      className="rounded-[5px] border px-3 py-1 disabled:opacity-40"
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : ready && result ? (
            <div className="mt-4 rounded-md border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-gray-600">
              {studentReportIds.has(reportId)
                ? "Não há dados cadastrados para o aluno e o escopo selecionados. Confira o filtro “Aluno” e a unidade."
                : "Nenhum registro encontrado com os filtros selecionados."}
            </div>
          ) : null}

          {exportError ? (
            <p className="mt-3 text-xs text-amber-800">{exportError}</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
