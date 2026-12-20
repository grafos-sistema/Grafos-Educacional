import { calculateReportAverage, calculateReportStudentAverages, ReportGrade } from './report-average.util';

const grade = (studentId: string, academicPeriodId: string, value: number, weight = 100): ReportGrade => ({
  studentId, academicPeriodId, classSubjectId: 'subject', value, weight,
  assessmentKind: 'REGULAR', examType: 'VA1',
});

describe('report averages', () => {
  it('averages students and posted periods without inflating percentage weights', () => {
    const grades = [grade('a', '1', 8), grade('a', '2', 6), grade('b', '1', 9)];
    expect(calculateReportStudentAverages(grades).get('a')).toBe(7);
    expect(calculateReportAverage(grades)).toBe(8);
    expect(calculateReportAverage(Array.from({ length: 20 }, (_, i) => grade(String(i), '1', 7)))).toBe(7);
  });

  it('replaces the corresponding assessment and ignores recovery and final records', () => {
    const grades = [
      grade('a', '1', 4, 50),
      { ...grade('a', '1', 8, 50), examType: 'VA2' },
      { ...grade('a', '1', 10, 50), assessmentKind: 'SECOND_CALL', replacesSlot: 'VA1' },
      { ...grade('a', '1', 0), assessmentKind: 'RECOVERY' },
      { ...grade('a', '1', 0), assessmentKind: 'FINAL' },
    ];
    expect(calculateReportAverage(grades)).toBe(9);
    expect(calculateReportAverage([])).toBeNull();
  });

  it('normalizes weights over the assessments actually entered in each period', () => {
    expect(calculateReportAverage([grade('a', '1', 8, 40)])).toBe(8);
    expect(calculateReportAverage([
      grade('a', '1', 8, 40),
      { ...grade('a', '1', 6, 60), examType: 'VA2' },
      grade('a', '2', 10, 25),
    ])).toBeCloseTo(8.4);
  });
});
