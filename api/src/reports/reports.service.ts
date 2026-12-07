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

  private buildClassWhere(
    query: ReportScopeQueryDto,
    currentUser: any,
  ): Record<string, any> {
    const classWhere: Record<string, any> = {
      ...this.institutionWhere(currentUser, query),
      isActive: true,
      ...(query.classId ? { id: query.classId } : {}),
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      ...(query.institutionUnitId
        ? { academicYear: { unitId: query.institutionUnitId } }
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

  async getFilterOptions(currentUser: any, query: ReportScopeQueryDto = {}) {
    const isGlobalScope = this.hasGlobalScope(currentUser);
    const institutions = isGlobalScope
      ? await this.prisma.institution.findMany({
          where: { isActive: true },
          select: { id: true, name: true, slug: true },
          orderBy: { name: 'asc' },
        })
      : [];

    if (isGlobalScope && !query.institutionId) {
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

    if (query.institutionUnitId) {
      const unit = await this.prisma.institutionUnit.findFirst({
        where: {
          id: query.institutionUnitId,
          institutionId: isGlobalScope
            ? query.institutionId
            : currentUser.institutionId,
          isActive: true,
        },
        select: { id: true },
      });
      if (!unit) {
        throw new BadRequestException(
          'A escola ou anexo selecionado não pertence ao município escolhido.',
        );
      }
    }

    const institutionWhere = this.institutionWhere(currentUser, query);
    const institutionUnits = await this.prisma.institutionUnit.findMany({
      where: {
        institutionId: isGlobalScope
          ? query.institutionId
          : currentUser.institutionId,
        isActive: true,
      },
      select: { id: true, name: true, displayName: true },
      orderBy: { name: 'asc' },
    });
    const teacherScope =
      currentUser?.role === UserRole.TEACHER
        ? this.teacherOnlyWhere(currentUser)
        : {};
    const classWhere = {
      ...institutionWhere,
      isActive: true,
      ...(query.institutionUnitId
        ? { academicYear: { unitId: query.institutionUnitId } }
        : {}),
      ...(currentUser?.role === UserRole.TEACHER
        ? { subjects: { some: teacherScope } }
        : {}),
    };

    const [
      classes,
      students,
      teachers,
      academicYears,
      academicPeriods,
      subjects,
      units,
    ] = await Promise.all([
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
          ...(currentUser?.role === UserRole.TEACHER || query.institutionUnitId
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
          ...(query.institutionUnitId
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
          ...institutionWhere,
          ...(query.institutionUnitId
            ? { unitId: query.institutionUnitId }
            : {}),
        },
        select: { id: true, name: true, year: true },
        orderBy: { year: 'desc' },
      }),
      this.prisma.academicPeriod.findMany({
        where: {
          isActive: true,
          academicYear: {
            ...institutionWhere,
            ...(query.institutionUnitId
              ? { unitId: query.institutionUnitId }
              : {}),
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
          ...(query.institutionUnitId
            ? { classSubjects: { some: { class: classWhere } } }
            : {}),
          ...(currentUser?.role === UserRole.TEACHER
            ? { teacherSubjects: { some: teacherScope } }
            : {}),
        },
        select: { id: true, name: true, code: true },
        orderBy: { name: 'asc' },
      }),
      Promise.resolve(institutionUnits),
    ]);

    return {
      institutions,
      institutionUnits: units,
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
    const institutionWhere = this.institutionWhere(currentUser, query);
    const classWhere = this.buildClassWhere(query, currentUser);
    const classSubjectWhere = this.buildClassSubjectWhere(query, currentUser);
    const periodWhere = this.buildPeriodWhere(query);
    const gradeDateWhere = this.buildGradeDateWhere(query);
    const attendanceDateWhere = this.buildAttendanceDateWhere(query);
    const teacherId = this.reportTeacherId(query, currentUser);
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
      query.institutionUnitId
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
      query.institutionUnitId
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
      }),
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
      teachers: await this.getTeacherSummaryRows(teacherWhere),
    };
  }

  private async getTeacherSummaryRows(teacherWhere: Record<string, any>) {
    const teachers = await this.prisma.teacher.findMany({
      where: teacherWhere,
      select: {
        id: true,
        user: { select: { firstName: true, lastName: true } },
        classSubjects: {
          where: { class: { isActive: true } },
          select: {
            subject: { select: { id: true, name: true } },
            class: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { user: { firstName: 'asc' } },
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
      class: this.institutionWhere(currentUser),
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
    const tab = query.tab || 'grades';
    const isAll = tab === 'all';
    const isStudents = tab === 'students' || isAll;
    const isGrades = tab === 'grades' || isAll;
    const isAttendance = tab === 'attendance' || isAll;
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
      ...(isAttendance
        ? { startDate: query.startDate, endDate: query.endDate }
        : {}),
    };
    const [overview, grades, attendance, labels, filterOptions] = await Promise.all([
      this.getOverviewReport(query, currentUser),
      this.getGradesReport(reportFilters, currentUser),
      this.getAttendanceReport(reportFilters, currentUser),
      this.getReportFilterLabels(query, currentUser),
      isStudents ? this.getFilterOptions(currentUser, query) : Promise.resolve(null),
    ]);
    const reportClassIds = new Set(overview.classes.map((item) => item.id));
    const students = (filterOptions?.students ?? [])
      .filter((student) =>
        (!query.studentId || student.id === query.studentId) &&
        student.classIds.some((classId) => reportClassIds.has(classId)),
      )
      .map((student) => ({
        name: student.name,
        registrationNumber: student.registrationNumber || '—',
        classes: student.classIds
          .filter((classId) => reportClassIds.has(classId))
          .map((classId) => overview.classes.find((item) => item.id === classId)?.name)
          .filter(Boolean)
          .join(', '),
      }));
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
      title: isAll
        ? 'Relatório completo da turma'
        : tab === 'students'
          ? 'Relatório de alunos'
          : tab === 'attendance'
            ? 'Relatório de Frequência'
            : 'Relatório de Notas',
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
      isAll,
      isStudents: tab === 'students',
      isGrades: tab === 'grades',
      students,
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

  async getAttendanceReport(query: AttendanceReportQueryDto, currentUser: any) {
    this.requireMunicipalityForGlobalReport(currentUser, query);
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

  async getGradesReport(query: GradesReportQueryDto, currentUser: any) {
    this.requireMunicipalityForGlobalReport(currentUser, query);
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
    const averageScore = (calculateGradeAverage(grades) ?? 0).toFixed(2);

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
        calculateGradeAverage(
          regularGrades.map((grade: { score: number; weight: number }) => ({
            value: grade.score,
            weight: grade.weight,
          })),
        ) ?? 0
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
      subject.average = (calculateGradeAverage(subjectGrades) ?? 0).toFixed(2);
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
    // Verify student exists
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: true,
        classEnrollments: {
          where: { isActive: true },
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

    // Get grades
    const grades = await this.prisma.grade.findMany({
      where: {
        studentId,
        classSubject: this.teacherOnlyWhere(currentUser),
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
    const averageGrade = (calculateGradeAverage(grades) ?? 0).toFixed(2);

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
      subject.average = (calculateGradeAverage(subjectGrades) ?? 0).toFixed(2);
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
    const classEntity = await this.prisma.class.findUnique({
      where: { id: classId },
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
      throw new NotFoundException('Class not found');
    }

    // Check access permissions
    if (!this.hasGlobalScope(currentUser)) {
      if (classEntity.institutionId !== currentUser.institutionId) {
        throw new ForbiddenException('You do not have access to this class');
      }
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
    const averageGrade = (calculateGradeAverage(grades) ?? 0).toFixed(2);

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
      subject.average = (calculateGradeAverage(subjectGrades) ?? 0).toFixed(2);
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
        classSubjects: {
          include: {
            class: true,
            subject: true,
          },
        },
      },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher not found');
    }

    // Check access permissions
    if (currentUser.role !== UserRole.SUPER_ADMIN) {
      if (teacher.user.institutionId !== currentUser.institutionId) {
        throw new ForbiddenException('You do not have access to this teacher');
      }
    }

    // Get classes taught
    const classIds = teacher.classSubjects.map((sc) => sc.classId);
    const uniqueClassIds = Array.from(new Set(classIds));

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
      },
    });

    // Get attendances recorded
    const attendances = await this.prisma.attendance.findMany({
      where: {
        teacherId,
      },
    });

    // Get lesson contents created
    const lessonContents = await this.prisma.lessonContent.findMany({
      where: {
        teacherId,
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
        totalSubjects: teacher.classSubjects.length,
        totalStudents,
      },
      activity: {
        gradesPosted: grades.length,
        attendancesRecorded: attendances.length,
        lessonContentsCreated: lessonContents.length,
      },
      classes: teacher.classSubjects.map((sc) => ({
        className: sc.class.name,
        subjectName: sc.subject.name,
      })),
    };
  }
}
