import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { ReportsCatalogService } from './reports-catalog.service';

describe('ReportsCatalogService', () => {
  const service = new ReportsCatalogService({} as never);

  it('disponibiliza os dezesseis relatórios para a Secretaria', () => {
    const reports = service.listReports({
      role: UserRole.INSTITUTION_ADMIN,
    } as any);

    expect(reports).toHaveLength(16);
    expect(reports.map((report) => report.number)).toEqual(
      Array.from({ length: 16 }, (_, index) => index + 1),
    );
  });

  it('limita o catálogo do professor aos relatórios pedagógicos do próprio escopo', () => {
    const reports = service.listReports({ role: UserRole.TEACHER } as any);

    expect(reports.map((report) => report.id)).toEqual([
      'class-diary',
      'student-record',
      'attendance-list',
      'report-card',
    ]);
    expect(reports.some((report) => report.id === 'educacenso')).toBe(false);
  });

  it('bloqueia relatório administrativo para professor', async () => {
    await expect(
      service.getReport('staff', {} as any, {
        role: UserRole.TEACHER,
        userId: 'teacher-user',
        teacherId: 'teacher-id',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('retorna 404 para identificador fora do catálogo', async () => {
    await expect(
      service.getReport('unknown', {} as any, {
        role: UserRole.INSTITUTION_ADMIN,
        userId: 'admin',
        institutionId: 'institution',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('mantém juntos o escopo do professor e o filtro de disciplina', async () => {
    const scopedService = new ReportsCatalogService({} as never);
    const scope = await (scopedService as any).resolveScope(
      {
        role: UserRole.TEACHER,
        userId: 'teacher-user',
        teacherId: 'teacher-id',
        institutionId: 'institution-id',
      },
      { subjectId: 'subject-id' },
    );

    expect(scope.classWhere.AND).toEqual(
      expect.arrayContaining([
        { subjects: { some: { teacherId: 'teacher-id' } } },
        { subjects: { some: { subjectId: 'subject-id' } } },
      ]),
    );
  });

  it('mantém a contagem total ao paginar resultados consultados no banco', () => {
    const result = (service as any).response(
      'enrollments',
      [{ aluno: 'Página 2' }],
      { page: 2, pageSize: 50 },
      false,
      [],
      {},
      120,
      true,
    );

    expect(result.rows).toEqual([{ aluno: 'Página 2' }]);
    expect(result.pagination).toMatchObject({
      page: 2,
      pageSize: 50,
      totalItems: 120,
      totalPages: 3,
    });
  });

  it('prioriza intervalo manual sobre o mês padrão da tela', () => {
    const range = (service as any).dateFilter({
      month: '2026-12',
      startDate: '2026-11-23',
      endDate: '2026-11-27',
    });

    expect(range.gte.toISOString()).toBe('2026-11-23T00:00:00.000Z');
    expect(range.lte.toISOString()).toBe('2026-11-27T23:59:59.999Z');
  });

  it('consulta os campos reais da nota ao calcular alunos em risco', async () => {
    const prisma = {
      student: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'student-1',
            registrationNumber: 'MAT-1',
            user: { name: 'Ana' },
            classEnrollments: [{ class: { name: 'EF1 A' } }],
          },
        ]),
      },
      attendance: {
        groupBy: jest.fn().mockResolvedValue([
          { studentId: 'student-1', status: 'PRESENT', _count: { _all: 2 } },
          { studentId: 'student-1', status: 'ABSENT', _count: { _all: 2 } },
        ]),
      },
      grade: {
        findMany: jest.fn().mockResolvedValue([
          {
            studentId: 'student-1',
            classSubjectId: 'subject-1',
            academicPeriodId: 'period-1',
            examType: 'VA1',
            value: 4,
            weight: 1,
            assessmentKind: 'REGULAR',
            replacesSlot: null,
          },
        ]),
      },
      institution: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ academicSettings: { passingGrade: 6 } }),
      },
    };
    const scopedService = new ReportsCatalogService(prisma as never);

    const result = await scopedService.getReport(
      'students-at-risk',
      {} as any,
      {
        role: UserRole.INSTITUTION_ADMIN,
        userId: 'admin',
        institutionId: 'institution-1',
      },
    );

    const gradeSelect = prisma.grade.findMany.mock.calls[0][0].select;
    expect(gradeSelect).toHaveProperty('examType', true);
    expect(gradeSelect).not.toHaveProperty('slot');
    expect(result.rows[0]).toMatchObject({
      classificacao: 'Risco',
      frequenciaPercentual: 50,
      mediaParcial: 4,
    });
  });

  it('resume a frequência por aluno em vez de repetir um único status por aula', async () => {
    const prisma = {
      classEnrollment: {
        findMany: jest.fn().mockResolvedValue([
          {
            studentId: 'student-1',
            classId: 'class-1',
            student: {
              registrationNumber: 'MAT-1',
              user: { name: 'Ana' },
            },
            class: { id: 'class-1', name: 'EF1 A' },
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      },
      attendance: {
        groupBy: jest
          .fn()
          .mockResolvedValueOnce([
            { status: 'PRESENT', _count: { _all: 2 } },
            { status: 'ABSENT', _count: { _all: 1 } },
            { status: 'LATE', _count: { _all: 1 } },
          ])
          .mockResolvedValueOnce([
            {
              studentId: 'student-1',
              classId: 'class-1',
              status: 'PRESENT',
              _count: { _all: 2 },
            },
            {
              studentId: 'student-1',
              classId: 'class-1',
              status: 'ABSENT',
              _count: { _all: 1 },
            },
            {
              studentId: 'student-1',
              classId: 'class-1',
              status: 'LATE',
              _count: { _all: 1 },
            },
          ]),
        count: jest.fn().mockResolvedValue(4),
      },
    };
    const scopedService = new ReportsCatalogService(prisma as never);

    const result = await scopedService.getReport('attendance-list', {} as any, {
      role: UserRole.INSTITUTION_ADMIN,
      userId: 'admin',
      institutionId: 'institution-1',
    });

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      aluno: 'Ana',
      aulasRegistradas: 4,
      presencas: 2,
      ausencias: 1,
      atrasos: 1,
      frequenciaPercentual: 75,
    });
    expect(result.summary).toMatchObject({
      presencas: 2,
      ausencias: 1,
      atrasos: 1,
    });
  });

  it('monta o boletim usando VA guardada em examType e a segunda chamada', async () => {
    const baseGrade = {
      studentId: 'student-1',
      classSubjectId: 'class-subject-1',
      academicPeriodId: 'period-1',
      student: { user: { name: 'Ana' } },
      classSubject: {
        class: { name: 'EF1 A' },
        subject: { name: 'Matemática' },
      },
      academicPeriod: { name: '1º Bimestre' },
    };
    const prisma = {
      grade: {
        findMany: jest.fn().mockResolvedValue([
          {
            ...baseGrade,
            examType: 'VA1',
            assessmentKind: 'REGULAR',
            replacesSlot: null,
            value: 6,
            weight: 1,
          },
          {
            ...baseGrade,
            examType: 'VA2',
            assessmentKind: 'REGULAR',
            replacesSlot: null,
            value: 4,
            weight: 1,
          },
          {
            ...baseGrade,
            examType: '2ª chamada',
            assessmentKind: 'SECOND_CALL',
            replacesSlot: 'VA2',
            value: 8,
            weight: 1,
          },
          {
            ...baseGrade,
            examType: 'Recuperação',
            assessmentKind: 'RECOVERY',
            replacesSlot: null,
            value: 7,
            weight: 1,
          },
        ]),
      },
      attendance: { groupBy: jest.fn().mockResolvedValue([]) },
    };
    const scopedService = new ReportsCatalogService(prisma as never);

    const result = await scopedService.getReport('report-card', {} as any, {
      role: UserRole.INSTITUTION_ADMIN,
      userId: 'admin',
      institutionId: 'institution-1',
    });

    expect(result.rows[0]).toMatchObject({
      va1: 6,
      va2: 8,
      segundaChamada: 'VA2: 8',
      recuperação: 7,
    });
  });

  it('mostra o perfil dos servidores em português', async () => {
    const prisma = {
      user: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'teacher-user',
            name: 'Mariana',
            role: UserRole.TEACHER,
            isActive: true,
            teacherProfile: null,
            userUnits: [],
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      },
    };
    const scopedService = new ReportsCatalogService(prisma as never);

    const result = await scopedService.getReport('staff', {} as any, {
      role: UserRole.INSTITUTION_ADMIN,
      userId: 'admin',
      institutionId: 'institution-1',
    });

    expect(result.rows[0].perfil).toBe('Professor');
  });
});
