import { describe, expect, it } from "vitest";
import { formatReportColumn, formatReportValue } from "./report-display";

describe("formatação dos relatórios", () => {
  it("mostra datas ISO apenas em dia/mês/ano sem deslocar o dia", () => {
    expect(formatReportValue("2026-12-13T03:00:00.000Z")).toBe("13/12/2026");
    expect(formatReportValue("2026-12-13")).toBe("13/12/2026");
    expect(formatReportValue(new Date("2026-12-13T00:00:00.000Z"))).toBe(
      "13/12/2026",
    );
  });

  it("traduz cabeçalhos técnicos e mantém valores vazios legíveis", () => {
    expect(formatReportColumn("perfil")).toBe("Perfil");
    expect(formatReportColumn("dataMatricula")).toBe("Data da matrícula");
    expect(formatReportValue(null)).toBe("—");
    expect(formatReportValue(false)).toBe("Não");
  });
});
