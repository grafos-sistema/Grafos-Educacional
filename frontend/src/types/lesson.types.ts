// Lesson Content Types
export interface LessonContent {
  id: string;
  date: string;
  title: string;
  description: string;
  objectives?: string;
  activities?: string;
  homework?: string;
  observations?: string;
  classSubjectId: string;
  teacherId: string;
  createdAt: string;
  updatedAt: string;
  // Relations
  classSubject?: {
    id: string;
    class: {
      id: string;
      name: string;
    };
    subject: {
      id: string;
      name: string;
      color?: string;
    };
  };
  teacher?: {
    id: string;
    user: {
      firstName: string;
      lastName: string;
    };
  };
}

export interface CreateLessonContentDto {
  date: string;
  title: string;
  description: string;
  objectives?: string;
  activities?: string;
  homework?: string;
  observations?: string;
  classSubjectId: string;
  teacherId: string;
}

export interface UpdateLessonContentDto {
  date?: string;
  title?: string;
  description?: string;
  objectives?: string;
  activities?: string;
  homework?: string;
  observations?: string;
}

// Lesson Plan Types
export enum LessonPlanStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface LessonPlan {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  objectives: string;
  content: string;
  methodology: string;
  resources: string;
  assessment: string;
  observations?: string;
  academicYearId: string;
  academicPeriodId?: string | null;
  periodPlans?: LessonPlanPeriodSection[] | null;
  createdById?: string;
  status: LessonPlanStatus;
  rejectionReason?: string;
  classSubjectId: string;
  teacherId: string;
  createdAt: string;
  updatedAt: string;
  // Relations
  classSubject?: {
    id: string;
    class: {
      id: string;
      name: string;
    };
    subject: {
      id: string;
      name: string;
      color?: string;
    };
  };
  academicPeriod?: {
    id: string;
    name: string;
    orderNumber?: number;
    startDate?: string;
    endDate?: string;
  };
  academicYear?: {
    id: string;
    year: number;
    name: string;
    startDate?: string;
    endDate?: string;
  };
  teacher?: {
    id: string;
    user: {
      firstName: string;
      lastName: string;
    };
  };
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export interface LessonPlanPeriodSection {
  academicPeriodId: string;
  objectives: string;
  content: string;
  academicPeriod?: {
    id: string;
    name: string;
    orderNumber: number;
  };
}

export interface CreateLessonPlanDto {
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  objectives: string;
  content: string;
  methodology: string;
  resources: string;
  assessment: string;
  observations?: string;
  classSubjectId: string;
  academicYearId: string;
  periodPlans?: LessonPlanPeriodSection[];
  academicPeriodId?: string;
  teacherId: string;
  createdById: string;
}

export interface UpdateLessonPlanDto {
  title?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  objectives?: string;
  content?: string;
  methodology?: string;
  resources?: string;
  assessment?: string;
  observations?: string;
  periodPlans?: LessonPlanPeriodSection[];
  status?: LessonPlanStatus;
  rejectionReason?: string;
}
