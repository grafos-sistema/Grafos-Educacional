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
}

export type ReportTab = "students" | "grades" | "attendance" | "all";
export type ReportOrientation = "portrait" | "landscape";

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
  teachers: Array<{
    id: string;
    name: string;
    subjects: string[];
    classes: string[];
  }>;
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
  };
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
  async getOverview(filters: ReportFilters = {}): Promise<ReportsOverview> {
    return (await api.get<ReportsOverview>("/reports/overview", {
      params: filters,
    })) as unknown as ReportsOverview;
  },

  async getFilterOptions(
    filters: Pick<ReportFilters, "institutionId" | "institutionUnitId"> = {},
  ): Promise<ReportFilterOptions> {
    return (await api.get<ReportFilterOptions>(
      "/reports/filter-options",
      { params: filters },
    )) as unknown as ReportFilterOptions;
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
    const reportName: Record<ReportTab, string> = {
      students: "alunos",
      grades: "notas",
      attendance: "frequencia",
      all: "completo",
    };

    return {
      blob: new Blob([bytes], { type: response.mimeType || "application/pdf" }),
      filename:
        response.filename ||
        `relatorio-${reportName[filters.tab]}.pdf`,
    };
  },
};
