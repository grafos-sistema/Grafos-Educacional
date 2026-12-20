import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Prisma, type AcademicPeriod } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLessonPlanDto, UpdateLessonPlanDto } from './dto';

@Injectable()
export class LessonPlansService {
  constructor(private readonly prisma: PrismaService) {}

  private async validatePeriodPlanSections(
    academicYearId: string,
    periodPlans?: CreateLessonPlanDto['periodPlans'],
  ) {
    const periods = await this.prisma.academicPeriod.findMany({
      where: { academicYearId, isActive: true },
      select: { id: true, name: true },
      orderBy: { orderNumber: 'asc' },
    });

    if (periods.length === 0) {
      throw new BadRequestException(
        'Cadastre os períodos acadêmicos do ano letivo antes de criar o plano anual',
      );
    }

    const sections = periodPlans ?? [];
    const sectionIds = sections.map((section) => section.academicPeriodId);
    const expectedIds = periods.map((period) => period.id);
    const hasDuplicates = new Set(sectionIds).size !== sectionIds.length;
    const hasAllPeriods =
      sectionIds.length === expectedIds.length &&
      expectedIds.every((periodId) => sectionIds.includes(periodId));

    if (hasDuplicates || !hasAllPeriods) {
      throw new BadRequestException(
        `Preencha uma seção para cada período acadêmico ativo: ${periods.map((period) => period.name).join(', ')}`,
      );
    }

    if (
      sections.some(
        (section) => !section.objectives?.trim() || !section.content?.trim(),
      )
    ) {
      throw new BadRequestException(
        'Informe objetivos e conteúdos para todos os períodos do plano',
      );
    }
  }

  /**
   * Cria plano de ensino
   */
  async create(createLessonPlanDto: CreateLessonPlanDto) {
    const {
      classSubjectId,
      academicPeriodId,
      academicYearId,
      periodPlans,
      teacherId,
      createdById,
      title,
      description,
      objectives,
      content,
      methodology,
      resources,
      evaluation,
      observations,
      startDate,
      endDate,
    } = createLessonPlanDto;

    // Valida disciplina
    const classSubject = await this.prisma.classSubject.findUnique({
      where: { id: classSubjectId },
      include: {
        class: {
          select: {
            id: true,
            name: true,
            academicYearId: true,
          },
        },
        subject: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    if (!classSubject) {
      throw new NotFoundException('Disciplina não encontrada');
    }

    // Aceita o formato antigo por período, mas cria os novos planos no escopo
    // anual, com o detalhamento de cada período dentro do mesmo registro.
    let academicPeriod: AcademicPeriod | null = null;
    let resolvedAcademicYearId = academicYearId;

    if (academicPeriodId) {
      academicPeriod = await this.prisma.academicPeriod.findUnique({
        where: { id: academicPeriodId },
      });

      if (!academicPeriod) {
        throw new NotFoundException('Período letivo não encontrado');
      }
      if (!academicPeriod.isActive) {
        throw new BadRequestException('Período letivo não está ativo');
      }
      if (
        resolvedAcademicYearId &&
        resolvedAcademicYearId !== academicPeriod.academicYearId
      ) {
        throw new BadRequestException(
          'O período selecionado não pertence ao ano letivo informado',
        );
      }
      resolvedAcademicYearId = academicPeriod.academicYearId;
    }

    if (!resolvedAcademicYearId) {
      throw new BadRequestException('Selecione o ano letivo do plano');
    }

    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: resolvedAcademicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Ano letivo não encontrado');
    }
    if (!academicYear.isActive) {
      throw new BadRequestException('O ano letivo não está ativo');
    }
    if (classSubject.class.academicYearId !== resolvedAcademicYearId) {
      throw new BadRequestException(
        'O ano letivo do plano precisa ser o mesmo da turma selecionada',
      );
    }

    if (!academicPeriod) {
      await this.validatePeriodPlanSections(
        resolvedAcademicYearId,
        periodPlans,
      );

      const existingAnnualPlan = await this.prisma.lessonPlan.findFirst({
        where: {
          teacherId,
          classSubjectId,
          academicYearId: resolvedAcademicYearId,
          academicPeriodId: null,
        },
        select: { id: true },
      });
      if (existingAnnualPlan) {
        throw new ConflictException(
          'Já existe um plano anual para esta turma e disciplina. Abra-o para editar.',
        );
      }
    }

    // Valida professor
    const teacher = await this.prisma.teacher.findUnique({
      where: { id: teacherId },
    });

    if (!teacher) {
      throw new NotFoundException('Professor não encontrado');
    }

    if (!teacher.isActive) {
      throw new BadRequestException('Professor não está ativo');
    }

    // Valida se professor leciona a disciplina
    if (classSubject.teacherId && classSubject.teacherId !== teacherId) {
      throw new BadRequestException(
        'Professor não leciona esta disciplina na turma',
      );
    }

    // Valida criador
    const creator = await this.prisma.user.findUnique({
      where: { id: createdById },
    });

    if (!creator) {
      throw new NotFoundException('Usuário criador não encontrado');
    }

    // Valida datas
    const parsedStartDate = new Date(startDate);
    const parsedEndDate = new Date(endDate);

    if (parsedEndDate <= parsedStartDate) {
      throw new BadRequestException(
        'Data de término deve ser posterior à data de início',
      );
    }

    const allowedDateRange = academicPeriod ?? academicYear;
    if (
      parsedStartDate < allowedDateRange.startDate ||
      parsedEndDate > allowedDateRange.endDate
    ) {
      throw new BadRequestException(
        academicPeriod
          ? 'As datas do plano devem estar dentro do período letivo'
          : 'As datas do plano devem estar dentro do ano letivo',
      );
    }

    return this.prisma.lessonPlan.create({
      data: {
        classSubjectId,
        academicPeriodId: academicPeriod?.id ?? null,
        academicYearId: resolvedAcademicYearId,
        teacherId,
        createdById,
        title,
        description,
        objectives,
        content: content ?? '',
        methodology,
        resources,
        evaluation,
        observations,
        ...(periodPlans
          ? {
              periodPlans: periodPlans as unknown as Prisma.InputJsonValue,
            }
          : {}),
        startDate: parsedStartDate,
        endDate: parsedEndDate,
      },
      include: {
        classSubject: {
          include: {
            class: {
              select: {
                id: true,
                name: true,
                grade: true,
                section: true,
              },
            },
            subject: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
        academicPeriod: {
          select: {
            id: true,
            name: true,
            orderNumber: true,
            startDate: true,
            endDate: true,
          },
        },
        academicYear: {
          select: {
            id: true,
            year: true,
            name: true,
            startDate: true,
            endDate: true,
          },
        },
        teacher: {
          select: {
            id: true,
            user: {
              select: {
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });
  }

  /**
   * Lista planos de ensino com filtros
   */
  async findAll(
    page = 1,
    limit = 20,
    classSubjectId?: string,
    academicPeriodId?: string,
    teacherId?: string,
    academicYearId?: string,
  ) {
    const skip = (page - 1) * limit;
    const where: any = {};

    if (classSubjectId) {
      where.classSubjectId = classSubjectId;
    }

    if (academicPeriodId) {
      where.academicPeriodId = academicPeriodId;
    }

    if (academicYearId) {
      where.academicYearId = academicYearId;
    }

    if (teacherId) {
      where.teacherId = teacherId;
    }

    const [data, total] = await Promise.all([
      this.prisma.lessonPlan.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startDate: 'desc' },
        include: {
          classSubject: {
            include: {
              class: {
                select: {
                  id: true,
                  name: true,
                  grade: true,
                  section: true,
                },
              },
              subject: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
            },
          },
          academicPeriod: {
            select: {
              id: true,
              name: true,
              orderNumber: true,
              startDate: true,
              endDate: true,
            },
          },
          academicYear: {
            select: {
              id: true,
              year: true,
              name: true,
              startDate: true,
              endDate: true,
            },
          },
          teacher: {
            select: {
              id: true,
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
            },
          },
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
      this.prisma.lessonPlan.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Busca plano de ensino por ID
   */
  async findOne(id: string) {
    const lessonPlan = await this.prisma.lessonPlan.findUnique({
      where: { id },
      include: {
        classSubject: {
          include: {
            class: {
              select: {
                id: true,
                name: true,
                grade: true,
                section: true,
              },
            },
            subject: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
        academicPeriod: {
          select: {
            id: true,
            name: true,
            orderNumber: true,
            startDate: true,
            endDate: true,
          },
        },
        academicYear: {
          select: {
            id: true,
            year: true,
            name: true,
            startDate: true,
            endDate: true,
          },
        },
        teacher: {
          select: {
            id: true,
            user: {
              select: {
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!lessonPlan) {
      throw new NotFoundException('Plano de ensino não encontrado');
    }

    return lessonPlan;
  }

  /**
   * Atualiza plano de ensino
   */
  async update(id: string, updateLessonPlanDto: UpdateLessonPlanDto) {
    const lessonPlan = await this.findOne(id);

    if (!['DRAFT', 'REJECTED'].includes(lessonPlan.status)) {
      throw new BadRequestException(
        'Somente rascunhos ou planos devolvidos podem ser editados',
      );
    }

    const { startDate, endDate, periodPlans, ...data } = updateLessonPlanDto;

    if (!lessonPlan.academicPeriodId && periodPlans !== undefined) {
      await this.validatePeriodPlanSections(
        lessonPlan.academicYearId,
        periodPlans,
      );
    }

    // Se datas foram fornecidas, valida
    if (startDate || endDate) {
      const finalStartDate = startDate
        ? new Date(startDate)
        : lessonPlan.startDate;
      const finalEndDate = endDate ? new Date(endDate) : lessonPlan.endDate;

      if (finalEndDate <= finalStartDate) {
        throw new BadRequestException(
          'Data de término deve ser posterior à data de início',
        );
      }

      const dateRange = lessonPlan.academicPeriodId
        ? await this.prisma.academicPeriod.findUnique({
            where: { id: lessonPlan.academicPeriodId },
          })
        : await this.prisma.academicYear.findUnique({
            where: { id: lessonPlan.academicYearId },
          });

      if (!dateRange) {
        throw new NotFoundException('Período acadêmico não encontrado');
      }

      if (
        finalStartDate < dateRange.startDate ||
        finalEndDate > dateRange.endDate
      ) {
        throw new BadRequestException(
          lessonPlan.academicPeriodId
            ? 'As datas do plano devem estar dentro do período letivo'
            : 'As datas do plano devem estar dentro do ano letivo',
        );
      }
    }

    const updateData = {
      ...data,
      ...(periodPlans !== undefined
        ? {
            periodPlans: periodPlans as unknown as Prisma.InputJsonValue,
          }
        : {}),
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    };

    return this.prisma.lessonPlan.update({
      where: { id },
      data: updateData,
      include: {
        classSubject: {
          include: {
            class: {
              select: {
                id: true,
                name: true,
                grade: true,
                section: true,
              },
            },
            subject: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
        academicPeriod: {
          select: {
            id: true,
            name: true,
            orderNumber: true,
          },
        },
        academicYear: {
          select: {
            id: true,
            year: true,
            name: true,
            startDate: true,
            endDate: true,
          },
        },
        teacher: {
          select: {
            id: true,
            user: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });
  }

  /**
   * Submete plano de ensino para aprovação
   */
  async submit(id: string) {
    const lessonPlan = await this.findOne(id);

    if (!['DRAFT', 'REJECTED'].includes(lessonPlan.status)) {
      throw new BadRequestException(
        'Apenas rascunhos ou planos devolvidos podem ser enviados para análise',
      );
    }

    if (!lessonPlan.academicPeriodId) {
      await this.validatePeriodPlanSections(
        lessonPlan.academicYearId,
        lessonPlan.periodPlans as unknown as CreateLessonPlanDto['periodPlans'],
      );
    }

    return this.prisma.lessonPlan.update({
      where: { id },
      data: {
        status: 'SUBMITTED',
        submittedAt: new Date(),
        rejectionReason: null,
        approvedAt: null,
        approvedById: null,
      },
      include: {
        classSubject: {
          include: {
            class: true,
            subject: true,
            teacher: {
              include: {
                user: true,
              },
            },
          },
        },
        academicPeriod: true,
        academicYear: true,
        teacher: {
          include: {
            user: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  /**
   * Aprova plano de ensino
   */
  async approve(id: string, approvedById: string) {
    const lessonPlan = await this.findOne(id);

    if (lessonPlan.status !== 'SUBMITTED') {
      throw new BadRequestException(
        'Apenas planos submetidos podem ser aprovados',
      );
    }

    // Verificar se o aprovador existe e tem permissão
    const approver = await this.prisma.user.findUnique({
      where: { id: approvedById },
    });

    if (!approver) {
      throw new NotFoundException('Usuário aprovador não encontrado');
    }

    if (
      ![
        'COORDINATOR',
        'DIRECTOR',
        'INSTITUTION_ADMIN',
        'SUPER_ADMIN',
        'SUPER_ADMIN_GLOBAL',
      ].includes(approver.role)
    ) {
      throw new BadRequestException(
        'Usuário não tem permissão para aprovar planos',
      );
    }

    return this.prisma.lessonPlan.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedAt: new Date(),
        approvedById,
        rejectionReason: null, // Limpar motivo de rejeição anterior, se houver
      },
      include: {
        classSubject: {
          include: {
            class: true,
            subject: true,
            teacher: {
              include: {
                user: true,
              },
            },
          },
        },
        academicPeriod: true,
        academicYear: true,
        teacher: {
          include: {
            user: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        approvedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  /**
   * Rejeita plano de ensino
   */
  async reject(id: string, approvedById: string, reason: string) {
    const lessonPlan = await this.findOne(id);

    if (lessonPlan.status !== 'SUBMITTED') {
      throw new BadRequestException(
        'Apenas planos submetidos podem ser rejeitados',
      );
    }

    if (!reason || reason.trim().length === 0) {
      throw new BadRequestException(
        'É necessário informar o motivo da rejeição',
      );
    }

    // Verificar se o aprovador existe e tem permissão
    const approver = await this.prisma.user.findUnique({
      where: { id: approvedById },
    });

    if (!approver) {
      throw new NotFoundException('Usuário aprovador não encontrado');
    }

    if (
      ![
        'COORDINATOR',
        'DIRECTOR',
        'INSTITUTION_ADMIN',
        'SUPER_ADMIN',
        'SUPER_ADMIN_GLOBAL',
      ].includes(approver.role)
    ) {
      throw new BadRequestException(
        'Usuário não tem permissão para rejeitar planos',
      );
    }

    return this.prisma.lessonPlan.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectionReason: reason,
        approvedById,
        approvedAt: new Date(), // Registrar quando foi rejeitado
      },
      include: {
        classSubject: {
          include: {
            class: true,
            subject: true,
            teacher: {
              include: {
                user: true,
              },
            },
          },
        },
        academicPeriod: true,
        academicYear: true,
        teacher: {
          include: {
            user: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        approvedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  /**
   * Remove plano de ensino
   */
  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.lessonPlan.delete({
      where: { id },
    });
  }
}
