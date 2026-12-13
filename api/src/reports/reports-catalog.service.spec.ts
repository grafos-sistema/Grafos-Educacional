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
});
