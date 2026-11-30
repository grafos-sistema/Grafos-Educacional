import api from '@/lib/api';

export interface ReportFilters {
  classId?: string;
  subjectId?: string;
  academicPeriodId?: string;
  startDate?: string;
  endDate?: string;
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
  async getOverview(academicPeriodId?: string): Promise<ReportsOverview> {
    return (await api.get<ReportsOverview>('/reports/overview', {
      params: { academicPeriodId: academicPeriodId || undefined },
    })) as unknown as ReportsOverview;
  },

  async getGrades(filters: ReportFilters): Promise<GradesReport> {
    return (await api.get<GradesReport>('/reports/grades', {
      params: filters,
    })) as unknown as GradesReport;
  },

  async getAttendance(filters: ReportFilters): Promise<AttendanceReport> {
    return (await api.get<AttendanceReport>('/reports/attendance', {
      params: filters,
    })) as unknown as AttendanceReport;
  },
};
