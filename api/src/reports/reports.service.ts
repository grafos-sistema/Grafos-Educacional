import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as Handlebars from 'handlebars';
import * as puppeteer from 'puppeteer';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceReportQueryDto } from './dto/attendance-report-query.dto';
import { GradesReportQueryDto } from './dto/grades-report-query.dto';
import { ReportExportQueryDto } from './dto/report-export-query.dto';
import { ReportScopeQueryDto } from './dto/report-scope-query.dto';
import { ReportOverviewQueryDto } from './dto/report-overview-query.dto';
import { UserRole } from '@prisma/client';
import { calculateGradeAverage } from '../grades/grade-average.util';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  private round(value: number) {
    return Number(value.toFixed(2));
  }

  private formatNumber(
    value: number | string | null | undefined,
    decimals = 2,
  ) {
    if (value === null || value === undefined || value === '') return '—';
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return '—';
    return numericValue.toLocaleString('pt-BR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  private hasGlobalScope(currentUser: any) {
    return [UserRole.SUPER_ADMIN_GLOBAL, UserRole.SUPER_ADMIN].includes(
      currentUser?.role,
    );
  }

  private institutionWhere(currentUser: any, query?: ReportScopeQueryDto) {
    if (this.hasGlobalScope(currentUser)) {
      return query?.institutionId ? { institutionId: query.institutionId } : {};
    }
    if (!currentUser?.institutionId) {
      throw new ForbiddenException('Usuário sem instituição vinculada');
    }
    return { institutionId: currentUser.institutionId };
  }

  private requireMunicipalityForGlobalReport(
    currentUser: any,
    query: ReportScopeQueryDto,
  ) {
    if (this.hasGlobalScope(currentUser) && !query.institutionId) {
      throw new BadRequestException(
        'Selecione um município antes de consultar ou baixar o relatório.',
      );
    }
  }

  private requireReportPeriod(query: ReportScopeQueryDto) {
    if (query.periodMode === 'monthly') {
      if (!query.month) {
        throw new BadRequestException(
          'Selecione o mês de referência antes de consultar o relatório.',
        );
      }
      return;
    }

    if (!query.academicYearId) {
      throw new BadRequestException(
        'Selecione o ano letivo antes de consultar o relatório.',
      );
    }
  }

  private teacherOnlyWhere(currentUser: any) {
    if (currentUser?.role !== UserRole.TEACHER) return {};
    if (!currentUser.teacherId) {
      throw new ForbiddenException('Perfil de professor não encontrado');
    }
    return { teacherId: currentUser.teacherId };
  }

  private reportTeacherId(
    query: ReportScopeQueryDto,
    currentUser: any,
  ): string | undefined {
    if (currentUser?.role === UserRole.TEACHER) {
      if (!currentUser.teacherId) {
        throw new ForbiddenException('Perfil de professor não encontrado');
      }
      return currentUser.teacherId;
    }
    return query.teacherId;
  }

  private hasUnitManagementScope(currentUser: any) {
    return [UserRole.DIRECTOR, UserRole.COORDINATOR].includes(
      currentUser?.role,
    );
  }

  private managedUnitWhere(currentUser: any) {
    return {
      institutionId: currentUser.institutionId,
      OR: [
        { directorUserId: currentUser.userId },
        {
          userUnits: {
            some: { userId: currentUser.userId, isActive: true },
          },
        },
      ],
    };
  }

  private buildClassWhere(
    query: ReportScopeQueryDto,
    currentUser: any,
  ): Record<string, any> {
    const academicYearWhere: Record<string, any> = {};
    if (query.academicYearId) academicYearWhere.id = query.academicYearId;
    if (query.institutionUnitId) {
      academicYearWhere.unitId = query.institutionUnitId;
    }
    if (this.hasUnitManagementScope(currentUser)) {
      academicYearWhere.unit = this.managedUnitWhere(currentUser);
    }

    const classWhere: Record<string, any> = {
      ...this.institutionWhere(currentUser, query),
      isActive: true,
      ...(query.classId ? { id: query.classId } : {}),
      ...(Object.keys(academicYearWhere).length
        ? { academicYear: academicYearWhere }
        : {}),
      ...(query.educationLevel
        ? { course: { level: query.educationLevel } }
        : {}),
    };

    const teacherId = this.reportTeacherId(query, currentUser);
    const subjectScope = {
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(teacherId ? { teacherId } : {}),
    };

    if (Object.keys(subjectScope).length > 0) {
      classWhere.subjects = { some: subjectScope };
    }

    if (query.studentId) {
      classWhere.enrollments = {
        some: { studentId: query.studentId, isActive: true },
      };
    }

    return classWhere;
  }

  private buildClassSubjectWhere(
    query: ReportScopeQueryDto,
    currentUser: any,
  ): Record<string, any> {
    const teacherId = this.reportTeacherId(query, currentUser);
    return {
      ...(query.classId ? { classId: query.classId } : {}),
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(teacherId ? { teacherId } : {}),
      class: this.buildClassWhere(query, currentUser),
    };
  }

  private getDateRange(query: ReportScopeQueryDto) {
    if (query.month) {
      const [year, month] = query.month.split('-').map(Number);
      return {
        start: new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0)),
        end: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
      };
    }

    return null;
  }

  private buildPeriodWhere(query: ReportScopeQueryDto) {
    return {
      ...(query.academicPeriodId
        ? { academicPeriodId: query.academicPeriodId }
        : {}),
      ...(query.academicYearId && !query.academicPeriodId
        ? { academicPeriod: { academicYearId: query.academicYearId } }
        : {}),
    };
  }

  private buildGradeDateWhere(query: ReportScopeQueryDto) {
    const range = this.getDateRange(query);
    if (!range) return {};

    return {
      OR: [
        { examDate: { gte: range.start, lte: range.end } },
        {
          examDate: null,
          createdAt: { gte: range.start, lte: range.end },
        },
      ],
    };
  }

  private buildAttendanceDateWhere(query: ReportScopeQueryDto) {
    const range = this.getDateRange(query);
    if (!range) return {};
    return { date: { gte: range.start, lte: range.end } };
  }

  private averageFromWeightGroups(
    groups: Array<{
      weight: number;
      _sum: { value: number | null };
      _count: { _all: number };
    }>,
  ) {
    if (!groups.length) return null;

    const usesPercentageWeights = groups.some((group) => group.weight > 1);
    const weightedSum = groups.reduce(
      (sum, group) =>
        sum + Number(group._sum.value ?? 0) * Number(group.weight ?? 1),
      0,
    );
    const denominator = usesPercentageWeights
      ? 100
      : groups.reduce(
          (sum, group) => sum + Number(group.weight ?? 1) * group._count._all,
          0,
        );

    return denominator > 0 ? weightedSum / denominator : null;
  }

  private calculateReportAverage(grades: any[]) {
    const byStudentSubjectPeriod = new Map<string, any[]>();
    for (const grade of grades) {
      const key = [
        grade.studentId ?? grade.student?.id ?? '',
        grade.classSubjectId ?? grade.classSubject?.id ?? '',
        grade.academicPeriodId ?? grade.academicPeriod?.id ?? '',
      ].join(':');
      const group = byStudentSubjectPeriod.get(key) ?? [];
      group.push(grade);
      byStudentSubjectPeriod.set(key, group);
    }

    const effectiveGrades: Array<{ value: number; weight?: number }> = [];
    for (const group of byStudentSubjectPeriod.values()) {
      const regularGrades = group.filter(
        (grade) => String(grade.assessmentKind ?? 'REGULAR') === 'REGULAR',
      );
      const secondCalls = group.filter(
        (grade) => String(grade.assessmentKind ?? '') === 'SECOND_CALL',
      );

      for (const secondCall of secondCalls) {
        const slot = String(secondCall.replacesSlot ?? '').toUpperCase();
        if (!slot) continue;
        const matchingIndex = regularGrades.findIndex(
          (grade) =>
            String(grade.examType ?? '')
              .trim()
              .toUpperCase()
              .replace(/\s+/g, '') === slot,
        );
        const replacement = {
          ...secondCall,
          assessmentKind: 'REGULAR',
          examType: slot,
        };
        if (matchingIndex >= 0) regularGrades[matchingIndex] = replacement;
        else regularGrades.push(replacement);
      }

      effectiveGrades.push(
        ...regularGrades.map((grade) => ({
          value: Number(grade.value ?? grade.score),
          weight: Number(grade.weight ?? 1),
        })),
      );
    }

    return calculateGradeAverage(effectiveGrades);
  }

  private async getPaginatedAttendanceReport(
    query: AttendanceReportQueryDto,
    currentUser: any,
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const where: Record<string, any> = {
      ...this.buildPeriodWhere(query),
      ...this.buildAttendanceDateWhere(query),
      ...(query.startDate || query.endDate
        ? {
            date: {
              ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
              ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
            },
          }
        : {}),
      ...(query.studentId ? { studentId: query.studentId } : {}),
      classSubject: this.buildClassSubjectWhere(query, currentUser),
    };

    const studentWhere = { attendances: { some: where } };
    const [statusGroups, totalStudents, students] = await Promise.all([
      this.prisma.attendance.groupBy({
        by: ['status'],
        where,
        _count: { _all: true },
      }),
      this.prisma.student.count({ where: studentWhere }),
      this.prisma.student.findMany({
        where: studentWhere,
        select: {
          id: true,
          user: { select: { firstName: true, lastName: true } },
        },
        orderBy: [
          { user: { lastName: 'asc' } },
          { user: { firstName: 'asc' } },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    const summaryCounts = {
      PRESENT: 0,
      ABSENT: 0,
      EXCUSED: 0,
      LATE: 0,
    };
    for (const group of statusGroups) {
      summaryCounts[group.status] = group._count._all;
    }
    const totalRecords = Object.values(summaryCounts).reduce(
      (sum, count) => sum + count,
      0,
    );
    const studentIds = students.map((student) => student.id);
    const studentStatusGroups = studentIds.length
      ? await this.prisma.attendance.groupBy({
          by: ['studentId', 'status'],
          where: { ...where, studentId: { in: studentIds } },
          _count: { _all: true },
        })
      : [];

    const countsByStudent = new Map<string, Record<string, number>>();
    for (const group of studentStatusGroups) {
      const counts = countsByStudent.get(group.studentId) ?? {
        PRESENT: 0,
        ABSENT: 0,
        EXCUSED: 0,
        LATE: 0,
      };
      counts[group.status] = group._count._all;
      countsByStudent.set(group.studentId, counts);
    }

    const byStudent = students.map((student) => {
      const counts = countsByStudent.get(student.id) ?? {
        PRESENT: 0,
        ABSENT: 0,
        EXCUSED: 0,
        LATE: 0,
      };
      const total = Object.values(counts).reduce(
        (sum, count) => sum + count,
        0,
      );
      return {
        studentId: student.id,
        studentName:
          `${student.user.firstName} ${student.user.lastName}`.trim(),
        total,
        present: counts.PRESENT,
        absent: counts.ABSENT,
        excused: counts.EXCUSED,
        late: counts.LATE,
        attendanceRate:
          total > 0
            ? this.round(((counts.PRESENT + counts.LATE) / total) * 100)
            : 0,
      };
    });

    return {
      summary: {
        totalRecords,
        presentCount: summaryCounts.PRESENT,
        absentCount: summaryCounts.ABSENT,
        excusedCount: summaryCounts.EXCUSED,
        lateCount: summaryCounts.LATE,
        attendanceRate:
          totalRecords > 0
            ? this.round(
                ((summaryCounts.PRESENT + summaryCounts.LATE) / totalRecords) *
                  100,
              )
            : 0,
      },
      byStudent,
      pagination: {
        page,
        pageSize,
        totalItems: totalStudents,
        totalPages: Math.ceil(totalStudents / pageSize),
      },
    };
  }

  private async getPaginatedGradesReport(
    query: GradesReportQueryDto,
    currentUser: any,
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const where: Record<string, any> = {
      ...this.buildPeriodWhere(query),
      ...this.buildGradeDateWhere(query),
      ...(query.studentId ? { studentId: query.studentId } : {}),
      classSubject: this.buildClassSubjectWhere(query, currentUser),
    };
    const studentWhere = { grades: { some: where } };

    const [
      summaryGroups,
      regularStudentGroups,
      totalStudents,
      students,
      subjectGroups,
    ] = await Promise.all([
      this.prisma.grade.groupBy({
        by: ['weight'],
        where,
        _count: { _all: true },
        _sum: { value: true },
        _min: { value: true },
        _max: { value: true },
      }),
      this.prisma.grade.groupBy({
        by: ['studentId', 'weight'],
        where: { ...where, assessmentKind: 'REGULAR' },
        _count: { _all: true },
        _sum: { value: true },
      }),
      this.prisma.student.count({ where: studentWhere }),
      this.prisma.student.findMany({
        where: studentWhere,
        select: {
          id: true,
          registrationNumber: true,
          user: {
            select: {
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
        },
        orderBy: [
          { user: { lastName: 'asc' } },
          { user: { firstName: 'asc' } },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.grade.groupBy({
        by: ['classSubjectId', 'weight'],
        where,
        _count: { _all: true },
        _sum: { value: true },
      }),
    ]);

    const studentIds = students.map((student) => student.id);
    const pageGrades = studentIds.length
      ? await this.prisma.grade.findMany({
          where: { ...where, studentId: { in: studentIds } },
          include: {
            classSubject: {
              include: { subject: { select: { id: true, name: true } } },
            },
          },
          orderBy: { createdAt: 'desc' },
        })
      : [];

    const byStudent = new Map<string, any>();
    for (const student of students) {
      byStudent.set(student.id, {
        studentId: student.id,
        studentName:
          `${student.user.firstName} ${student.user.lastName}`.trim(),
        registrationNumber: student.registrationNumber,
        avatar: student.user.avatar,
        grades: [],
        va1: null,
        va2: null,
        va3: null,
        va4: null,
        secondCall: null,
        recovery: null,
        final: null,
        average: 0,
      });
    }

    for (const grade of pageGrades) {
      const student = byStudent.get(grade.studentId);
      if (!student) continue;
      const assessmentKind = String(
        grade.assessmentKind ??
          (grade.examType?.toUpperCase().includes('RECUP')
            ? 'RECOVERY'
            : grade.examType?.toUpperCase().includes('FINAL')
              ? 'FINAL'
              : grade.examType?.toUpperCase().includes('SUBSTIT')
                ? 'SECOND_CALL'
                : 'REGULAR'),
      );
      const replacesSlot = grade.replacesSlot ?? null;
      student.grades.push({
        studentId: grade.studentId,
        classSubjectId: grade.classSubjectId,
        academicPeriodId: grade.academicPeriodId,
        examType: grade.examType,
        assessmentKind,
        replacesSlot,
        score: grade.value,
        weight: grade.weight,
        subject: grade.classSubject?.subject?.name,
        date: grade.createdAt,
      });
      if (assessmentKind === 'REGULAR') {
        const slot = grade.examType?.trim().toUpperCase().replace(/\s+/g, '');
        if (['VA1', 'VA2', 'VA3', 'VA4'].includes(slot)) {
          student[slot.toLowerCase()] = grade.value;
        }
      } else if (assessmentKind === 'SECOND_CALL') {
        student.secondCall = { score: grade.value, replacesSlot };
      } else if (assessmentKind === 'RECOVERY') {
        student.recovery = grade.value;
      } else if (assessmentKind === 'FINAL') {
        student.final = grade.value;
      }
    }

    for (const student of byStudent.values()) {
      student.average = (
        this.calculateReportAverage(student.grades) ?? 0
      ).toFixed(2);
    }

    const regularGroupsByStudent = new Map<
      string,
      typeof regularStudentGroups
    >();
    for (const group of regularStudentGroups) {
      const groups = regularGroupsByStudent.get(group.studentId) ?? [];
      groups.push(group);
      regularGroupsByStudent.set(group.studentId, groups);
    }
    const studentsAtOrAboveMinimum = Array.from(
      regularGroupsByStudent.values(),
    ).filter(
      (groups) => (this.averageFromWeightGroups(groups) ?? 0) >= 6,
    ).length;

    const classSubjectIds = Array.from(
      new Set(subjectGroups.map((group) => group.classSubjectId)),
    );
    const classSubjects = classSubjectIds.length
      ? await this.prisma.classSubject.findMany({
          where: { id: { in: classSubjectIds } },
          select: {
            id: true,
            subjectId: true,
            subject: { select: { name: true } },
          },
        })
      : [];
    const subjectByClassSubject = new Map(
      classSubjects.map((item) => [item.id, item]),
    );
    const subjectStats = new Map<string, any>();
    for (const group of subjectGroups) {
      const subject = subjectByClassSubject.get(group.classSubjectId);
      if (!subject) continue;
      const stats = subjectStats.get(subject.subjectId) ?? {
        subjectId: subject.subjectId,
        subjectName: subject.subject.name,
        gradeCount: 0,
        groups: [],
      };
      stats.gradeCount += group._count._all;
      stats.groups.push(group);
      subjectStats.set(subject.subjectId, stats);
    }

    const totalGrades = summaryGroups.reduce(
      (sum, group) => sum + group._count._all,
      0,
    );
    const scores = summaryGroups.flatMap((group) =>
      [group._min.value, group._max.value].filter(
        (value): value is number => value !== null,
      ),
    );

    return {
      summary: {
        totalGrades,
        averageScore: (
          this.averageFromWeightGroups(summaryGroups) ?? 0
        ).toFixed(2),
        highestScore: scores.length ? Math.max(...scores) : 0,
        lowestScore: scores.length ? Math.min(...scores) : 0,
        studentsAtOrAboveMinimum,
      },
      byStudent: Array.from(byStudent.values()),
      bySubject: Array.from(subjectStats.values(), (subject) => ({
        subjectId: subject.subjectId,
        subjectName: subject.subjectName,
        gradeCount: subject.gradeCount,
        average: (this.averageFromWeightGroups(subject.groups) ?? 0).toFixed(2),
      })),
      pagination: {
        page,
        pageSize,
        totalItems: totalStudents,
        totalPages: Math.ceil(totalStudents / pageSize),
      },
    };
  }

  async getFilterOptions(currentUser: any, query: ReportScopeQueryDto = {}) {
    const isGlobalScope = this.hasGlobalScope(currentUser);
    const institutionsPromise = isGlobalScope
      ? this.prisma.institution.findMany({
          where: { isActive: true },
          select: { id: true, name: true, slug: true },
          orderBy: { name: 'asc' },
        })
      : Promise.resolve([]);

    if (isGlobalScope && !query.institutionId) {
      const institutions = await institutionsPromise;
      return {
        institutions,
        institutionUnits: [],
        classes: [],
        students: [],
        teachers: [],
        educationLevels: [],
        subjects: [],
        academicYears: [],
        academicPeriods: [],
      };
    }

    const selectedUnitPromise = query.institutionUnitId
      ? this.prisma.institutionUnit.findFirst({
          where: {
            id: query.institutionUnitId,
            institutionId: isGlobalScope
              ? query.institutionId
              : currentUser.institutionId,
            isActive: true,
            ...(this.hasUnitManagementScope(currentUser)
              ? {
                  OR: [
                    { directorUserId: currentUser.userId },
                    {
                      userUnits: {
                        some: { userId: currentUser.userId, isActive: true },
                      },
                    },
                  ],
                }
              : {}),
          },
          select: { id: true },
        })
      : Promise.resolve(null);

    const institutionWhere = this.institutionWhere(currentUser, query);
    const unitWhere = this.hasUnitManagementScope(currentUser)
      ? this.managedUnitWhere(currentUser)
      : {};
    const institutionUnitsPromise = this.prisma.institutionUnit.findMany({
      where: {
        institutionId: isGlobalScope
          ? query.institutionId
          : currentUser.institutionId,
        isActive: true,
        ...(this.hasUnitManagementScope(currentUser)
          ? {
              OR: [
                { directorUserId: currentUser.userId },
                {
                  userUnits: {
                    some: { userId: currentUser.userId, isActive: true },
                  },
                },
              ],
            }
          : {}),
      },
      select: { id: true, name: true, displayName: true },
      orderBy: { name: 'asc' },
    });
    const teacherScope =
      currentUser?.role === UserRole.TEACHER
        ? this.teacherOnlyWhere(currentUser)
        : {};
    const classWhere = this.buildClassWhere(query, currentUser);
    const isUnitScoped = this.hasUnitManagementScope(currentUser);
    const academicYearWhere: Record<string, any> = {
      ...institutionWhere,
      ...(query.institutionUnitId ? { unitId: query.institutionUnitId } : {}),
      ...(isUnitScoped ? { unit: unitWhere } : {}),
    };

    const [
      institutions,
      selectedUnit,
      institutionUnits,
      classes,
      students,
      teachers,
      academicYears,
      academicPeriods,
      subjects,
    ] = await Promise.all([
      institutionsPromise,
      selectedUnitPromise,
      institutionUnitsPromise,
      this.prisma.class.findMany({
        where: classWhere,
        select: {
          id: true,
          name: true,
          grade: true,
          shift: true,
          academicYearId: true,
          course: { select: { level: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.student.findMany({
        where: {
          isActive: true,
          user: institutionWhere,
          ...(currentUser?.role === UserRole.TEACHER ||
          query.institutionUnitId ||
          isUnitScoped
            ? {
                classEnrollments: {
                  some: { isActive: true, class: classWhere },
                },
              }
            : {}),
        },
        select: {
          id: true,
          registrationNumber: true,
          user: { select: { firstName: true, lastName: true } },
          classEnrollments: {
            where: { isActive: true, class: { ...classWhere } },
            select: { classId: true },
          },
        },
        orderBy: { user: { firstName: 'asc' } },
      }),
      this.prisma.teacher.findMany({
        where: {
          isActive: true,
          user: institutionWhere,
          ...(currentUser?.role === UserRole.TEACHER
            ? { id: currentUser.teacherId }
            : {}),
          ...(query.institutionUnitId || isUnitScoped
            ? { classSubjects: { some: { class: classWhere } } }
            : {}),
        },
        select: {
          id: true,
          user: { select: { firstName: true, lastName: true } },
          classSubjects: {
            where: { class: classWhere },
            select: {
              subject: { select: { id: true, name: true } },
              class: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { user: { firstName: 'asc' } },
      }),
      this.prisma.academicYear.findMany({
        where: {
          ...academicYearWhere,
        },
        select: { id: true, name: true, year: true },
        orderBy: { year: 'desc' },
      }),
      this.prisma.academicPeriod.findMany({
        where: {
          isActive: true,
          academicYear: {
            ...academicYearWhere,
            ...(currentUser?.role === UserRole.TEACHER
              ? { classes: { some: classWhere } }
              : {}),
          },
        },
        select: {
          id: true,
          name: true,
          type: true,
          orderNumber: true,
          startDate: true,
          endDate: true,
          academicYear: { select: { id: true, name: true, year: true } },
        },
        orderBy: [{ academicYear: { year: 'desc' } }, { orderNumber: 'asc' }],
      }),
      this.prisma.subject.findMany({
        where: {
          ...institutionWhere,
          isActive: true,
          ...(query.institutionUnitId || isUnitScoped
            ? { classSubjects: { some: { class: classWhere } } }
            : {}),
          ...(currentUser?.role === UserRole.TEACHER
            ? { teacherSubjects: { some: teacherScope } }
            : {}),
        },
        select: { id: true, name: true, code: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    if (query.institutionUnitId && !selectedUnit) {
      throw new BadRequestException(
        'A escola ou anexo selecionado não pertence ao município escolhido.',
      );
    }

    return {
      institutions,
      institutionUnits,
      classes: classes.map((item) => ({
        ...item,
        educationLevel: item.course?.level ?? null,
      })),
      students: students.map((item) => ({
        id: item.id,
        name: `${item.user.firstName} ${item.user.lastName}`.trim(),
        registrationNumber: item.registrationNumber,
        classIds: item.classEnrollments.map((enrollment) => enrollment.classId),
      })),
      teachers: teachers.map((item) => {
        const subjects = Array.from(
          new Map(
            item.classSubjects.map((classSubject) => [
              classSubject.subject.id,
              classSubject.subject.name,
            ]),
          ).entries(),
        ).map(([id, name]) => ({ id, name }));
        const classes = Array.from(
          new Map(
            item.classSubjects.map((classSubject) => [
              classSubject.class.id,
              classSubject.class.name,
            ]),
          ).entries(),
        ).map(([id, name]) => ({ id, name }));

        return {
          id: item.id,
          name: `${item.user.firstName} ${item.user.lastName}`.trim(),
          subjects,
          subjectIds: subjects.map((subject) => subject.id),
          classes,
          classIds: classes.map((item) => item.id),
        };
      }),
      educationLevels: Array.from(
        new Set(classes.map((item) => item.course?.level).filter(Boolean)),
      ),
      subjects,
      academicYears,
      academicPeriods,
    };
  }

  async getOverviewReport(query: ReportOverviewQueryDto, currentUser: any) {
    this.requireMunicipalityForGlobalReport(currentUser, query);
    this.requireReportPeriod(query);
    const institutionWhere = this.institutionWhere(currentUser, query);
    const classWhere = this.buildClassWhere(query, currentUser);
    const classSubjectWhere = this.buildClassSubjectWhere(query, currentUser);
    const periodWhere = this.buildPeriodWhere(query);
    const gradeDateWhere = this.buildGradeDateWhere(query);
    const attendanceDateWhere = this.buildAttendanceDateWhere(query);
    const teacherId = this.reportTeacherId(query, currentUser);
    const overviewPageSize = query.pageSize ?? 50;
    const classesPage = query.classesPage ?? 1;
    const teachersPage = query.teachersPage ?? 1;
    const studentWhere: Record<string, any> = {
      isActive: true,
      user: institutionWhere,
      ...(query.studentId ? { id: query.studentId } : {}),
    };

    if (
      query.classId ||
      query.subjectId ||
      query.educationLevel ||
      query.academicYearId ||
      teacherId ||
      query.institutionUnitId ||
      this.hasUnitManagementScope(currentUser)
    ) {
      studentWhere.classEnrollments = {
        some: { isActive: true, class: classWhere },
      };
    }

    const teacherWhere: Record<string, any> = {
      isActive: true,
      user: institutionWhere,
      ...(teacherId ? { id: teacherId } : {}),
    };

    if (
      query.classId ||
      query.subjectId ||
      query.educationLevel ||
      query.academicYearId ||
      query.studentId ||
      query.institutionUnitId ||
      this.hasUnitManagementScope(currentUser)
    ) {
      teacherWhere.classSubjects = {
        some: { class: classWhere },
      };
    }

    const [
      students,
      teachers,
      classes,
      subjects,
      enrollments,
      gradeStats,
      attendanceStats,
      classRows,
      teacherRows,
    ] = await Promise.all([
      this.prisma.student.count({ where: studentWhere }),
      this.prisma.teacher.count({ where: teacherWhere }),
      this.prisma.class.count({ where: classWhere }),
      this.prisma.classSubject.count({ where: classSubjectWhere }),
      this.prisma.classEnrollment.count({
        where: { isActive: true, class: classWhere },
      }),
      this.prisma.grade.aggregate({
        where: {
          ...periodWhere,
          ...gradeDateWhere,
          ...(query.studentId ? { studentId: query.studentId } : {}),
          classSubject: classSubjectWhere,
        },
        _avg: { value: true },
        _count: { _all: true },
      }),
      this.prisma.attendance.groupBy({
        by: ['status'],
        where: {
          ...periodWhere,
          ...attendanceDateWhere,
          ...(query.studentId ? { studentId: query.studentId } : {}),
          classSubject: classSubjectWhere,
        },
        _count: { _all: true },
      }),
      this.prisma.class.findMany({
        where: classWhere,
        select: {
          id: true,
          name: true,
          grade: true,
          shift: true,
          enrollments: {
            where: { isActive: true },
            select: { id: true },
          },
          subjects: { select: { id: true } },
        },
        orderBy: { name: 'asc' },
        skip: (classesPage - 1) * overviewPageSize,
        take: overviewPageSize,
      }),
      this.getTeacherSummaryRows(
        teacherWhere,
        teachersPage,
        overviewPageSize,
        classWhere,
      ),
    ]);

    const attendanceTotal = attendanceStats.reduce(
      (total, item) => total + item._count._all,
      0,
    );
    const presentOrLate = attendanceStats
      .filter((item) => item.status === 'PRESENT' || item.status === 'LATE')
      .reduce((total, item) => total + item._count._all, 0);

    return {
      summary: {
        students,
        teachers,
        classes,
        subjects,
        enrollments,
        gradeCount: gradeStats._count._all,
        averageGrade: Number((gradeStats._avg.value ?? 0).toFixed(2)),
        attendanceRate:
          attendanceTotal > 0
            ? this.round((presentOrLate / attendanceTotal) * 100)
            : 0,
      },
      classes: classRows.map((item) => ({
        id: item.id,
        name: item.name,
        grade: item.grade,
        shift: item.shift,
        students: item.enrollments.length,
        subjects: item.subjects.length,
      })),
      classesPagination: {
        page: classesPage,
        pageSize: overviewPageSize,
        totalItems: classes,
        totalPages: Math.ceil(classes / overviewPageSize),
      },
      teachers: teacherRows,
      teachersPagination: {
        page: teachersPage,
        pageSize: overviewPageSize,
        totalItems: teachers,
        totalPages: Math.ceil(teachers / overviewPageSize),
      },
    };
  }

  private async getTeacherSummaryRows(
    teacherWhere: Record<string, any>,
    page: number,
    pageSize: number,
    classWhere: Record<string, any>,
  ) {
    const teachers = await this.prisma.teacher.findMany({
      where: teacherWhere,
      select: {
        id: true,
        user: { select: { firstName: true, lastName: true } },
        classSubjects: {
          where: { class: classWhere },
          select: {
            subject: { select: { id: true, name: true } },
            class: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { user: { firstName: 'asc' } },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return teachers.map((teacher) => ({
      id: teacher.id,
      name: `${teacher.user.firstName} ${teacher.user.lastName}`.trim(),
      subjects: Array.from(
        new Map(
          teacher.classSubjects.map((classSubject) => [
            classSubject.subject.id,
            classSubject.subject.name,
          ]),
        ).values(),
      ),
      classes: Array.from(
        new Map(
          teacher.classSubjects.map((classSubject) => [
            classSubject.class.id,
            classSubject.class.name,
          ]),
        ).values(),
      ),
    }));
  }

  async getClassSubjectsReport(classId: string, currentUser: any) {
    if (!classId) return [];

    const classSubjectWhere: any = {
      classId,
      class: this.buildClassWhere({ classId }, currentUser),
      ...this.teacherOnlyWhere(currentUser),
    };

    const classSubjects = await this.prisma.classSubject.findMany({
      where: classSubjectWhere,
      include: {
        subject: { select: { id: true, name: true, code: true, color: true } },
        teacher: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { subject: { name: 'asc' } },
    });

    return classSubjects.map((item) => ({
      id: item.id,
      classId: item.classId,
      subjectId: item.subjectId,
      scheduledMinutes: 0,
      scheduledClassCount: 0,
      subject: item.subject,
      teacher: item.teacher
        ? {
            id: item.teacher.id,
            name: `${item.teacher.user.firstName} ${item.teacher.user.lastName}`,
          }
        : null,
    }));
  }

  async generatePdfReport(query: ReportExportQueryDto, currentUser: any) {
    this.requireMunicipalityForGlobalReport(currentUser, query);
    this.requireReportPeriod(query);
    const tab = query.tab === 'attendance' ? 'attendance' : 'grades';
    const orientation =
      query.orientation === 'portrait' ? 'portrait' : 'landscape';
    const reportFilters = {
      institutionId: query.institutionId,
      institutionUnitId: query.institutionUnitId,
      classId: query.classId,
      subjectId: query.subjectId,
      academicPeriodId: query.academicPeriodId,
      academicYearId: query.academicYearId,
      studentId: query.studentId,
      teacherId: query.teacherId,
      educationLevel: query.educationLevel,
      periodMode: query.periodMode,
      month: query.month,
      ...(tab === 'attendance'
        ? { startDate: query.startDate, endDate: query.endDate }
        : {}),
    };
    const [overview, grades, attendance, labels] = await Promise.all([
      this.getOverviewReport(query, currentUser),
      this.getGradesReport(reportFilters, currentUser, true),
      this.getAttendanceReport(reportFilters, currentUser, true),
      this.getReportFilterLabels(query, currentUser),
    ]);
    const reportInstitutionId = this.hasGlobalScope(currentUser)
      ? query.institutionId
      : currentUser.institutionId;

    const institution = query.classId
      ? await this.prisma.class
          .findFirst({
            where: {
              id: query.classId,
              ...(reportInstitutionId
                ? { institutionId: reportInstitutionId }
                : {}),
              ...(query.institutionUnitId
                ? { academicYear: { unitId: query.institutionUnitId } }
                : {}),
            },
            select: {
              institution: {
                select: { name: true, logo: true, semedLogo: true },
              },
            },
          })
          .then((row) => row?.institution ?? null)
      : reportInstitutionId
        ? await this.prisma.institution.findUnique({
            where: { id: reportInstitutionId },
            select: { name: true, logo: true, semedLogo: true },
          })
        : null;

    const template = this.loadReportTemplate();
    const html = template({
      title:
        tab === 'attendance' ? 'Relatório de Frequência' : 'Relatório de Notas',
      generatedAt: new Date().toLocaleString('pt-BR'),
      tab,
      orientation,
      logoUrl:
        institution?.logo ||
        institution?.semedLogo ||
        'https://grafoseducacional.com.br/logo-grafos.png',
      semedLogoUrl: institution?.logo ? institution.semedLogo || '' : '',
      institutionName: institution?.name || 'Grafos',
      filters: labels,
      summary: {
        students: overview.summary.students,
        teachers: overview.summary.teachers,
        classes: overview.summary.classes,
        attendanceRate: this.formatNumber(overview.summary.attendanceRate),
        averageGrade: this.formatNumber(overview.summary.averageGrade),
      },
      classes: overview.classes,
      teachers: overview.teachers,
      isGrades: tab === 'grades',
      grades: grades.byStudent.map((student: any) => ({
        ...student,
        va1: this.formatNumber(student.va1, 1),
        va2: this.formatNumber(student.va2, 1),
        va3: this.formatNumber(student.va3, 1),
        va4: this.formatNumber(student.va4, 1),
        secondCall: student.secondCall
          ? `${this.formatNumber(student.secondCall.score, 1)}${student.secondCall.replacesSlot ? ` (${student.secondCall.replacesSlot})` : ''}`
          : '—',
        recovery: this.formatNumber(student.recovery, 1),
        final: this.formatNumber(student.final, 1),
        average: this.formatNumber(student.average, 2),
      })),
      attendance: attendance.byStudent.map((student: any) => ({
        ...student,
        attendanceRate: this.formatNumber(student.attendanceRate, 2),
      })),
    });

    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' as any });
      return Buffer.from(
        await page.pdf({
          format: 'A4',
          landscape: orientation === 'landscape',
          printBackground: true,
          margin: {
            top: '1.4cm',
            right: '1.2cm',
            bottom: '1.4cm',
            left: '1.2cm',
          },
        }),
      );
    } finally {
      await browser.close();
    }
  }

  private loadReportTemplate(): HandlebarsTemplateDelegate {
    const templateCandidates = [
      path.join(__dirname, '..', '..', 'templates', 'reports.hbs'),
      path.join(process.cwd(), 'src', 'templates', 'reports.hbs'),
    ];
    const templatePath = templateCandidates.find((candidate) =>
      fs.existsSync(candidate),
    );
    if (!templatePath)
      throw new Error('Report PDF template was not included in the build');
    return Handlebars.compile(fs.readFileSync(templatePath, 'utf-8'));
  }

  private async getReportFilterLabels(
    query: ReportExportQueryDto,
    currentUser: any,
  ) {
    const institutionWhere = this.institutionWhere(currentUser, query);
    const [classEntity, subject, period, student, teacher, academicYear] =
      await Promise.all([
        query.classId
          ? this.prisma.class.findFirst({
              where: {
                id: query.classId,
                ...institutionWhere,
                ...(query.institutionUnitId
                  ? { academicYear: { unitId: query.institutionUnitId } }
                  : {}),
                ...(currentUser?.role === UserRole.TEACHER
                  ? { subjects: { some: this.teacherOnlyWhere(currentUser) } }
                  : {}),
              },
              select: { name: true, grade: true, shift: true },
            })
          : null,
        query.subjectId
          ? this.prisma.subject.findFirst({
              where: { id: query.subjectId, ...institutionWhere },
              select: { name: true },
            })
          : null,
        query.academicPeriodId
          ? this.prisma.academicPeriod.findFirst({
              where: {
                id: query.academicPeriodId,
                academicYear: {
                  ...institutionWhere,
                  ...(query.institutionUnitId
                    ? { unitId: query.institutionUnitId }
                    : {}),
                },
              },
              select: { name: true },
            })
          : null,
        query.studentId
          ? this.prisma.student.findFirst({
              where: {
                id: query.studentId,
                isActive: true,
                user: institutionWhere,
              },
              select: {
                registrationNumber: true,
                user: { select: { firstName: true, lastName: true } },
              },
            })
          : null,
        query.teacherId
          ? this.prisma.teacher.findFirst({
              where: {
                id: query.teacherId,
                isActive: true,
                user: institutionWhere,
              },
              select: { user: { select: { firstName: true, lastName: true } } },
            })
          : null,
        query.academicYearId
          ? this.prisma.academicYear.findFirst({
              where: {
                id: query.academicYearId,
                ...institutionWhere,
                ...(query.institutionUnitId
                  ? { unitId: query.institutionUnitId }
                  : {}),
              },
              select: { name: true },
            })
          : null,
      ]);

    const reportInstitutionId = this.hasGlobalScope(currentUser)
      ? query.institutionId
      : currentUser.institutionId;
    const [municipality, institutionUnit] = await Promise.all([
      reportInstitutionId
        ? this.prisma.institution.findUnique({
            where: { id: reportInstitutionId },
            select: { name: true },
          })
        : null,
      query.institutionUnitId
        ? this.prisma.institutionUnit.findFirst({
            where: {
              id: query.institutionUnitId,
              institutionId: reportInstitutionId,
            },
            select: { name: true, displayName: true },
          })
        : null,
    ]);

    return {
      municipalityName: municipality?.name ?? null,
      institutionUnitName:
        institutionUnit?.displayName || institutionUnit?.name || null,
      className: classEntity
        ? `${classEntity.name}${classEntity.shift ? ` • ${classEntity.shift}` : ''}`
        : 'Todas as turmas',
      subjectName: subject?.name ?? 'Todas as disciplinas',
      periodName:
        query.periodMode === 'monthly' && query.month
          ? new Date(`${query.month}-02T00:00:00`).toLocaleDateString('pt-BR', {
              month: 'long',
              year: 'numeric',
            })
          : query.periodMode === 'annual' && query.academicYearId
            ? (academicYear?.name ?? 'Ano selecionado')
            : (period?.name ?? 'Todos os períodos'),
      studentName: student
        ? `${student.user.firstName} ${student.user.lastName}`.trim()
        : 'Todos os alunos',
      teacherName: teacher
        ? `${teacher.user.firstName} ${teacher.user.lastName}`.trim()
        : 'Todos os professores',
      educationLevel: query.educationLevel ?? 'Todos os níveis',
    };
  }

  async getAttendanceReport(
    query: AttendanceReportQueryDto,
    currentUser: any,
    includeAllRows = false,
  ) {
    this.requireMunicipalityForGlobalReport(currentUser, query);
    this.requireReportPeriod(query);
    if (!includeAllRows) {
      return this.getPaginatedAttendanceReport(
        { ...query, page: query.page ?? 1 },
        currentUser,
      );
    }

    const where: Record<string, any> = {
      ...this.buildPeriodWhere(query),
      ...this.buildAttendanceDateWhere(query),
      ...(query.startDate || query.endDate
        ? {
            date: {
              ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
              ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
            },
          }
        : {}),
      ...(query.studentId ? { studentId: query.studentId } : {}),
      classSubject: this.buildClassSubjectWhere(query, currentUser),
    };

    const attendances = await this.prisma.attendance.findMany({
      where,
      include: {
        student: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
        class: true,
        classSubject: {
          include: {
            subject: true,
          },
        },
      },
      orderBy: { date: 'asc' },
    });

    // Calculate statistics
    const totalRecords = attendances.length;
    const presentCount = attendances.filter(
      (a) => a.status === 'PRESENT',
    ).length;
    const absentCount = attendances.filter((a) => a.status === 'ABSENT').length;
    const excusedCount = attendances.filter(
      (a) => a.status === 'EXCUSED',
    ).length;
    const lateCount = attendances.filter((a) => a.status === 'LATE').length;

    // Group by student
    const byStudent = attendances.reduce(
      (acc, attendance) => {
        const studentId = attendance.student.id;
        const studentName = `${attendance.student.user.firstName} ${attendance.student.user.lastName}`;

        if (!acc[studentId]) {
          acc[studentId] = {
            studentId,
            studentName,
            total: 0,
            present: 0,
            absent: 0,
            excused: 0,
            late: 0,
            attendanceRate: 0,
          };
        }

        acc[studentId].total++;
        if (attendance.status === 'PRESENT') acc[studentId].present++;
        if (attendance.status === 'ABSENT') acc[studentId].absent++;
        if (attendance.status === 'EXCUSED') acc[studentId].excused++;
        if (attendance.status === 'LATE') acc[studentId].late++;

        return acc;
      },
      {} as Record<string, any>,
    );

    // Calculate attendance rate for each student
    Object.values(byStudent).forEach((student: any) => {
      student.attendanceRate =
        ((student.present + student.late) / student.total) * 100;
      student.attendanceRate = this.round(student.attendanceRate);
    });

    return {
      summary: {
        totalRecords,
        presentCount,
        absentCount,
        excusedCount,
        lateCount,
        attendanceRate:
          totalRecords > 0
            ? this.round(((presentCount + lateCount) / totalRecords) * 100)
            : 0,
      },
      byStudent: Object.values(byStudent),
      details: attendances,
    };
  }

  async getGradesReport(
    query: GradesReportQueryDto,
    currentUser: any,
    includeAllRows = false,
  ) {
    this.requireMunicipalityForGlobalReport(currentUser, query);
    this.requireReportPeriod(query);
    if (!includeAllRows) {
      return this.getPaginatedGradesReport(
        { ...query, page: query.page ?? 1 },
        currentUser,
      );
    }

    const where: Record<string, any> = {
      ...this.buildPeriodWhere(query),
      ...this.buildGradeDateWhere(query),
      ...(query.studentId ? { studentId: query.studentId } : {}),
      classSubject: this.buildClassSubjectWhere(query, currentUser),
    };

    const grades = await this.prisma.grade.findMany({
      where,
      include: {
        student: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
        classSubject: {
          include: {
            class: true,
            subject: true,
          },
        },
        academicPeriod: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Calculate statistics
    const totalGrades = grades.length;
    const averageScore = (this.calculateReportAverage(grades) ?? 0).toFixed(2);

    // Group by student
    const byStudent = grades.reduce(
      (acc, grade) => {
        const studentId = grade.student.id;
        const studentName = `${grade.student.user.firstName} ${grade.student.user.lastName}`;

        if (!acc[studentId]) {
          acc[studentId] = {
            studentId,
            studentName,
            registrationNumber: grade.student.registrationNumber,
            avatar: grade.student.user.avatar,
            grades: [],
            va1: null,
            va2: null,
            va3: null,
            va4: null,
            secondCall: null,
            recovery: null,
            final: null,
            totalScore: 0,
            gradeCount: 0,
            average: 0,
          };
        }

        const assessmentKind = String(
          (grade as any).assessmentKind ??
            (grade.examType?.toUpperCase().includes('RECUP')
              ? 'RECOVERY'
              : grade.examType?.toUpperCase().includes('FINAL')
                ? 'FINAL'
                : grade.examType?.toUpperCase().includes('SUBSTIT')
                  ? 'SECOND_CALL'
                  : 'REGULAR'),
        );
        const replacesSlot = (grade as any).replacesSlot ?? null;
        const gradeEntry = {
          studentId: grade.studentId,
          classSubjectId: grade.classSubjectId,
          academicPeriodId: grade.academicPeriodId,
          examType: grade.examType,
          assessmentKind,
          replacesSlot,
          score: grade.value,
          weight: grade.weight,
          subject: grade.classSubject?.subject?.name,
          date: grade.createdAt,
        };
        acc[studentId].grades.push(gradeEntry);
        if (assessmentKind === 'REGULAR') {
          const slot = grade.examType?.trim().toUpperCase().replace(/\s+/g, '');
          if (
            slot === 'VA1' ||
            slot === 'VA2' ||
            slot === 'VA3' ||
            slot === 'VA4'
          ) {
            acc[studentId][slot.toLowerCase()] = grade.value;
          }
          acc[studentId].totalScore += grade.value * grade.weight;
        } else if (assessmentKind === 'SECOND_CALL') {
          acc[studentId].secondCall = {
            score: grade.value,
            replacesSlot,
          };
        } else if (assessmentKind === 'RECOVERY') {
          acc[studentId].recovery = grade.value;
        } else if (assessmentKind === 'FINAL') {
          acc[studentId].final = grade.value;
        }
        acc[studentId].gradeCount++;

        return acc;
      },
      {} as Record<string, any>,
    );

    // Calculate average for each student
    Object.values(byStudent).forEach((student: any) => {
      const regularGrades = student.grades.filter(
        (grade: any) => grade.assessmentKind === 'REGULAR',
      );
      student.average = (
        this.calculateReportAverage(student.grades) ?? 0
      ).toFixed(2);
    });

    // Group by subject
    const bySubject = grades.reduce(
      (acc, grade) => {
        const subjectId = grade.classSubject?.subjectId;
        const subjectName = grade.classSubject?.subject?.name || 'N/A';

        if (!acc[subjectId]) {
          acc[subjectId] = {
            subjectId,
            subjectName,
            gradeCount: 0,
            totalScore: 0,
            average: 0,
          };
        }

        acc[subjectId].gradeCount++;
        acc[subjectId].totalScore += grade.value;

        return acc;
      },
      {} as Record<string, any>,
    );

    // Calculate average for each subject
    Object.values(bySubject).forEach((subject: any) => {
      const subjectGrades = grades.filter(
        (grade) => grade.classSubject?.subjectId === subject.subjectId,
      );
      subject.average = (
        this.calculateReportAverage(subjectGrades) ?? 0
      ).toFixed(2);
    });

    return {
      summary: {
        totalGrades,
        averageScore,
        highestScore:
          grades.length > 0 ? Math.max(...grades.map((g) => g.value)) : 0,
        lowestScore:
          grades.length > 0 ? Math.min(...grades.map((g) => g.value)) : 0,
      },
      byStudent: Object.values(byStudent),
      bySubject: Object.values(bySubject),
    };
  }

  async getStudentPerformance(studentId: string, currentUser: any) {
    const classScope = this.buildClassWhere({}, currentUser);
    // Verify student exists
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: true,
        classEnrollments: {
          where: { isActive: true, class: classScope },
          include: {
            class: true,
          },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Check access permissions
    if (!this.hasGlobalScope(currentUser)) {
      if (student.user.institutionId !== currentUser.institutionId) {
        throw new ForbiddenException('You do not have access to this student');
      }
    }
    if (
      this.hasUnitManagementScope(currentUser) &&
      student.classEnrollments.length === 0
    ) {
      throw new ForbiddenException(
        'Este aluno não está vinculado a uma escola sob sua gestão.',
      );
    }

    // Get grades
    const grades = await this.prisma.grade.findMany({
      where: {
        studentId,
        classSubject: {
          ...this.teacherOnlyWhere(currentUser),
          class: classScope,
        },
      },
      include: {
        classSubject: {
          include: {
            subject: true,
          },
        },
        academicPeriod: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Get attendances
    const attendances = await this.prisma.attendance.findMany({
      where: {
        studentId,
        class: classScope,
        ...(currentUser.role === UserRole.TEACHER
          ? { classSubject: { teacherId: currentUser.teacherId } }
          : {}),
      },
      include: {
        classSubject: {
          include: {
            subject: true,
          },
        },
      },
      orderBy: { date: 'desc' },
    });

    // Get observations
    const observations = await this.prisma.studentObservation.findMany({
      where: {
        studentId,
        isPrivate: currentUser.role === UserRole.PARENT ? false : undefined,
      },
      include: {
        teacher: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                role: true,
              },
            },
          },
        },
      },
      orderBy: { date: 'desc' },
      take: 10,
    });

    // Calculate statistics
    const totalGrades = grades.length;
    const averageGrade = (this.calculateReportAverage(grades) ?? 0).toFixed(2);

    const totalAttendances = attendances.length;
    const presentCount = attendances.filter(
      (a) => a.status === 'PRESENT',
    ).length;
    const absentCount = attendances.filter((a) => a.status === 'ABSENT').length;
    const attendanceRate =
      totalAttendances > 0
        ? ((presentCount / totalAttendances) * 100).toFixed(2)
        : 0;

    // Group grades by subject
    const gradesBySubject = grades.reduce(
      (acc, grade) => {
        const subjectName = grade.classSubject?.subject?.name || 'N/A';
        if (!acc[subjectName]) {
          acc[subjectName] = {
            subject: subjectName,
            grades: [],
            average: 0,
          };
        }
        acc[subjectName].grades.push(grade.value);
        return acc;
      },
      {} as Record<string, any>,
    );

    Object.values(gradesBySubject).forEach((subject: any) => {
      const subjectGrades = grades.filter(
        (grade) =>
          (grade.classSubject?.subject?.name || 'N/A') === subject.subject,
      );
      subject.average = (
        this.calculateReportAverage(subjectGrades) ?? 0
      ).toFixed(2);
    });

    return {
      student: {
        id: student.id,
        name: `${student.user.firstName} ${student.user.lastName}`,
        email: student.user.email,
        enrollments: student.classEnrollments.map((e) => ({
          classId: e.classId,
          className: e.class.name,
          isActive: e.isActive,
        })),
      },
      academicPerformance: {
        totalGrades,
        averageGrade,
        gradesBySubject: Object.values(gradesBySubject),
      },
      attendance: {
        totalAttendances,
        presentCount,
        absentCount,
        attendanceRate,
      },
      recentObservations: observations,
    };
  }

  async getClassPerformance(classId: string, currentUser: any) {
    // Verify class exists
    const classEntity = await this.prisma.class.findFirst({
      where: this.buildClassWhere({ classId }, currentUser),
      include: {
        enrollments: {
          where: { isActive: true },
          include: {
            student: {
              include: {
                user: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!classEntity) {
      throw new ForbiddenException('Você não tem acesso a esta turma.');
    }

    if (currentUser.role === UserRole.TEACHER) {
      const linkedSubject = await this.prisma.classSubject.findFirst({
        where: { classId, teacherId: currentUser.teacherId },
        select: { id: true },
      });
      if (!linkedSubject) {
        throw new ForbiddenException(
          'Você só pode consultar suas próprias turmas',
        );
      }
    }

    // Get all grades for the class
    const grades = await this.prisma.grade.findMany({
      where: {
        classSubject: { classId, ...this.teacherOnlyWhere(currentUser) },
      },
      include: {
        classSubject: {
          include: {
            subject: true,
          },
        },
        student: {
          include: {
            user: true,
          },
        },
      },
    });

    // Get all attendances for the class
    const attendances = await this.prisma.attendance.findMany({
      where: {
        classId,
        ...(currentUser.role === UserRole.TEACHER
          ? { classSubject: { teacherId: currentUser.teacherId } }
          : {}),
      },
    });

    // Calculate statistics
    const totalStudents = classEntity.enrollments.filter(
      (e) => e.isActive,
    ).length;
    const totalGrades = grades.length;
    const averageGrade = (this.calculateReportAverage(grades) ?? 0).toFixed(2);

    const totalAttendances = attendances.length;
    const presentCount = attendances.filter(
      (a) => a.status === 'PRESENT',
    ).length;
    const attendanceRate =
      totalAttendances > 0
        ? ((presentCount / totalAttendances) * 100).toFixed(2)
        : 0;

    // Performance by subject
    const bySubject = grades.reduce(
      (acc, grade) => {
        const subjectName = grade.classSubject?.subject?.name || 'N/A';
        if (!acc[subjectName]) {
          acc[subjectName] = {
            subject: subjectName,
            gradeCount: 0,
            totalScore: 0,
            average: 0,
          };
        }
        acc[subjectName].gradeCount++;
        acc[subjectName].totalScore += grade.value;
        return acc;
      },
      {} as Record<string, any>,
    );

    Object.values(bySubject).forEach((subject: any) => {
      const subjectGrades = grades.filter(
        (grade) =>
          (grade.classSubject?.subject?.name || 'N/A') === subject.subject,
      );
      subject.average = (
        this.calculateReportAverage(subjectGrades) ?? 0
      ).toFixed(2);
    });

    return {
      class: {
        id: classEntity.id,
        name: classEntity.name,
        totalStudents,
      },
      academicPerformance: {
        totalGrades,
        averageGrade,
        bySubject: Object.values(bySubject),
      },
      attendance: {
        totalAttendances,
        presentCount,
        attendanceRate,
      },
    };
  }

  async getTeacherSummary(teacherId: string, currentUser: any) {
    // Verify teacher exists
    const teacher = await this.prisma.teacher.findUnique({
      where: { id: teacherId },
      include: {
        user: true,
      },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher not found');
    }

    let classScope: Record<string, any> = {};
    if (!this.hasGlobalScope(currentUser)) {
      if (
        !currentUser.institutionId ||
        teacher.user.institutionId !== currentUser.institutionId
      ) {
        throw new ForbiddenException('You do not have access to this teacher');
      }
      classScope = { institutionId: currentUser.institutionId };

      if (this.hasUnitManagementScope(currentUser)) {
        classScope = {
          ...classScope,
          academicYear: { unit: this.managedUnitWhere(currentUser) },
        };
      } else if (currentUser.role !== UserRole.INSTITUTION_ADMIN) {
        throw new ForbiddenException('You do not have access to this teacher');
      }
    }

    const classSubjects = await this.prisma.classSubject.findMany({
      where: { teacherId, class: classScope },
      include: { class: true, subject: true },
    });

    // Get classes taught
    const classIds = classSubjects.map((sc) => sc.classId);
    const uniqueClassIds = Array.from(new Set(classIds));
    const classSubjectIds = classSubjects.map((item) => item.id);

    // Get total students across all classes
    const enrollments = await this.prisma.classEnrollment.findMany({
      where: {
        classId: { in: uniqueClassIds },
        isActive: true,
      },
    });

    const totalStudents = new Set(enrollments.map((e) => e.studentId)).size;

    // Get grades posted by this teacher
    const grades = await this.prisma.grade.findMany({
      where: {
        teacherId,
        classSubjectId: { in: classSubjectIds },
      },
    });

    // Get attendances recorded
    const attendances = await this.prisma.attendance.findMany({
      where: {
        teacherId,
        classSubjectId: { in: classSubjectIds },
      },
    });

    // Get lesson contents created
    const lessonContents = await this.prisma.lessonContent.findMany({
      where: {
        teacherId,
        classSubjectId: { in: classSubjectIds },
      },
    });

    return {
      teacher: {
        id: teacher.id,
        name: `${teacher.user.firstName} ${teacher.user.lastName}`,
        email: teacher.user.email,
        specialization: teacher.specialization,
      },
      teaching: {
        totalClasses: uniqueClassIds.length,
        totalSubjects: classSubjects.length,
        totalStudents,
      },
      activity: {
        gradesPosted: grades.length,
        attendancesRecorded: attendances.length,
        lessonContentsCreated: lessonContents.length,
      },
      classes: classSubjects.map((sc) => ({
        className: sc.class.name,
        subjectName: sc.subject.name,
      })),
    };
  }
}
