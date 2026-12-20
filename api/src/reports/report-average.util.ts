export type ReportGrade = {
  studentId: string;
  classSubjectId: string;
  academicPeriodId: string;
  examType?: string | null;
  assessmentKind?: string | null;
  replacesSlot?: string | null;
  value?: number;
  score?: number;
  weight?: number | null;
};

function kindOf(grade: ReportGrade) {
  if (grade.assessmentKind) return grade.assessmentKind;
  const exam = (grade.examType ?? '').toUpperCase();
  if (exam.includes('RECUP')) return 'RECOVERY';
  if (exam.includes('FINAL')) return 'FINAL';
  if (exam.includes('SUBSTIT')) return 'SECOND_CALL';
  return 'REGULAR';
}

const slotOf = (slot?: string | null) =>
  String(slot ?? '').trim().toUpperCase().replace(/\s+/g, '');

export function calculateReportStudentAverages(grades: ReportGrade[]) {
  const groups = new Map<string, ReportGrade[]>();
  for (const grade of grades) {
    const key = JSON.stringify([
      grade.studentId, grade.classSubjectId, grade.academicPeriodId,
    ]);
    const group = groups.get(key) ?? [];
    group.push(grade);
    groups.set(key, group);
  }

  const periodsByStudent = new Map<string, Map<string, number[]>>();
  for (const group of groups.values()) {
    const regular = group.filter((grade) => kindOf(grade) === 'REGULAR');
    for (const second of group.filter((grade) => kindOf(grade) === 'SECOND_CALL')) {
      const slot = slotOf(second.replacesSlot);
      if (!slot) continue;
      const index = regular.findIndex((grade) => slotOf(grade.examType) === slot);
      if (index >= 0) regular[index] = { ...second, examType: slot };
      else regular.push({ ...second, examType: slot });
    }
    const values = regular.map((grade) => ({
      value: Number(grade.value ?? grade.score ?? NaN),
      weight: Number(grade.weight ?? 1),
    })).filter((grade) => Number.isFinite(grade.value) && Number.isFinite(grade.weight) && grade.weight > 0);
    const totalWeight = values.reduce((sum, grade) => sum + grade.weight, 0);
    if (!totalWeight) continue;
    const average = values.reduce((sum, grade) => sum + grade.value * grade.weight, 0) / totalWeight;
    const { studentId, academicPeriodId } = group[0];
    const periods = periodsByStudent.get(studentId) ?? new Map<string, number[]>();
    const subjects = periods.get(academicPeriodId) ?? [];
    subjects.push(average);
    periods.set(academicPeriodId, subjects);
    periodsByStudent.set(studentId, periods);
  }

  const averages = new Map<string, number>();
  for (const [studentId, periods] of periodsByStudent) {
    const periodAverages = Array.from(periods.values(), mean);
    averages.set(studentId, mean(periodAverages));
  }
  return averages;
}

function mean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function calculateReportAverage(grades: ReportGrade[]): number | null {
  const averages = Array.from(calculateReportStudentAverages(grades).values());
  return averages.length ? mean(averages) : null;
}
