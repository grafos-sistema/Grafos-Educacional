import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceReportQueryDto } from './dto/attendance-report-query.dto';
import { GradesReportQueryDto } from './dto/grades-report-query.dto';
import { UserRole } from '@prisma/client';
import { calculateGradeAverage } from '../grades/grade-average.util';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  private hasGlobalScope(currentUser: any) {
    return [UserRole.SUPER_ADMIN_GLOBAL, UserRole.SUPER_ADMIN].includes(
      currentUser?.role,
    );
  }

  private institutionWhere(currentUser: any) {
    if (this.hasGlobalScope(currentUser)) return {};
    if (!currentUser?.institutionId) {
      throw new ForbiddenException('Usuário sem instituição vinculada');
    }
    return { institutionId: currentUser.institutionId };
  }

  private teacherOnlyWhere(currentUser: any) {
    if (currentUser?.role !== UserRole.TEACHER) return {};
    if (!currentUser.teacherId) {
      throw new ForbiddenException('Perfil de professor não encontrado');
    }
    return { teacherId: currentUser.teacherId };
  }

  async getOverviewReport(
    academicPeriodId: string | undefined,
    currentUser: any,
  ) {
    const institutionWhere = this.institutionWhere(currentUser);
    const teacherWhere = this.teacherOnlyWhere(currentUser);
    const classWhere: any = {
      ...institutionWhere,
      isActive: true,
      ...(currentUser?.role === UserRole.TEACHER
        ? { subjects: { some: teacherWhere } }
        : {}),
    };

    const classSubjectWhere: any = {
      class: classWhere,
      ...teacherWhere,
    };

    const periodWhere = academicPeriodId ? { academicPeriodId } : {};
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
      this.prisma.student.count({
        where:
          currentUser?.role === UserRole.TEACHER
            ? {
                isActive: true,
                classEnrollments: {
                  some: { isActive: true, class: classWhere },
                },
              }
            : { isActive: true, user: institutionWhere },
      }),
      this.prisma.teacher.count({
        where:
          currentUser?.role === UserRole.TEACHER
            ? { id: currentUser.teacherId, isActive: true }
            : { isActive: true, user: institutionWhere },
      }),
      this.prisma.class.count({ where: classWhere }),
      this.prisma.classSubject.count({ where: classSubjectWhere }),
      this.prisma.classEnrollment.count({
        where: { isActive: true, class: classWhere },
      }),
      this.prisma.grade.aggregate({
        where: { ...periodWhere, classSubject: classSubjectWhere },
        _avg: { value: true },
        _count: { _all: true },
      }),
      this.prisma.attendance.groupBy({
        by: ['status'],
        where: { ...periodWhere, classSubject: classSubjectWhere },
        _count: { _all: true },
      }),
      this.prisma.class.findMany({
        where: classWhere,
        select: {
          id: true,
          name: true,
          grade: true,
          shift: true,
          _count: { select: { enrollments: true, subjects: true } },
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
            ? Number(((presentOrLate / attendanceTotal) * 100).toFixed(2))
            : 0,
      },
      classes: classRows.map((item) => ({
        id: item.id,
        name: item.name,
        grade: item.grade,
        shift: item.shift,
        students: item._count.enrollments,
        subjects: item._count.subjects,
      })),
    };
  }

  async getAttendanceReport(query: AttendanceReportQueryDto, currentUser: any) {
    const { classId, subjectId, academicPeriodId, startDate, endDate } = query;

    // Build where clause
    const where: any = {};

    if (classId) {
      where.classId = classId;
    }

    const classSubjectWhere: any = {
      ...(subjectId ? { subjectId } : {}),
      ...this.teacherOnlyWhere(currentUser),
    };

    if (Object.keys(classSubjectWhere).length > 0) {
      where.classSubject = classSubjectWhere;
    }

    if (academicPeriodId) {
      where.academicPeriodId = academicPeriodId;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate);
      }
      if (endDate) {
        where.date.lte = new Date(endDate);
      }
    }

    // Filter by institution if not SUPER_ADMIN
    if (!this.hasGlobalScope(currentUser)) {
      where.class = {
        ...where.class,
        institutionId: currentUser.institutionId,
      };
    }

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
      student.attendanceRate = (
        ((student.present + student.late) / student.total) *
        100
      ).toFixed(2);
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
            ? (((presentCount + lateCount) / totalRecords) * 100).toFixed(2)
            : 0,
      },
      byStudent: Object.values(byStudent),
      details: attendances,
    };
  }

  async getGradesReport(query: GradesReportQueryDto, currentUser: any) {
    const { classId, subjectId, academicPeriodId } = query;

    // Build where clause
    const where: any = {};

    if (classId) {
      where.classSubject = {
        classId,
      };
    }

    const classSubjectWhere: any = {
      ...(subjectId ? { subjectId } : {}),
      ...this.teacherOnlyWhere(currentUser),
    };

    if (Object.keys(classSubjectWhere).length > 0) {
      where.classSubject = classSubjectWhere;
    }

    if (academicPeriodId) {
      where.academicPeriodId = academicPeriodId;
    }

    // Filter by institution if not SUPER_ADMIN
    if (!this.hasGlobalScope(currentUser)) {
      if (where.classSubject) {
        where.classSubject.class = {
          institutionId: currentUser.institutionId,
        };
      } else {
        where.classSubject = {
          class: {
            institutionId: currentUser.institutionId,
          },
        };
      }
    }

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
            registrationNumber: grade.student.enrollmentNumber,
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
