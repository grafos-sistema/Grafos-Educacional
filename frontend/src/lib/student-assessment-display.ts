import { Grade, GradeAssessmentKind } from '@/types/grade.types';

function assessmentKind(grade: Grade): GradeAssessmentKind {
  if (grade.assessmentKind) return grade.assessmentKind;

  const normalizedType = grade.examType
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');

  if (normalizedType.includes('chamada')) return 'SECOND_CALL';
  if (normalizedType.includes('recuperacao')) return 'RECOVERY';
  if (normalizedType.includes('final')) return 'FINAL';
  return 'REGULAR';
}

function regularSlot(grade: Grade): number | null {
  const match = grade.examType.match(/VA\s*([1-4])/i);
  if (match) return Number(match[1]);
  if (grade.replacesSlot) return Number(grade.replacesSlot.slice(2));
  return null;
}

export function getStudentAssessmentLabel(grade: Grade): string {
  switch (assessmentKind(grade)) {
    case 'SECOND_CALL': return '2ª chamada';
    case 'RECOVERY': return 'Recuperação';
    case 'FINAL': return 'Final';
    default: {
      const slot = regularSlot(grade);
      return slot ? `VA${slot}` : grade.examType;
    }
  }
}

export function getStudentAssessmentOrder(grade: Grade): number {
  switch (assessmentKind(grade)) {
    case 'SECOND_CALL': return 5;
    case 'RECOVERY': return 6;
    case 'FINAL': return 7;
    default: return regularSlot(grade) ?? 8;
  }
}
