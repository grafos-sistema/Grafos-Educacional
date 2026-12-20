import api from "@/lib/api";

export interface ReportFilters {
  institutionId?: string;
  institutionUnitId?: string;
  classId?: string;
  subjectId?: string;
  academicPeriodId?: string;
  academicYearId?: string;
  studentId?: string;
  teacherId?: string;
  educationLevel?: string;
  periodMode?: "monthly" | "bimonthly" | "annual";
  month?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
  classesPage?: number;
  teachersPage?: number;
}

export interface ReportPagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export type ReportTab = "grades" | "attendance";
export type ReportOrientation = "portrait" | "landscape";

export interface ReportCatalogItem {
  id: string;
  number: number;
  title: string;
  category: string;
  description: string;
  observations: string[];
}

export interface ReportCatalogResult {
  report: ReportCatalogItem;
  summary: Record<string, unknown>;
  rows: Array<Record<string, unknown>>;
  observations: string[];
  pagination: ReportPagination & {
    exportedAll?: boolean;
    truncated?: boolean;
  };
}

export interface ReportClassSubject {
  id: string;
  classId: string;
  subjectId: string;
  subject?: {
    id: string;
    name: string;
    code?: string | null;
    color?: string | null;
  } | null;
}

export interface ReportPdfResponse {
  data: string;
  filename?: string;
  mimeType?: string;
}

export interface ReportsOverview {
  summary: {
    students: number;
    teachers: number;
    classes: number;
    subjects: number;
    enrollments: number;
    gradeCount: number;
    averageGrade: number;
    attendanceRate: number;
  };
  classes: Array<{
    id: string;
    name: string;
    grade: string;
    shift?: string | null;
    students: number;
    subjects: number;
  }>;
  classesPagination?: ReportPagination;
  teachers: Array<{
    id: string;
    name: string;
    subjects: string[];
    classes: string[];
  }>;
  teachersPagination?: ReportPagination;
}

export interface ReportFilterOptions {
  institutions: Array<{ id: string; name: string; slug: string }>;
  institutionUnits: Array<{
    id: string;
    name: string;
    displayName?: string | null;
  }>;
  classes: Array<{
    id: string;
    name: string;
    grade: string;
    shift?: string | null;
    educationLevel?: string | null;
    academicYearId?: string;
  }>;
  students: Array<{
    id: string;
    name: string;
    registrationNumber: string;
    classIds: string[];
  }>;
  teachers: Array<{
    id: string;
    name: string;
    subjects: Array<{ id: string; name: string }>;
    subjectIds: string[];
    classes: Array<{ id: string; name: string }>;
    classIds: string[];
  }>;
  subjects: Array<{ id: string; name: string; code?: string | null }>;
  educationLevels: string[];
  academicYears: Array<{ id: string; name: string; year: number }>;
  academicPeriods: Array<{
    id: string;
    name: string;
    type: string;
    orderNumber: number;
    startDate: string;
    endDate: string;
    academicYear: { id: string; name: string; year: number };
  }>;
}

export interface GradesReport {
  summary: {
    totalGrades: number;
    averageScore: string | number;
    highestScore: number;
    lowestScore: number;
    studentsAtOrAboveMinimum?: number;
  };
  pagination?: ReportPagination;
  byStudent: Array<{
    studentId: string;
    studentName: string;
    registrationNumber?: string;
    avatar?: string | null;
    va1: number | null;
    va2: number | null;
    va3: number | null;
    va4: number | null;
    secondCall: { score: number; replacesSlot?: string | null } | null;
    recovery: number | null;
    final: number | null;
    average: string | number;
  }>;
  bySubject: Array<{
    subjectId: string;
    subjectName: string;
    gradeCount: number;
    average: string | number;
  }>;
}

export interface AttendanceReport {
  summary: {
    totalRecords: number;
    presentCount: number;
    absentCount: number;
    excusedCount: number;
    lateCount: number;
    attendanceRate: string | number;
  };
  pagination?: ReportPagination;
  byStudent: Array<{
    studentId: string;
    studentName: string;
    total: number;
    present: number;
    absent: number;
    excused: number;
    late: number;
    attendanceRate: string | number;
  }>;
}

export const reportsService = {
  async listCatalog(): Promise<ReportCatalogItem[]> {
    return (await api.get<ReportCatalogItem[]>(
      "/reports/catalog",
    )) as unknown as ReportCatalogItem[];
  },

  async getCatalogReport(
    reportId: string,
    filters: ReportFilters & { declarationType?: string },
  ): Promise<ReportCatalogResult> {
    return (await api.get<ReportCatalogResult>(`/reports/catalog/${reportId}`, {
      params: filters,
    })) as unknown as ReportCatalogResult;
  },

  async exportCatalogReport(
    reportId: string,
    filters: ReportFilters & { declarationType?: string },
  ): Promise<ReportCatalogResult> {
    return (await api.get<ReportCatalogResult>(
      `/reports/catalog/${reportId}/export`,
      {
        params: filters,
      },
    )) as unknown as ReportCatalogResult;
  },

  async previewCatalogPdf(
    reportIds: string[],
    filters: ReportFilters & { declarationType?: string },
    orientation: ReportOrientation,
  ): Promise<{ blob: Blob; filename: string }> {
    const response = (await api.post<ReportPdfResponse>("/reports/catalog/pdf", {
      ...filters,
      reportIds,
      orientation,
    })) as unknown as ReportPdfResponse;

    if (!response?.data) {
      throw new Error("O PDF dos relatórios não foi gerado.");
    }

    const binary = window.atob(response.data);
    const bytes = Uint8Array.from(binary, (character) =>
      character.charCodeAt(0),
    );

    return {
      blob: new Blob([bytes], {
        type: response.mimeType || "application/pdf",
      }),
      filename: response.filename || `relatorios-selecionados-${orientation}.pdf`,
    };
  },

  async getOverview(filters: ReportFilters = {}): Promise<ReportsOverview> {
    return (await api.get<ReportsOverview>("/reports/overview", {
      params: filters,
    })) as unknown as ReportsOverview;
  },

  async getFilterOptions(
    filters: Pick<ReportFilters, "institutionId" | "institutionUnitId"> = {},
  ): Promise<ReportFilterOptions> {
    return (await api.get<ReportFilterOptions>("/reports/filter-options", {
      params: filters,
    })) as unknown as ReportFilterOptions;
  },

  async getGrades(filters: ReportFilters): Promise<GradesReport> {
    return (await api.get<GradesReport>("/reports/grades", {
      params: filters,
    })) as unknown as GradesReport;
  },

  async getAttendance(filters: ReportFilters): Promise<AttendanceReport> {
    return (await api.get<AttendanceReport>("/reports/attendance", {
      params: filters,
    })) as unknown as AttendanceReport;
  },

  async getClassSubjects(classId: string): Promise<ReportClassSubject[]> {
    return (await api.get<ReportClassSubject[]>("/reports/class-subjects", {
      params: { classId },
    })) as unknown as ReportClassSubject[];
  },

  async downloadPdf(
    filters: ReportFilters & {
      tab: ReportTab;
      orientation: ReportOrientation;
    },
  ): Promise<{ blob: Blob; filename: string }> {
    const response = (await api.get<ReportPdfResponse>("/reports/export", {
      params: filters,
    })) as unknown as ReportPdfResponse;

    if (!response?.data) {
      throw new Error("O relatório não foi gerado.");
    }

    const binary = window.atob(response.data);
    const bytes = Uint8Array.from(binary, (character) =>
      character.charCodeAt(0),
    );

    return {
      blob: new Blob([bytes], { type: response.mimeType || "application/pdf" }),
      filename:
        response.filename ||
        `relatorio-${filters.tab === "attendance" ? "frequencia" : "notas"}.pdf`,
    };
  },
};
