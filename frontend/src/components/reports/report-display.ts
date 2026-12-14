export function formatReportValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (value instanceof Date) {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }).format(value);
  }
  if (typeof value === "string") {
    const dateMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);
    if (dateMatch) return `${dateMatch[3]}/${dateMatch[2]}/${dateMatch[1]}`;
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

const columnLabels: Record<string, string> = {
  anoLetivo: "Ano letivo",
  chamadasRegistradas: "Chamadas registradas",
  codigoInepEscola: "Código INEP da escola",
  codigoMatricula: "Código da matrícula",
  dataMatricula: "Data da matrícula",
  dataNascimento: "Data de nascimento",
  frequenciaPercentual: "Frequência (%)",
  ultimaChamadaRegistrada: "Última chamada registrada",
  últimaChamadaRegistrada: "Última chamada registrada",
  statusLeiaute: "Situação do leiaute",
  situacaoDoVinculo: "Situação do vínculo",
  resultadoFinal: "Resultado final",
  notaFinal: "Nota final",
  nomeSocial: "Nome social",
  necessidadesEspeciais: "Necessidades especiais",
  transporteEscolar: "Transporte escolar",
  outraMatricula: "Outra matrícula",
  aulasRegistradas: "Aulas registradas",
  presencas: "Presenças",
  ausencias: "Ausências",
  justificadas: "Justificadas",
  nis: "NIS",
  perfil: "Perfil",
};

export function formatReportColumn(column: string) {
  return columnLabels[column] ?? column.replace(/([A-Z])/g, " $1").trim();
}
