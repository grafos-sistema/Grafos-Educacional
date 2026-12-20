import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { QuestionsService } from './questions.service';

describe('director question access', () => {
  const director = { userId: 'user', role: UserRole.DIRECTOR, institutionId: 'school' };
  const prisma = {
    question: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
  };
  const service = new QuestionsService(prisma as any);

  beforeEach(() => jest.clearAllMocks());

  it('rejects updates to questions from another institution', async () => {
    prisma.question.findUnique.mockResolvedValue({ institutionId: 'other' });
    await expect(service.update('question', { images: ['image'] }, director))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.question.update).not.toHaveBeenCalled();
  });

  it('saves images on a question belonging to the director institution', async () => {
    prisma.question.findUnique.mockResolvedValue({ institutionId: 'school' });
    await service.update('question', { images: ['image'] }, director);
    expect(prisma.question.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'question' },
      data: expect.objectContaining({ images: JSON.stringify(['image']) }),
    }));
  });

  it('preserves the requested visibility for director questions', async () => {
    await service.create({
      title: 'Question', statement: 'Statement', type: 'OPEN_ENDED',
      difficulty: 'MEDIUM', images: ['image'], isPublic: true,
    } as any, director);
    expect(prisma.question.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        institutionId: 'school', createdById: 'user', isPublic: true,
        images: JSON.stringify(['image']),
      }),
    }));
  });

  it('allows the director to publish an institution question', async () => {
    prisma.question.findUnique.mockResolvedValue({ institutionId: 'school' });
    await service.update('question', { isPublic: true }, director);
    expect(prisma.question.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ isPublic: true }),
    }));
  });

  it('rejects deletion outside the director institution', async () => {
    prisma.question.findUnique.mockResolvedValue({
      institutionId: 'other', _count: { activityQuestions: 0, examQuestions: 0 },
    });
    await expect(service.remove('question', director)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
