import { Controller, Get, Query, Param, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { AttendanceReportQueryDto } from './dto/attendance-report-query.dto';
import { GradesReportQueryDto } from './dto/grades-report-query.dto';
import { ReportExportQueryDto } from './dto/report-export-query.dto';
import { ReportOverviewQueryDto } from './dto/report-overview-query.dto';
import { ReportScopeQueryDto } from './dto/report-scope-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('overview')
  @Roles(
    UserRole.SUPER_ADMIN_GLOBAL,
    UserRole.SUPER_ADMIN,
    UserRole.DIRECTOR,
    UserRole.INSTITUTION_ADMIN,
    UserRole.COORDINATOR,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Get school overview report' })
  getOverviewReport(
    @Query() query: ReportOverviewQueryDto,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.getOverviewReport(query, user);
  }

  @Get('filter-options')
  @Roles(
    UserRole.SUPER_ADMIN_GLOBAL,
    UserRole.SUPER_ADMIN,
    UserRole.DIRECTOR,
    UserRole.INSTITUTION_ADMIN,
    UserRole.COORDINATOR,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'List report filter options in the user scope' })
  getFilterOptions(
    @Query() query: ReportScopeQueryDto,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.getFilterOptions(user, query);
  }

  @Get('class-subjects')
  @Roles(
    UserRole.SUPER_ADMIN_GLOBAL,
    UserRole.SUPER_ADMIN,
    UserRole.DIRECTOR,
    UserRole.INSTITUTION_ADMIN,
    UserRole.COORDINATOR,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'List reportable subjects for a class' })
  getClassSubjects(
    @Query('classId') classId: string,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.getClassSubjectsReport(classId, user);
  }

  @Get('export')
  @Roles(
    UserRole.SUPER_ADMIN_GLOBAL,
    UserRole.SUPER_ADMIN,
    UserRole.DIRECTOR,
    UserRole.INSTITUTION_ADMIN,
    UserRole.COORDINATOR,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Generate a formatted PDF report' })
  async exportReport(
    @Query() query: ReportExportQueryDto,
    @CurrentUser() user: any,
  ) {
    const pdfBuffer = await this.reportsService.generatePdfReport(query, user);
    const filenameSections = {
      students: 'alunos',
      grades: 'notas',
      attendance: 'frequencia',
      all: 'completo',
    } as const;
    const reportSection = filenameSections[query.tab || 'grades'];

    return {
      data: pdfBuffer.toString('base64'),
      filename: `relatorio-${reportSection}-${query.orientation === 'portrait' ? 'retrato' : 'paisagem'}.pdf`,
      mimeType: 'application/pdf',
    };
  }

  @Get('attendance')
  @Roles(
    UserRole.SUPER_ADMIN_GLOBAL,
    UserRole.SUPER_ADMIN,
    UserRole.DIRECTOR,
    UserRole.INSTITUTION_ADMIN,
    UserRole.COORDINATOR,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Get attendance report with statistics' })
  @ApiResponse({
    status: 200,
    description: 'Attendance report with summary and details by student',
  })
  getAttendanceReport(
    @Query() query: AttendanceReportQueryDto,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.getAttendanceReport(query, user);
  }

  @Get('grades')
  @Roles(
    UserRole.SUPER_ADMIN_GLOBAL,
    UserRole.SUPER_ADMIN,
    UserRole.DIRECTOR,
    UserRole.INSTITUTION_ADMIN,
    UserRole.COORDINATOR,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Get grades report with statistics' })
  @ApiResponse({
    status: 200,
    description:
      'Grades report with summary, details by student and by subject',
  })
  getGradesReport(
    @Query() query: GradesReportQueryDto,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.getGradesReport(query, user);
  }

  @Get('student/:studentId/performance')
  @Roles(
    UserRole.SUPER_ADMIN_GLOBAL,
    UserRole.SUPER_ADMIN,
    UserRole.DIRECTOR,
    UserRole.INSTITUTION_ADMIN,
    UserRole.COORDINATOR,
    UserRole.TEACHER,
  )
  @ApiOperation({
    summary: 'Get comprehensive performance report for a student',
  })
  @ApiParam({
    name: 'studentId',
    description: 'Student ID',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description:
      'Student performance report including grades, attendance, and observations',
  })
  @ApiResponse({
    status: 404,
    description: 'Student not found',
  })
  @ApiResponse({
    status: 403,
    description: 'You do not have access to this student',
  })
  getStudentPerformance(
    @Param('studentId') studentId: string,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.getStudentPerformance(studentId, user);
  }

  @Get('class/:classId/performance')
  @Roles(
    UserRole.SUPER_ADMIN_GLOBAL,
    UserRole.SUPER_ADMIN,
    UserRole.DIRECTOR,
    UserRole.INSTITUTION_ADMIN,
    UserRole.COORDINATOR,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Get performance report for a class' })
  @ApiParam({
    name: 'classId',
    description: 'Class ID',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description:
      'Class performance report including average grades and attendance',
  })
  @ApiResponse({
    status: 404,
    description: 'Class not found',
  })
  @ApiResponse({
    status: 403,
    description: 'You do not have access to this class',
  })
  getClassPerformance(
    @Param('classId') classId: string,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.getClassPerformance(classId, user);
  }

  @Get('teacher/:teacherId/summary')
  @Roles(
    UserRole.SUPER_ADMIN_GLOBAL,
    UserRole.SUPER_ADMIN,
    UserRole.DIRECTOR,
    UserRole.INSTITUTION_ADMIN,
    UserRole.COORDINATOR,
  )
  @ApiOperation({ summary: 'Get summary report for a teacher' })
  @ApiParam({
    name: 'teacherId',
    description: 'Teacher ID',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description:
      'Teacher summary including classes taught and activity metrics',
  })
  @ApiResponse({
    status: 404,
    description: 'Teacher not found',
  })
  @ApiResponse({
    status: 403,
    description: 'You do not have access to this teacher',
  })
  getTeacherSummary(
    @Param('teacherId') teacherId: string,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.getTeacherSummary(teacherId, user);
  }
}
