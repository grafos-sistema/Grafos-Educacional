import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import * as Handlebars from 'handlebars';
import * as puppeteer from 'puppeteer';
import { PrismaService } from '../prisma/prisma.service';
import { ReportCatalogQueryDto } from './dto/report-catalog-query.dto';
import { ReportCatalogPdfDto } from './dto/report-catalog-pdf.dto';
import {
  getAvailableReports,
  REPORT_CATALOG,
  ReportCatalogId,
} from './report-catalog';
import { calculateGradeAverage } from '../grades/grade-average.util';

const PAGE_SIZE = 50;
const EXPORT_LIMIT = 10000;
const GLOBAL_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN_GLOBAL,
  UserRole.SUPER_ADMIN,
];
const UNIT_ROLES: UserRole[] = [UserRole.DIRECTOR, UserRole.COORDINATOR];

function enrollmentLabel(status: string) {
  return (
    (
      {
        ENROLLED: 'Matriculado',
        APPROVED: 'Aprovado',
        FAILED: 'Reprovado',
        DROPPED_OUT: 'Abandono',
        TRANSFERRED: 'Transferido',
      } as Record<string, string>
    )[status] || status
  );
}

function attendanceLabel(status: string) {
  return (
    (
      {
        PRESENT: 'Presente',
        ABSENT: 'Ausente',
        LATE: 'Atrasado',
        EXCUSED: 'Justificado',
      } as Record<string, string>
    )[status] || status
  );
}

function roleLabel(role: string) {
  return (
    (
      {
        SUPER_ADMIN_GLOBAL: 'Superadministrador global',
        SUPER_ADMIN: 'Superadministrador',
        INSTITUTION_ADMIN: 'Administrador municipal',
        DIRECTOR: 'Diretor',
        COORDINATOR: 'Coordenador',
        TEACHER: 'Professor',
        STUDENT: 'Aluno',
        PARENT: 'Responsável',
      } as Record<string, string>
    )[role] || role
  );
}

function genderLabel(gender?: string | null) {
  if (!gender) return 'Não informado';
  return (
    (
      {
        MALE: 'Masculino',
        FEMALE: 'Feminino',
        OTHER: 'Outro',
        NOT_INFORMED: 'Não informado',
      } as Record<string, string>
    )[gender] || gender
  );
}

function lessonPlanStatusLabel(status: string) {
  return (
    (
      {
        DRAFT: 'Rascunho',
        SUBMITTED: 'Enviado para aprovação',
        APPROVED: 'Aprovado',
        REJECTED: 'Rejeitado',
      } as Record<string, string>
    )[status] || status
  );
}

function assessmentSlot(value: unknown) {
  const normalized = String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return /^VA[1-4]$/.test(normalized) ? normalized : null;
}

function effectiveRegularGrades(grades: any[]) {
  const regular = grades.filter((item) => item.assessmentKind === 'REGULAR');
  for (const replacement of grades.filter(
    (item) => item.assessmentKind === 'SECOND_CALL',
  )) {
    const slot = assessmentSlot(replacement.replacesSlot);
    if (!slot) continue;
    const index = regular.findIndex(
      (item) => assessmentSlot(item.examType) === slot,
    );
    const replacementAsRegular = {
      ...replacement,
      assessmentKind: 'REGULAR',
      examType: slot,
    };
    if (index >= 0) regular[index] = replacementAsRegular;
    else regular.push(replacementAsRegular);
  }
  return regular;
}

function enrollmentFinalResult(status: string) {
  return (
    (
      {
        ENROLLED: 'Pendente de fechamento',
        APPROVED: 'Aprovado',
        FAILED: 'Reprovado',
        DROPPED_OUT: 'Abandono',
        TRANSFERRED: 'Transferido',
      } as Record<string, string>
    )[status] || 'Não informado'
  );
}

function dateLabel(value: Date | string) {
  const isoDate = value instanceof Date ? value.toISOString() : value;
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : isoDate;
}

type Actor = {
  userId: string;
  role: UserRole;
  institutionId?: string | null;
  teacherId?: string;
};

type CatalogPdfReport = {
  number: number;
  title: string;
  category: string;
  description: string;
  columns: Array<{ key: string; label: string; className: string }>;
  rows: string[][];
  summary: Array<{ label: string; value: string }>;
  observations: string[];
  truncated: boolean;
};

@Injectable()
export class ReportsCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async generateCatalogPdf(dto: ReportCatalogPdfDto, actor: Actor) {
    const reportIds = [...new Set(dto.reportIds)];
    if (!reportIds.length || reportIds.length > 16) {
      throw new BadRequestException('Selecione de 1 a 16 relatórios.');
    }

    const { institutionId } = await this.resolveScope(actor, dto);
    const db = this.prisma as any;
    const [institution, unit, classEntity, subject, academicYear, period, student, teacher] =
      await Promise.all([
        db.institution.findUnique({
          where: { id: institutionId },
          select: {
            name: true,
            logo: true,
            semedLogo: true,
            brandPrimaryColor: true,
            brandSecondaryColor: true,
          },
        }),
        dto.institutionUnitId
          ? db.institutionUnit.findFirst({
              where: { id: dto.institutionUnitId, institutionId },
              select: { name: true, displayName: true },
            })
          : null,
        dto.classId
          ? db.class.findFirst({
              where: { id: dto.classId, institutionId },
              select: { name: true },
            })
          : null,
        dto.subjectId
          ? db.subject.findFirst({
              where: { id: dto.subjectId, institutionId },
              select: { name: true },
            })
          : null,
        dto.academicYearId
          ? db.academicYear.findFirst({
              where: { id: dto.academicYearId, institutionId },
              select: { name: true },
            })
          : null,
        dto.academicPeriodId
          ? db.academicPeriod.findFirst({
              where: {
                id: dto.academicPeriodId,
                academicYear: { institutionId },
              },
              select: { name: true },
            })
          : null,
        dto.studentId
          ? db.student.findFirst({
              where: { id: dto.studentId, user: { institutionId } },
              select: {
                registrationNumber: true,
                user: { select: { name: true, socialName: true } },
              },
            })
          : null,
        dto.teacherId
          ? db.teacher.findFirst({
              where: { id: dto.teacherId, user: { institutionId } },
              select: { user: { select: { name: true, socialName: true } } },
            })
          : null,
      ]);

    const labels = [
      ['Município', institution?.name],
      ['Escola/anexo', unit?.displayName || unit?.name],
      ['Ano letivo', academicYear?.name],
      ['Período', period?.name],
      ['Turma', classEntity?.name],
      ['Disciplina', subject?.name],
      [
        'Aluno',
        student
          ? `${student.user.socialName || student.user.name}${student.registrationNumber ? ` • Matrícula ${student.registrationNumber}` : ''}`
          : undefined,
      ],
      ['Professor', teacher?.user.socialName || teacher?.user.name],
      ['Nível de ensino', dto.educationLevel],
      ['Data inicial', dto.startDate ? dateLabel(dto.startDate) : undefined],
      ['Data final', dto.endDate ? dateLabel(dto.endDate) : undefined],
      ['Mês de referência', dto.month],
    ]
      .filter((item): item is [string, string] => Boolean(item[1]))
      .map(([label, value]) => ({ label, value }));

    const reports: CatalogPdfReport[] = [];
    for (let index = 0; index < reportIds.length; index += 4) {
      const batch = await Promise.all(
        reportIds.slice(index, index + 4).map(async (reportId) => {
          const result = await this.getReport(reportId, dto, actor, true);
          const columns = result.rows.length ? Object.keys(result.rows[0]) : [];
          return {
            number: result.report?.number ?? 0,
            title: result.report?.title ?? reportId,
            category: result.report?.category ?? '',
            description: result.report?.description ?? '',
            columns: columns.map((key) => ({
              key,
              label: this.pdfColumnLabel(key),
              className: this.pdfColumnClass(key),
            })),
            rows: result.rows.map((row) =>
              columns.map((key) => this.pdfValue(row[key])),
            ),
            summary: Object.entries(result.summary).map(([label, value]) => ({
              label: this.pdfColumnLabel(label),
              value: this.pdfValue(value),
            })),
            observations: result.observations,
            truncated: Boolean(result.pagination.truncated),
          };
        }),
      );
      reports.push(...batch);
    }

    const orientation = dto.orientation === 'portrait' ? 'portrait' : 'landscape';
    const primaryColor = this.pdfColor(institution?.brandPrimaryColor, '#258a4a');
    const secondaryColor = this.pdfColor(
      institution?.brandSecondaryColor,
      '#176f67',
    );
    const html = this.loadCatalogPdfTemplate()({
      title: 'Relatórios selecionados',
      institutionName: institution?.name || 'Instituição de ensino',
      logoUrl:
        institution?.logo ||
        'https://grafoseducacional.com.br/logo-grafos.png',
      semedLogoUrl: institution?.semedLogo || '',
      primaryColor,
      secondaryColor,
      orientation,
      generatedAt: new Date().toLocaleString('pt-BR', {
        timeZone: 'America/Fortaleza',
      }),
      filters: labels,
      reports,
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
          displayHeaderFooter: true,
          headerTemplate: '<div></div>',
          footerTemplate:
            '<div style="width:100%;padding:0 12mm;color:#667085;font:7px Arial;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
          margin: {
            top: '12mm',
            right: '12mm',
            bottom: '16mm',
            left: '12mm',
          },
        }),
      );
    } finally {
      await browser.close();
    }
  }

  private pdfValue(value: unknown): string {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
    if (value instanceof Date) return dateLabel(value);
    if (typeof value === 'string') {
      const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);
      if (match) return `${match[3]}/${match[2]}/${match[1]}`;
    }
    if (Array.isArray(value)) return value.map((item) => this.pdfValue(item)).join('; ');
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  private pdfColumnLabel(key: string) {
    const labels: Record<string, string> = {
      anoLetivo: 'Ano letivo',
      chamadasRegistradas: 'Chamadas registradas',
      codigoInepEscola: 'Código INEP da escola',
      codigoMatricula: 'Código da matrícula',
      dataMatricula: 'Data da matrícula',
      dataNascimento: 'Data de nascimento',
      frequenciaPercentual: 'Frequência (%)',
      ultimaChamadaRegistrada: 'Última chamada registrada',
      statusLeiaute: 'Situação do leiaute',
      situacaoDoVinculo: 'Situação do vínculo',
      resultadoFinal: 'Resultado final',
      notaFinal: 'Nota final',
      nomeSocial: 'Nome social',
      necessidadesEspeciais: 'Necessidades especiais',
      transporteEscolar: 'Transporte escolar',
      outraMatricula: 'Outra matrícula',
      aulasRegistradas: 'Aulas registradas',
      presencas: 'Presenças',
      ausencias: 'Ausências',
      justificadas: 'Justificadas',
      nis: 'NIS',
      perfil: 'Perfil',
    };
    return labels[key] || key.replace(/([A-Z])/g, ' $1').trim();
  }

  private pdfColumnClass(key: string) {
    const normalized = key
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (normalized.includes('aluno') || normalized.includes('student')) {
      return 'student-col';
    }
    if (/^(?:va|av)[1-4]$/.test(normalized)) {
      return 'assessment-col';
    }
    return '';
  }

  private pdfColor(value: unknown, fallback: string) {
    return typeof value === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)
      ? value
      : fallback;
  }

  private loadCatalogPdfTemplate(): HandlebarsTemplateDelegate {
    const candidates = [
      path.join(__dirname, '..', 'templates', 'catalog-reports.hbs'),
      path.join(__dirname, '..', '..', 'templates', 'catalog-reports.hbs'),
      path.join(process.cwd(), 'src', 'templates', 'catalog-reports.hbs'),
    ];
    const templatePath = candidates.find((candidate) => fs.existsSync(candidate));
    if (!templatePath) {
      throw new Error('O modelo PDF do catálogo não foi incluído na compilação.');
    }
    return Handlebars.compile(fs.readFileSync(templatePath, 'utf-8'));
  }

  listReports(actor: Actor) {
    return getAvailableReports(actor.role);
  }

  private async resolveScope(actor: Actor, query: ReportCatalogQueryDto) {
    const db = this.prisma as any;
    const global = GLOBAL_ROLES.includes(actor.role);
    const institutionId = global ? query.institutionId : actor.institutionId;
    if (!institutionId) {
      throw new BadRequestException(
        'Selecione um município para consultar os relatórios.',
      );
    }
    if (
      !global &&
      query.institutionId &&
      query.institutionId !== institutionId
    ) {
      throw new ForbiddenException(
        'O relatório está fora do município do seu perfil.',
      );
    }

    let unitIds: string[] | undefined;
    if (UNIT_ROLES.includes(actor.role)) {
      const assigned = await db.institutionUnit.findMany({
        where: {
          institutionId,
          OR: [
            { directorUserId: actor.userId },
            { userUnits: { some: { userId: actor.userId, isActive: true } } },
          ],
        },
        select: { id: true },
      });
      const assignedUnitIds = assigned.map((item: { id: string }) => item.id);
      unitIds = assignedUnitIds;
      if (!assignedUnitIds.length) {
        throw new ForbiddenException(
          'Nenhuma escola ou anexo está vinculado ao seu perfil.',
        );
      }
      if (
        query.institutionUnitId &&
        !assignedUnitIds.includes(query.institutionUnitId)
      ) {
        throw new ForbiddenException(
          'A escola selecionada está fora do seu escopo.',
        );
      }
    }

    if (
      query.institutionUnitId &&
      !unitIds?.includes(query.institutionUnitId)
    ) {
      const unit = await db.institutionUnit.findFirst({
        where: { id: query.institutionUnitId, institutionId },
        select: { id: true },
      });
      if (!unit)
        throw new BadRequestException(
          'A escola selecionada não pertence ao município.',
        );
    }

    const selectedUnitIds = query.institutionUnitId
      ? [query.institutionUnitId]
      : unitIds;
    const classScopeConditions: Record<string, any>[] = [];
    if (actor.role === UserRole.TEACHER) {
      classScopeConditions.push({
        subjects: {
          some: { teacherId: actor.teacherId || '__missing_teacher__' },
        },
      });
    }
    if (query.subjectId) {
      classScopeConditions.push({
        subjects: { some: { subjectId: query.subjectId } },
      });
    }
    if (query.studentId) {
      classScopeConditions.push({
        enrollments: { some: { studentId: query.studentId } },
      });
    }
    const classWhere: Record<string, any> = {
      institutionId,
      ...(query.classId ? { id: query.classId } : {}),
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      ...(selectedUnitIds
        ? { academicYear: { unitId: { in: selectedUnitIds } } }
        : {}),
      isActive: true,
      ...(query.educationLevel
        ? { course: { level: query.educationLevel } }
        : {}),
      ...(classScopeConditions.length ? { AND: classScopeConditions } : {}),
    };
    return { institutionId, classWhere, selectedUnitIds, global };
  }

  private page(query: ReportCatalogQueryDto, exportAll: boolean) {
    const page = exportAll ? 1 : Math.max(1, query.page ?? 1);
    const pageSize = exportAll
      ? EXPORT_LIMIT
      : Math.min(PAGE_SIZE, Math.max(1, query.pageSize ?? PAGE_SIZE));
    return {
      page,
      pageSize,
      skip: exportAll ? 0 : (page - 1) * pageSize,
      take: pageSize,
    };
  }

  private response(
    reportId: string,
    allRows: Array<Record<string, unknown>>,
    query: ReportCatalogQueryDto,
    exportAll: boolean,
    notes: string[] = [],
    summary: Record<string, unknown> = {},
    totalItems = allRows.length,
    rowsArePage = false,
  ) {
    const { page, pageSize, skip, take } = this.page(query, exportAll);
    const rows = rowsArePage ? allRows : allRows.slice(skip, skip + take);
    return {
      report: REPORT_CATALOG.find((item) => item.id === reportId),
      summary,
      rows,
      observations: notes,
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / pageSize),
        exportedAll: exportAll && totalItems <= EXPORT_LIMIT,
        truncated: exportAll && totalItems > EXPORT_LIMIT,
      },
    };
  }

  private dateFilter(query: ReportCatalogQueryDto) {
    if (query.startDate || query.endDate) {
      return {
        ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
        ...(query.endDate
          ? { lte: new Date(`${query.endDate}T23:59:59.999Z`) }
          : {}),
      };
    }
    if (query.month) {
      const [year, month] = query.month.split('-').map(Number);
      return {
        gte: new Date(Date.UTC(year, month - 1, 1)),
        lte: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
      };
    }
    return undefined;
  }

  private periodFilter(query: ReportCatalogQueryDto) {
    // The class scope already applies academicYearId. Keeping this filter to an
    // explicitly selected period also preserves attendance rows whose legacy
    // academicPeriodId is null.
    return query.academicPeriodId
      ? { academicPeriodId: query.academicPeriodId }
      : {};
  }

  private requireStudent(query: ReportCatalogQueryDto) {
    if (!query.studentId) {
      throw new BadRequestException(
        'Selecione um aluno nos filtros para emitir este relatório.',
      );
    }
  }

  private async studentOrFail(
    studentId: string,
    institutionId: string,
    classWhere: any,
  ) {
    const student = await (this.prisma as any).student.findFirst({
      where: {
        id: studentId,
        user: { institutionId },
        classEnrollments: { some: { class: classWhere } },
      },
      include: {
        user: true,
        parents: { include: { parent: { include: { user: true } } } },
        classEnrollments: {
          where: { class: classWhere },
          include: {
            class: {
              include: {
                course: true,
                academicYear: { include: { unit: true } },
              },
            },
          },
        },
      },
    });
    if (!student)
      throw new NotFoundException(
        'Aluno não encontrado no escopo selecionado.',
      );
    return student;
  }

  async getReport(
    reportId: string,
    query: ReportCatalogQueryDto,
    actor: Actor,
    exportAll = false,
  ) {
    const report = REPORT_CATALOG.find((item) => item.id === reportId);
    if (!report)
      throw new NotFoundException('Tipo de relatório não encontrado.');
    if (!(report.roles as readonly UserRole[]).includes(actor.role)) {
      throw new ForbiddenException(
        'Seu perfil não pode emitir este relatório.',
      );
    }
    if (actor.role === UserRole.TEACHER && !actor.teacherId) {
      throw new ForbiddenException('Perfil de professor não encontrado.');
    }
    const { institutionId, classWhere, selectedUnitIds } =
      await this.resolveScope(actor, query);
    const db = this.prisma as any;
    let dateRange = this.dateFilter(query);
    if (query.startDate && query.endDate && query.startDate > query.endDate) {
      throw new BadRequestException(
        'A data inicial não pode ser posterior à data final.',
      );
    }
    if (query.academicPeriodId) {
      const academicPeriod = await db.academicPeriod.findFirst({
        where: {
          id: query.academicPeriodId,
          academicYear: {
            institutionId,
            ...(query.academicYearId ? { id: query.academicYearId } : {}),
            ...(selectedUnitIds ? { unitId: { in: selectedUnitIds } } : {}),
          },
        },
        select: { startDate: true, endDate: true },
      });
      if (!academicPeriod) {
        throw new BadRequestException(
          'O período selecionado não pertence ao município, ano ou unidade escolhidos.',
        );
      }
      const periodStart = new Date(academicPeriod.startDate).getTime();
      const periodEnd = new Date(academicPeriod.endDate).getTime();
      const requestedStart = dateRange?.gte
        ? new Date(dateRange.gte).getTime()
        : periodStart;
      const requestedEnd = dateRange?.lte
        ? new Date(dateRange.lte).getTime()
        : periodEnd;
      dateRange = {
        gte: new Date(Math.max(periodStart, requestedStart)),
        lte: new Date(Math.min(periodEnd, requestedEnd)),
      };
    }
    const attendanceWhere = {
      class: classWhere,
      ...this.periodFilter(query),
      ...(dateRange ? { date: dateRange } : {}),
      ...(actor.role === UserRole.TEACHER
        ? { teacherId: actor.teacherId }
        : {}),
    };
    const gradeWhere = {
      classSubject: { class: classWhere },
      ...this.periodFilter(query),
      ...(actor.role === UserRole.TEACHER
        ? { teacherId: actor.teacherId }
        : {}),
      ...(query.teacherId && actor.role !== UserRole.TEACHER
        ? { teacherId: query.teacherId }
        : {}),
      ...(query.subjectId
        ? { classSubject: { class: classWhere, subjectId: query.subjectId } }
        : {}),
    };
    const teacherAttendanceWhere = {
      class: classWhere,
      ...(dateRange ? { date: dateRange } : {}),
      ...(actor.role === UserRole.TEACHER
        ? { teacherId: actor.teacherId }
        : {}),
    };
    const page = this.page(query, exportAll);
    let rows: Array<Record<string, unknown>> = [];
    let summary: Record<string, unknown> = {};
    const observations: string[] = [...report.observations];
    let totalItems: number | undefined;
    let rowsArePage = false;

    if (reportId === 'educacenso' && !query.academicYearId) {
      throw new BadRequestException(
        'Selecione o ano letivo para gerar a base de conferência Educacenso.',
      );
    }
    if (
      reportId === 'sistema-presenca' &&
      !query.academicYearId &&
      !query.academicPeriodId &&
      !query.month &&
      !query.startDate &&
      !query.endDate
    ) {
      throw new BadRequestException(
        'Selecione um ano, período ou intervalo para consolidar a frequência.',
      );
    }

    switch (reportId as ReportCatalogId) {
      case 'network-overview': {
        const classes = await db.class.findMany({
          where: classWhere,
          include: {
            course: { select: { name: true } },
            academicYear: {
              include: {
                unit: { select: { id: true, name: true, displayName: true } },
              },
            },
            _count: {
              select: {
                enrollments: { where: { isActive: true } },
                subjects: true,
              },
            },
          },
        });
        const unitMap = new Map<string, any>();
        for (const item of classes) {
          const unit = item.academicYear?.unit;
          const key = unit?.id ?? 'sem-unidade';
          const current = unitMap.get(key) ?? {
            unidade: unit?.displayName || unit?.name || 'Sem unidade vinculada',
            turmas: 0,
            alunosMatriculados: 0,
            disciplinasOfertadas: 0,
            vagasCadastradas: 0,
          };
          current.turmas += 1;
          current.alunosMatriculados += item._count.enrollments;
          current.disciplinasOfertadas += item._count.subjects;
          current.vagasCadastradas += item.maxStudents ?? 0;
          unitMap.set(key, current);
        }
        rows = [...unitMap.values()].map((item) => ({
          ...item,
          vagasDisponiveis: Math.max(
            0,
            item.vagasCadastradas - item.alunosMatriculados,
          ),
          ocupacaoPercentual: item.vagasCadastradas
            ? Math.round(
                (item.alunosMatriculados / item.vagasCadastradas) * 10000,
              ) / 100
            : null,
        }));
        const directorUnits = await db.institutionUnit.findMany({
          where: {
            institutionId,
            ...(selectedUnitIds ? { id: { in: selectedUnitIds } } : {}),
            directorUserId: { not: null },
          },
          select: { directorUserId: true },
        });
        const directorUserIds = [
          ...new Set(
            directorUnits
              .map((unit: any) => unit.directorUserId)
              .filter(Boolean),
          ),
        ];
        const directorWhere = {
          institutionId,
          role: UserRole.DIRECTOR,
          ...(selectedUnitIds
            ? {
                OR: [
                  {
                    userUnits: {
                      some: {
                        unitId: { in: selectedUnitIds },
                        isActive: true,
                      },
                    },
                  },
                  ...(directorUserIds.length
                    ? [{ id: { in: directorUserIds } }]
                    : []),
                ],
              }
            : {}),
        };
        const [students, teachers, directors, coordinators] = await Promise.all(
          [
            db.student.count({
              where: {
                classEnrollments: {
                  some: { class: classWhere, isActive: true },
                },
              },
            }),
            db.teacher.count({
              where: { classSubjects: { some: { class: classWhere } } },
            }),
            db.user.count({ where: directorWhere }),
            db.user.count({
              where: {
                institutionId,
                role: UserRole.COORDINATOR,
                ...(selectedUnitIds
                  ? {
                      userUnits: {
                        some: {
                          unitId: { in: selectedUnitIds },
                          isActive: true,
                        },
                      },
                    }
                  : {}),
              },
            }),
          ],
        );
        summary = {
          alunos: students,
          professores: teachers,
          turmas: classes.length,
          diretores: directors,
          coordenadores: coordinators,
        };
        break;
      }
      case 'enrollments': {
        const where = { class: classWhere };
        const [enrollments, total] = await Promise.all([
          db.classEnrollment.findMany({
            where,
            include: {
              student: { include: { user: true } },
              class: {
                include: {
                  course: true,
                  academicYear: { include: { unit: true } },
                },
              },
            },
            orderBy: [
              { class: { name: 'asc' } },
              { student: { user: { lastName: 'asc' } } },
            ],
            skip: exportAll ? 0 : page.skip,
            take: exportAll ? EXPORT_LIMIT : page.take,
          }),
          db.classEnrollment.count({ where }),
        ]);
        rows = enrollments.map((item: any) => ({
          aluno: item.student.user.socialName || item.student.user.name,
          matricula: item.student.registrationNumber,
          turma: item.class.name,
          unidade:
            item.class.academicYear.unit?.displayName ||
            item.class.academicYear.unit?.name ||
            'Rede',
          anoLetivo: item.class.academicYear.name,
          situacao: enrollmentLabel(item.status),
          dataMatricula: item.enrollmentDate,
          ativo: item.isActive,
        }));
        summary = { total };
        totalItems = total;
        rowsArePage = true;
        break;
      }
      case 'staff': {
        const directedUnits = selectedUnitIds?.length
          ? await db.institutionUnit.findMany({
              where: {
                id: { in: selectedUnitIds },
                directorUserId: { not: null },
              },
              select: { directorUserId: true, name: true, displayName: true },
            })
          : [];
        const where = {
          institutionId,
          role: {
            in: [
              UserRole.TEACHER,
              UserRole.DIRECTOR,
              UserRole.COORDINATOR,
              UserRole.INSTITUTION_ADMIN,
            ],
          },
          ...(actor.role === UserRole.TEACHER ? { id: actor.userId } : {}),
          ...(query.teacherId
            ? { teacherProfile: { id: query.teacherId } }
            : {}),
          ...(actor.role === UserRole.TEACHER
            ? {}
            : {
                OR: [
                  {
                    role: {
                      in: [UserRole.COORDINATOR, UserRole.INSTITUTION_ADMIN],
                    },
                    ...(selectedUnitIds
                      ? {
                          userUnits: {
                            some: {
                              unitId: { in: selectedUnitIds },
                              isActive: true,
                            },
                          },
                        }
                      : {}),
                  },
                  ...(directedUnits.length
                    ? [
                        {
                          id: {
                            in: directedUnits.map(
                              (item: any) => item.directorUserId,
                            ),
                          },
                        },
                      ]
                    : []),
                  {
                    teacherProfile: {
                      classSubjects: { some: { class: classWhere } },
                    },
                  },
                ],
              }),
        };
        const [users, total] = await Promise.all([
          db.user.findMany({
            where,
            include: {
              teacherProfile: {
                include: {
                  classSubjects: {
                    where: { class: classWhere },
                    include: { class: true, subject: true },
                  },
                },
              },
              userUnits: { include: { unit: true } },
            },
            orderBy: [{ role: 'asc' }, { lastName: 'asc' }],
            skip: exportAll ? 0 : page.skip,
            take: exportAll ? EXPORT_LIMIT : page.take,
          }),
          db.user.count({ where }),
        ]);
        const teacherIds = users
          .map((user: any) => user.teacherProfile?.id)
          .filter(Boolean);
        const teacherCalls = teacherIds.length
          ? await db.teacherAttendance.groupBy({
              by: ['teacherId'],
              where: {
                ...teacherAttendanceWhere,
                teacherId: { in: teacherIds },
              },
              _count: { _all: true },
              _max: { date: true },
            })
          : [];
        const callsByTeacher = new Map<string, any>(
          teacherCalls.map((item: any) => [item.teacherId, item]),
        );
        rows = users.map((user: any) => ({
          profissional: user.name,
          perfil: roleLabel(user.role),
          ativo: user.isActive,
          registro: user.teacherProfile?.registrationNumber || '—',
          formação: user.teacherProfile?.degree || 'Não cadastrada',
          especialidade:
            user.teacherProfile?.specialization || 'Não cadastrada',
          unidades:
            [
              ...user.userUnits.map(
                (link: any) => link.unit.displayName || link.unit.name,
              ),
              ...directedUnits
                .filter((unit: any) => unit.directorUserId === user.id)
                .map((unit: any) => unit.displayName || unit.name),
            ].join(', ') || 'Vínculo não cadastrado',
          turmasDisciplinas:
            user.teacherProfile?.classSubjects
              .map((link: any) => `${link.class.name} — ${link.subject.name}`)
              .join('; ') || '—',
          chamadasRegistradas:
            callsByTeacher.get(user.teacherProfile?.id)?._count._all ?? 0,
          últimaChamadaRegistrada:
            callsByTeacher.get(user.teacherProfile?.id)?._max.date ?? '—',
        }));
        totalItems = total;
        rowsArePage = true;
        break;
      }
      case 'school-flow': {
        const groups = await db.classEnrollment.groupBy({
          by: ['status'],
          where: { class: classWhere },
          _count: { _all: true },
        });
        rows = groups.map((group: any) => ({
          situacao: enrollmentLabel(group.status),
          matriculas: group._count._all,
        }));
        summary = Object.fromEntries(
          rows.map((item: any) => [String(item.situacao), item.matriculas]),
        );
        break;
      }
      case 'students-at-risk': {
        const students = await db.student.findMany({
          where: {
            ...(query.studentId ? { id: query.studentId } : {}),
            classEnrollments: { some: { class: classWhere, isActive: true } },
          },
          include: {
            user: true,
            classEnrollments: {
              where: { class: classWhere, isActive: true },
              include: { class: true },
            },
          },
          orderBy: [
            { user: { lastName: 'asc' } },
            { user: { firstName: 'asc' } },
          ],
        });
        const studentIds = students.map((student: any) => student.id);
        const [attendances, grades, institution] = await Promise.all([
          studentIds.length
            ? db.attendance.groupBy({
                by: ['studentId', 'status'],
                where: { ...attendanceWhere, studentId: { in: studentIds } },
                _count: { _all: true },
              })
            : [],
          studentIds.length
            ? db.grade.findMany({
                where: {
                  ...gradeWhere,
                  studentId: { in: studentIds },
                  status: 'PUBLISHED',
                },
                select: {
                  studentId: true,
                  classSubjectId: true,
                  academicPeriodId: true,
                  examType: true,
                  value: true,
                  weight: true,
                  assessmentKind: true,
                  replacesSlot: true,
                },
              })
            : [],
          db.institution.findUnique({
            where: { id: institutionId },
            select: { academicSettings: true },
          }),
        ]);
        const settings =
          institution?.academicSettings &&
          typeof institution.academicSettings === 'object'
            ? (institution.academicSettings as Record<string, unknown>)
            : {};
        const minimumAttendance = Number(settings.minimumAttendance ?? 75);
        const passingGrade = Number(settings.passingGrade ?? 6);
        const attendanceByStudent = new Map<string, any[]>();
        for (const group of attendances) {
          const studentGroups = attendanceByStudent.get(group.studentId) || [];
          studentGroups.push(group);
          attendanceByStudent.set(group.studentId, studentGroups);
        }
        const gradesByStudent = new Map<string, any[]>();
        for (const grade of grades) {
          const studentGrades = gradesByStudent.get(grade.studentId) || [];
          studentGrades.push(grade);
          gradesByStudent.set(grade.studentId, studentGrades);
        }
        rows = students
          .map((student: any) => {
            const studentAttendance = attendanceByStudent.get(student.id) || [];
            const attendanceCounts = Object.fromEntries(
              studentAttendance.map((item: any) => [
                item.status,
                item._count._all,
              ]),
            ) as Record<string, number>;
            const eligible =
              (attendanceCounts.PRESENT || 0) +
              (attendanceCounts.ABSENT || 0) +
              (attendanceCounts.LATE || 0);
            const present =
              (attendanceCounts.PRESENT || 0) + (attendanceCounts.LATE || 0);
            const rate = eligible ? (present / eligible) * 100 : null;
            const studentGrades = gradesByStudent.get(student.id) || [];
            const groupMap = new Map<string, any[]>();
            for (const grade of studentGrades) {
              const key = `${grade.classSubjectId}:${grade.academicPeriodId}`;
              const group = groupMap.get(key) || [];
              group.push(grade);
              groupMap.set(key, group);
            }
            const averages = [...groupMap.values()]
              .map((group) =>
                calculateGradeAverage(effectiveRegularGrades(group)),
              )
              .filter((value): value is number => value !== null);
            const avg = averages.length
              ? averages.reduce((sum, value) => sum + value, 0) /
                averages.length
              : null;
            const riskCauses = [
              rate !== null && rate < minimumAttendance
                ? `Frequência abaixo do mínimo de ${minimumAttendance}%`
                : '',
              avg !== null && avg < passingGrade
                ? `Média abaixo do mínimo de ${passingGrade}`
                : '',
            ].filter(Boolean);
            const warning =
              rate !== null && rate >= minimumAttendance && rate < 90;
            const causes = [
              ...riskCauses,
              ...(warning
                ? ['Alerta preventivo: frequência abaixo de 90%']
                : []),
            ];
            return {
              aluno: student.user.socialName || student.user.name,
              matricula: student.registrationNumber,
              turma: student.classEnrollments
                .map((link: any) => link.class.name)
                .join(', '),
              frequenciaPercentual:
                rate === null
                  ? 'Sem registros no período'
                  : Math.round(rate * 100) / 100,
              mediaParcial:
                avg === null
                  ? 'Sem notas publicadas'
                  : Math.round(avg * 100) / 100,
              classificacao: riskCauses.length
                ? 'Risco'
                : warning
                  ? 'Alerta preventivo'
                  : '—',
              sinal: causes.join('; ') || 'Sem alerta pelos dados disponíveis',
            };
          })
          .filter(
            (item: any) => item.sinal !== 'Sem alerta pelos dados disponíveis',
          );
        summary = {
          alunosComSinalDeRisco: rows.filter(
            (item: any) => item.classificacao === 'Risco',
          ).length,
          alertasPreventivos: rows.filter(
            (item: any) => item.classificacao === 'Alerta preventivo',
          ).length,
          parametros: `Mínimo configurado: frequência ${minimumAttendance}% e média ${passingGrade}; alerta preventivo de frequência abaixo de 90%`,
        };
        break;
      }
      case 'diary-pending': {
        const links = await db.classSubject.findMany({
          where: { class: classWhere },
          include: {
            class: { include: { academicYear: { include: { unit: true } } } },
            subject: true,
            teacher: { include: { user: true } },
            _count: {
              select: {
                schedules: true,
                lessonContents: true,
                lessonPlans: true,
                teacherAttendances: true,
                grades: true,
              },
            },
            lessonPlans: {
              where: query.academicYearId
                ? { academicYearId: query.academicYearId }
                : {},
              select: { status: true },
            },
          },
        });
        rows = links.map((link: any) => ({
          turma: link.class.name,
          disciplina: link.subject.name,
          professor: link.teacher?.user.name || 'Sem professor vinculado',
          aulasNaGrade: link._count.schedules,
          conteudosRegistrados: link._count.lessonContents,
          chamadasRegistradas: link._count.teacherAttendances,
          avaliacoesLancadas: link._count.grades,
          planos:
            link.lessonPlans
              .map((item: any) => lessonPlanStatusLabel(item.status))
              .join(', ') || 'Sem plano no ano selecionado',
          situacao:
            link._count.lessonContents === 0
              ? 'Sem conteúdo lançado'
              : 'Com registros de conteúdo',
        }));
        summary = { turmasDisciplinas: links.length };
        break;
      }
      case 'class-diary': {
        const queryLimit = exportAll ? EXPORT_LIMIT : page.skip + page.take;
        if (!query.classId && actor.role === UserRole.TEACHER) {
          observations.push('Selecione uma turma para ver o diário detalhado.');
        }
        const contentsWhere = {
          classSubject: {
            class: classWhere,
            ...(query.subjectId ? { subjectId: query.subjectId } : {}),
          },
          ...(actor.role === UserRole.TEACHER
            ? { teacherId: actor.teacherId }
            : {}),
          ...(dateRange ? { date: dateRange } : {}),
        };
        const [contents, calls, contentCount, callCount] = await Promise.all([
          db.lessonContent.findMany({
            where: contentsWhere,
            include: {
              classSubject: { include: { class: true, subject: true } },
              teacher: { include: { user: true } },
            },
            orderBy: { date: 'desc' },
            take: queryLimit,
          }),
          db.teacherAttendance.findMany({
            where: {
              ...teacherAttendanceWhere,
              ...(query.subjectId
                ? { classSubject: { subjectId: query.subjectId } }
                : {}),
            },
            include: {
              classSubject: { include: { class: true, subject: true } },
              teacher: { include: { user: true } },
            },
            orderBy: { date: 'desc' },
            take: queryLimit,
          }),
          db.lessonContent.count({ where: contentsWhere }),
          db.teacherAttendance.count({
            where: {
              ...teacherAttendanceWhere,
              ...(query.subjectId
                ? { classSubject: { subjectId: query.subjectId } }
                : {}),
            },
          }),
        ]);
        rows = [
          ...contents.map((item: any) => ({
            data: item.date,
            tipo: 'Conteúdo ministrado',
            turma: item.classSubject.class.name,
            disciplina: item.classSubject.subject.name,
            professor: item.teacher.user.name,
            registro: item.title,
            detalhe: item.description,
          })),
          ...calls.map((item: any) => ({
            data: item.date,
            tipo: 'Chamada registrada',
            turma: item.classSubject.class.name,
            disciplina: item.classSubject.subject.name,
            professor: item.teacher.user.name,
            registro: 'Chamada da turma',
            detalhe:
              'Registro de chamada no sistema; não comprova presença física.',
          })),
        ].sort(
          (a: any, b: any) =>
            new Date(String(b.data)).getTime() -
            new Date(String(a.data)).getTime(),
        );
        totalItems = contentCount + callCount;
        break;
      }
      case 'student-record': {
        this.requireStudent(query);
        const student = await this.studentOrFail(
          query.studentId!,
          institutionId,
          classWhere,
        );
        const unitTeacherIds = UNIT_ROLES.includes(actor.role)
          ? await db.classSubject.findMany({
              where: { class: classWhere, teacherId: { not: null } },
              select: { teacherId: true },
              distinct: ['teacherId'],
            })
          : [];
        const [grades, attendances, observationsForStudent] = await Promise.all(
          [
            db.grade.findMany({
              where: { studentId: student.id, ...gradeWhere },
              include: {
                classSubject: { include: { class: true, subject: true } },
                academicPeriod: { include: { academicYear: true } },
              },
              orderBy: { createdAt: 'desc' },
            }),
            db.attendance.findMany({
              where: { studentId: student.id, ...attendanceWhere },
              include: { classSubject: { include: { subject: true } } },
              orderBy: { date: 'desc' },
            }),
            db.studentObservation.findMany({
              where: {
                studentId: student.id,
                ...(actor.role === UserRole.TEACHER
                  ? { teacherId: actor.teacherId }
                  : UNIT_ROLES.includes(actor.role)
                    ? {
                        teacherId: {
                          in: unitTeacherIds.map((link: any) => link.teacherId),
                        },
                        ...(actor.role === UserRole.DIRECTOR
                          ? { isPrivate: false }
                          : {}),
                      }
                    : actor.role === UserRole.INSTITUTION_ADMIN
                      ? { isPrivate: false }
                      : {}),
              },
              orderBy: { date: 'desc' },
            }),
          ],
        );
        rows = [
          {
            seção: 'Cadastro',
            campo: 'Nome',
            valor: student.user.socialName || student.user.name,
          },
          {
            seção: 'Cadastro',
            campo: 'Matrícula',
            valor: student.registrationNumber,
          },
          {
            seção: 'Cadastro',
            campo: 'Nascimento',
            valor: student.user.birthDate,
          },
          ...student.classEnrollments.map((link: any) => ({
            seção: 'Matrícula',
            campo: link.class.name,
            valor: enrollmentLabel(link.status),
          })),
          ...grades.map((item: any) => ({
            seção: 'Nota',
            campo: `${item.classSubject.subject.name} • ${item.academicPeriod.name}`,
            valor: item.value,
            status: item.status,
          })),
          ...attendances.map((item: any) => ({
            seção: 'Frequência',
            campo: `${item.classSubject.subject.name} • ${dateLabel(item.date)}`,
            valor: attendanceLabel(item.status),
          })),
          ...observationsForStudent.map((item: any) => ({
            seção: 'Observação',
            campo: item.title,
            valor: item.description,
          })),
        ];
        summary = {
          aluno: student.user.socialName || student.user.name,
          matricula: student.registrationNumber,
        };
        break;
      }
      case 'enrollment-certificate': {
        this.requireStudent(query);
        const student = await this.studentOrFail(
          query.studentId!,
          institutionId,
          classWhere,
        );
        const enrollment =
          student.classEnrollments.find((item: any) => item.isActive) ||
          student.classEnrollments[0];
        if (!enrollment)
          throw new NotFoundException(
            'Não há matrícula no escopo selecionado.',
          );
        rows = [
          {
            aluno: student.user.socialName || student.user.name,
            nomeSocial: student.user.socialName || '—',
            cpf: student.user.cpf || 'Não cadastrado',
            matricula: student.registrationNumber,
            outraMatricula: student.enrollmentNumber || '—',
            dataNascimento: student.user.birthDate,
            sexo: genderLabel(student.user.gender),
            telefone:
              student.user.phone || student.user.whatsapp || 'Não cadastrado',
            email: student.user.email || 'Não cadastrado',
            endereco:
              [
                [student.user.address, student.user.numero]
                  .filter(Boolean)
                  .join(', '),
                student.user.complemento,
                student.user.bairro,
                [student.user.city, student.user.state]
                  .filter(Boolean)
                  .join(' - '),
                student.user.zipCode,
              ]
                .filter(Boolean)
                .join(' • ') || 'Não cadastrado',
            turma: enrollment.class.name,
            curso: enrollment.class.course.name,
            anoLetivo: enrollment.class.academicYear.name,
            turno: enrollment.class.shift || 'Não cadastrado',
            unidade:
              enrollment.class.academicYear.unit?.displayName ||
              enrollment.class.academicYear.unit?.name ||
              'Rede',
            situação: enrollmentLabel(enrollment.status),
            dataMatricula: enrollment.enrollmentDate,
            responsaveis:
              student.parents
                .map((item: any) =>
                  [
                    item.parent.user.socialName || item.parent.user.name,
                    item.relationship,
                    item.parent.user.phone || item.parent.user.whatsapp,
                  ]
                    .filter(Boolean)
                    .join(' • '),
                )
                .join('; ') || 'Não cadastrado',
            documento: 'PRÉVIA PARA CONFERÊNCIA E IMPRESSÃO',
          },
        ];
        summary = { aluno: student.user.socialName || student.user.name };
        break;
      }
      case 'attendance-list': {
        const enrollmentWhere = {
          class: classWhere,
          ...(query.studentId ? { studentId: query.studentId } : {}),
        };
        const attendanceWhereWithSubject = {
          ...attendanceWhere,
          ...(query.studentId ? { studentId: query.studentId } : {}),
          ...(query.subjectId
            ? { classSubject: { subjectId: query.subjectId } }
            : {}),
        };
        const [enrollments, totals, total, totalRecords] = await Promise.all([
          db.classEnrollment.findMany({
            where: enrollmentWhere,
            include: {
              student: { include: { user: true } },
              class: { select: { id: true, name: true } },
            },
            orderBy: [
              { class: { name: 'asc' } },
              { student: { user: { lastName: 'asc' } } },
            ],
            skip: exportAll ? 0 : page.skip,
            take: exportAll ? EXPORT_LIMIT : page.take,
          }),
          db.attendance.groupBy({
            by: ['status'],
            where: attendanceWhereWithSubject,
            _count: { _all: true },
          }),
          db.classEnrollment.count({ where: enrollmentWhere }),
          db.attendance.count({ where: attendanceWhereWithSubject }),
        ]);
        const studentIds = enrollments.map((item: any) => item.studentId);
        const classIds = enrollments.map((item: any) => item.classId);
        const studentGroups =
          studentIds.length && classIds.length
            ? await db.attendance.groupBy({
                by: ['studentId', 'classId', 'status'],
                where: {
                  ...attendanceWhereWithSubject,
                  studentId: { in: studentIds },
                  classId: { in: classIds },
                },
                _count: { _all: true },
              })
            : [];
        const countsByStudentClass = new Map<string, Record<string, number>>();
        for (const group of studentGroups) {
          const key = `${group.studentId}:${group.classId}`;
          const counts = countsByStudentClass.get(key) || {};
          counts[group.status] = group._count._all;
          countsByStudentClass.set(key, counts);
        }
        rows = enrollments.map((item: any) => {
          const counts =
            countsByStudentClass.get(`${item.studentId}:${item.classId}`) || {};
          const presentes = counts.PRESENT || 0;
          const ausentes = counts.ABSENT || 0;
          const atrasados = counts.LATE || 0;
          const justificadas = counts.EXCUSED || 0;
          const aulasRegistradas =
            presentes + ausentes + atrasados + justificadas;
          return {
            aluno: item.student.user.socialName || item.student.user.name,
            matricula: item.student.registrationNumber,
            turma: item.class.name,
            aulasRegistradas,
            presencas: presentes,
            ausencias: ausentes,
            atrasos: atrasados,
            justificadas,
            frequenciaPercentual: aulasRegistradas
              ? Math.round(
                  ((presentes + atrasados) / aulasRegistradas) * 10000,
                ) / 100
              : 'Sem registros',
          };
        });
        const totalsByStatus = Object.fromEntries(
          totals.map((item: any) => [item.status, item._count._all]),
        ) as Record<string, number>;
        summary = {
          alunosListados: total,
          registrosDeAula: totalRecords,
          presencas: totalsByStatus.PRESENT || 0,
          ausencias: totalsByStatus.ABSENT || 0,
          atrasos: totalsByStatus.LATE || 0,
          justificadas: totalsByStatus.EXCUSED || 0,
        };
        totalItems = total;
        rowsArePage = true;
        break;
      }
      case 'declarations': {
        this.requireStudent(query);
        const student = await this.studentOrFail(
          query.studentId!,
          institutionId,
          classWhere,
        );
        const enrollment =
          student.classEnrollments.find((item: any) => item.isActive) ||
          student.classEnrollments[0];
        if (!enrollment)
          throw new NotFoundException(
            'Não há matrícula no escopo selecionado.',
          );
        const type = query.declarationType || 'enrollment';
        const studentName = student.user.socialName || student.user.name;
        let text = '';
        if (type === 'attendance') {
          const attendanceSummary = await db.attendance.groupBy({
            by: ['status'],
            where: {
              ...attendanceWhere,
              studentId: student.id,
              classId: enrollment.classId,
            },
            _count: { _all: true },
          });
          const counts = Object.fromEntries(
            attendanceSummary.map((item: any) => [
              item.status,
              item._count._all,
            ]),
          );
          text = `${studentName}, matrícula ${student.registrationNumber}, possui ${counts.PRESENT || 0} presença(s), ${counts.LATE || 0} atraso(s), ${counts.ABSENT || 0} falta(s) e ${counts.EXCUSED || 0} falta(s) justificada(s) registradas na turma ${enrollment.class.name} no período consultado.`;
        } else if (type === 'transfer') {
          const transfer = student.classEnrollments.find(
            (item: any) => item.status === 'TRANSFERRED',
          );
          if (!transfer)
            throw new BadRequestException(
              'Não existe vínculo com situação Transferido para emitir esta prévia.',
            );
          text = `A situação do vínculo de ${studentName}, matrícula ${student.registrationNumber}, está registrada como Transferido na turma ${transfer.class.name}.`;
        } else {
          text = `Declara-se, para fins de conferência, que ${studentName}, matrícula ${student.registrationNumber}, está vinculado(a) à turma ${enrollment.class.name} do curso ${enrollment.class.course.name} no ano letivo ${enrollment.class.academicYear.name}.`;
        }
        rows = [
          {
            tipo: type,
            aluno: studentName,
            matrícula: student.registrationNumber,
            declaração: text,
            assinatura: 'Espaço reservado para assinatura da unidade',
            situação: 'PRÉVIA — NÃO EMITIDA OFICIALMENTE',
          },
        ];
        break;
      }
      case 'report-card': {
        const grades = await db.grade.findMany({
          where: {
            ...gradeWhere,
            ...(query.studentId ? { studentId: query.studentId } : {}),
            status: 'PUBLISHED',
          },
          include: {
            student: { include: { user: true } },
            classSubject: { include: { class: true, subject: true } },
            academicPeriod: true,
          },
          orderBy: [
            { student: { user: { lastName: 'asc' } } },
            { classSubject: { subject: { name: 'asc' } } },
          ],
        });
        const attendanceGroups = grades.length
          ? await db.attendance.groupBy({
              by: ['studentId', 'classSubjectId', 'academicPeriodId', 'status'],
              where: {
                ...attendanceWhere,
                studentId: {
                  in: [...new Set(grades.map((item: any) => item.studentId))],
                },
              },
              _count: { _all: true },
            })
          : [];
        const attendanceByGroup = new Map<string, any[]>();
        for (const item of attendanceGroups) {
          const key = `${item.studentId}:${item.classSubjectId}:${item.academicPeriodId}`;
          const group = attendanceByGroup.get(key) || [];
          group.push(item);
          attendanceByGroup.set(key, group);
        }
        const grouped = new Map<string, any[]>();
        for (const grade of grades) {
          const key = [
            grade.studentId,
            grade.classSubjectId,
            grade.academicPeriodId,
          ].join(':');
          const bucket = grouped.get(key) || [];
          bucket.push(grade);
          grouped.set(key, bucket);
        }
        rows = [...grouped.values()].map((items) => {
          const first = items[0];
          const secondCalls = items.filter(
            (item) => item.assessmentKind === 'SECOND_CALL',
          );
          const regular = effectiveRegularGrades(items);
          const average = calculateGradeAverage(regular);
          const subjectAttendances =
            attendanceByGroup.get(
              `${first.studentId}:${first.classSubjectId}:${first.academicPeriodId}`,
            ) || [];
          const total = subjectAttendances
            .filter((item: any) => item.status !== 'EXCUSED')
            .reduce((sum: number, item: any) => sum + item._count._all, 0);
          const present = subjectAttendances
            .filter(
              (item: any) =>
                item.status === 'PRESENT' || item.status === 'LATE',
            )
            .reduce((sum: number, item: any) => sum + item._count._all, 0);
          return {
            aluno: first.student.user.socialName || first.student.user.name,
            turma: first.classSubject.class.name,
            disciplina: first.classSubject.subject.name,
            período: first.academicPeriod.name,
            va1:
              regular.find((item) => assessmentSlot(item.examType) === 'VA1')
                ?.value ?? '—',
            va2:
              regular.find((item) => assessmentSlot(item.examType) === 'VA2')
                ?.value ?? '—',
            va3:
              regular.find((item) => assessmentSlot(item.examType) === 'VA3')
                ?.value ?? '—',
            va4:
              regular.find((item) => assessmentSlot(item.examType) === 'VA4')
                ?.value ?? '—',
            segundaChamada:
              secondCalls
                .map(
                  (item) =>
                    `${assessmentSlot(item.replacesSlot) || 'VA'}: ${item.value}`,
                )
                .join('; ') || '—',
            média: average === null ? '—' : Math.round(average * 100) / 100,
            frequênciaPercentual: total
              ? Math.round((present / total) * 10000) / 100
              : 'Sem registros',
            recuperação:
              items.find((item) => item.assessmentKind === 'RECOVERY')?.value ??
              '—',
            final:
              items.find((item) => item.assessmentKind === 'FINAL')?.value ??
              '—',
          };
        });
        break;
      }
      case 'final-results': {
        const where = { class: classWhere };
        const [enrollments, total, finalStatusGroups] = await Promise.all([
          db.classEnrollment.findMany({
            where,
            include: {
              student: { include: { user: true } },
              class: { include: { course: true, academicYear: true } },
            },
            orderBy: [
              { class: { name: 'asc' } },
              { student: { user: { lastName: 'asc' } } },
            ],
            skip: exportAll ? 0 : page.skip,
            take: exportAll ? EXPORT_LIMIT : page.take,
          }),
          db.classEnrollment.count({ where }),
          db.classEnrollment.groupBy({
            by: ['status'],
            where,
            _count: { _all: true },
          }),
        ]);
        rows = enrollments.map((item: any) => ({
          aluno: item.student.user.socialName || item.student.user.name,
          matrícula: item.student.registrationNumber,
          turma: item.class.name,
          curso: item.class.course.name,
          anoLetivo: item.class.academicYear.name,
          situacaoDoVinculo: enrollmentLabel(item.status),
          resultadoFinal: enrollmentFinalResult(item.status),
          notaFinal: item.finalGrade ?? 'Não lançada',
        }));
        const finalCounts = Object.fromEntries(
          finalStatusGroups.map((item: any) => [item.status, item._count._all]),
        ) as Record<string, number>;
        summary = {
          registros: total,
          aprovados: finalCounts.APPROVED || 0,
          reprovados: finalCounts.FAILED || 0,
          pendentesDeFechamento: finalCounts.ENROLLED || 0,
          transferidos: finalCounts.TRANSFERRED || 0,
          abandonos: finalCounts.DROPPED_OUT || 0,
        };
        totalItems = total;
        rowsArePage = true;
        break;
      }
      case 'academic-history': {
        this.requireStudent(query);
        const student = await this.studentOrFail(
          query.studentId!,
          institutionId,
          {
            institutionId,
            ...(selectedUnitIds
              ? { academicYear: { unitId: { in: selectedUnitIds } } }
              : {}),
          },
        );
        const enrollments = await db.classEnrollment.findMany({
          where: {
            studentId: student.id,
            class: {
              institutionId,
              ...(selectedUnitIds
                ? { academicYear: { unitId: { in: selectedUnitIds } } }
                : {}),
            },
          },
          include: {
            class: {
              include: {
                course: true,
                academicYear: { include: { unit: true } },
              },
            },
          },
          orderBy: { class: { academicYear: { year: 'asc' } } },
        });
        const grades = await db.grade.findMany({
          where: {
            studentId: student.id,
            classSubject: {
              class: {
                institutionId,
                ...(selectedUnitIds
                  ? { academicYear: { unitId: { in: selectedUnitIds } } }
                  : {}),
              },
            },
            status: 'PUBLISHED',
          },
          include: {
            classSubject: { include: { class: true, subject: true } },
            academicPeriod: true,
          },
        });
        rows = enrollments.map((item: any) => {
          const yearGrades = grades.filter(
            (grade: any) =>
              grade.classSubject.class.academicYearId ===
              item.class.academicYearId,
          );
          const bySubject = new Map<string, any[]>();
          for (const grade of yearGrades) {
            const values = bySubject.get(grade.classSubject.subject.name) || [];
            values.push(grade);
            bySubject.set(grade.classSubject.subject.name, values);
          }
          const subjectSummary = [...bySubject.entries()]
            .map(([subject, values]) => {
              const effectiveRegular = effectiveRegularGrades(values);
              const average = calculateGradeAverage(effectiveRegular);
              return `${subject}: ${average === null ? '—' : Math.round(average * 100) / 100}`;
            })
            .join('; ');
          return {
            aluno: student.user.socialName || student.user.name,
            anoLetivo: item.class.academicYear.name,
            unidade:
              item.class.academicYear.unit?.displayName ||
              item.class.academicYear.unit?.name ||
              'Unidade não vinculada',
            curso: item.class.course.name,
            turma: item.class.name,
            situação: enrollmentLabel(item.status),
            notaFinal: item.finalGrade ?? '—',
            notasPublicadas: subjectSummary || 'Sem notas publicadas',
          };
        });
        break;
      }
      case 'educacenso': {
        const where = { isActive: true, class: classWhere };
        const [enrollments, total] = await Promise.all([
          db.classEnrollment.findMany({
            where,
            include: {
              student: {
                include: {
                  user: true,
                  healthRecord: true,
                  transportation: true,
                },
              },
              class: {
                include: {
                  course: true,
                  academicYear: { include: { unit: true } },
                },
              },
            },
            orderBy: [
              { student: { user: { lastName: 'asc' } } },
              { student: { user: { firstName: 'asc' } } },
            ],
            skip: exportAll ? 0 : page.skip,
            take: exportAll ? EXPORT_LIMIT : page.take,
          }),
          db.classEnrollment.count({ where }),
        ]);
        rows = enrollments.map((enrollment: any) => ({
          nome: enrollment.student.user.name,
          nomeSocial: enrollment.student.user.socialName || '',
          cpf: enrollment.student.user.cpf || 'Não cadastrado',
          dataNascimento: enrollment.student.user.birthDate || 'Não cadastrado',
          sexo: genderLabel(enrollment.student.user.gender),
          codigoInepEscola:
            enrollment.class.academicYear.unit?.inepCode || 'Não cadastrado',
          unidade:
            enrollment.class.academicYear.unit?.displayName ||
            enrollment.class.academicYear.unit?.name ||
            'Não cadastrado',
          codigoMatricula: enrollment.student.registrationNumber,
          curso: enrollment.class.course.name,
          turma: enrollment.class.name,
          necessidadesEspeciais:
            enrollment.student.healthRecord?.necessidadesEspeciais ||
            'Não informado',
          transporteEscolar: enrollment.student.transportation
            ? enrollment.student.transportation.usaTransporte
              ? 'Sim'
              : 'Não'
            : 'Ficha de transporte não cadastrada',
          nis: 'Não cadastrado no Grafos',
          statusLeiaute: 'PRELIMINAR — VALIDAR COM O LEIAUTE OFICIAL',
        }));
        summary = { vínculosAtivos: total, leiauteOficialValidado: false };
        totalItems = total;
        rowsArePage = true;
        break;
      }
      case 'sistema-presenca': {
        const where = {
          ...attendanceWhere,
          ...(query.studentId ? { studentId: query.studentId } : {}),
          ...(query.subjectId
            ? { classSubject: { subjectId: query.subjectId } }
            : {}),
        };
        const statusGroups = await db.attendance.groupBy({
          by: ['studentId', 'classId', 'status'],
          where,
          _count: { _all: true },
        });
        const studentIds = [
          ...new Set(statusGroups.map((item: any) => item.studentId)),
        ];
        const classIds = [
          ...new Set(statusGroups.map((item: any) => item.classId)),
        ];
        const [students, classes] = await Promise.all([
          studentIds.length
            ? db.student.findMany({
                where: { id: { in: studentIds } },
                include: { user: true },
              })
            : [],
          classIds.length
            ? db.class.findMany({
                where: { id: { in: classIds } },
                include: {
                  course: true,
                  academicYear: { include: { unit: true } },
                },
              })
            : [],
        ]);
        const studentById = new Map(
          students.map((item: any) => [item.id, item]),
        );
        const classById = new Map(classes.map((item: any) => [item.id, item]));
        const totalsByStudentClass = new Map<string, any>();
        for (const group of statusGroups) {
          const key = `${group.studentId}:${group.classId}`;
          const totals = totalsByStudentClass.get(key) || {
            studentId: group.studentId,
            classId: group.classId,
            PRESENT: 0,
            ABSENT: 0,
            LATE: 0,
            EXCUSED: 0,
          };
          totals[group.status] = group._count._all;
          totalsByStudentClass.set(key, totals);
        }
        rows = [...totalsByStudentClass.values()]
          .flatMap((item) => {
            const student = studentById.get(item.studentId) as any;
            const schoolClass = classById.get(item.classId) as any;
            if (!student || !schoolClass) return [];
            const counted = item.PRESENT + item.ABSENT + item.LATE;
            return [
              {
                aluno: student.user.socialName || student.user.name,
                matrícula: student.registrationNumber,
                nis: 'Não cadastrado no Grafos',
                turma: schoolClass.name,
                unidade:
                  schoolClass.academicYear.unit?.displayName ||
                  schoolClass.academicYear.unit?.name ||
                  '',
                presentes: item.PRESENT,
                ausentes: item.ABSENT,
                atrasos: item.LATE,
                justificadas: item.EXCUSED,
                totalAulas: counted + item.EXCUSED,
                percentualPresença: counted
                  ? Math.round(((item.PRESENT + item.LATE) / counted) * 10000) /
                    100
                  : '—',
                elegibilidadeBenefício:
                  'Não é possível identificar: NIS/vínculo do benefício não cadastrado',
              },
            ];
          })
          .sort((a: any, b: any) =>
            String(a.aluno).localeCompare(String(b.aluno), 'pt-BR'),
          );
        summary = {
          alunosComRegistros: rows.length,
          leiauteOficialValidado: false,
        };
        break;
      }
      default:
        throw new NotFoundException('Tipo de relatório não encontrado.');
    }

    return this.response(
      reportId,
      rows,
      query,
      exportAll,
      observations,
      summary,
      totalItems,
      rowsArePage,
    );
  }
}
