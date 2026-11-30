import { CBCAssessmentUseCases } from '../../src/application/cbc/CbcAssessmentUseCases';
import { PerformanceLevel } from '../../src/core/domain/cbc/CbcAssessment';
import { CBCGradeLevel } from '../../src/core/domain/user/Student';

const EE = PerformanceLevel.EXCEEDING_EXPECTATIONS;
const BE = PerformanceLevel.BELOW_EXPECTATIONS;

function setup() {
  const areas = [
    { id: 'math-g1', name: 'Mathematical Activities', code: 'MAT', gradeLevel: CBCGradeLevel.GRADE_1, globalSubjectId: 'subj-math' },
    { id: 'math-g4', name: 'Mathematics', code: 'MATH', gradeLevel: CBCGradeLevel.GRADE_4, globalSubjectId: 'subj-math' },
    { id: 'math-legacy', name: 'Mathematics', code: 'MAT', gradeLevel: CBCGradeLevel.GRADE_4 },
    { id: 'english-g4', name: 'English', code: 'ENG', gradeLevel: CBCGradeLevel.GRADE_4, globalSubjectId: 'subj-eng' },
    { id: 'english-g1', name: 'English Activities', code: 'ENG', gradeLevel: CBCGradeLevel.GRADE_1, globalSubjectId: 'subj-eng' }
  ];
  const records = [
    { learningAreaId: 'math-g1', overallPerformanceLevel: EE },
    { learningAreaId: 'math-g1', overallPerformanceLevel: EE },
    { learningAreaId: 'math-g1', overallPerformanceLevel: EE },
    { learningAreaId: 'math-g4', overallPerformanceLevel: BE },
    { learningAreaId: 'math-legacy', overallPerformanceLevel: EE },
    { learningAreaId: 'another-school', overallPerformanceLevel: BE }
  ];
  const cbc: any = { findSummatives: jest.fn(async () => records) };
  const academic: any = {
    findAllLearningAreas: jest.fn(async (filters) => areas.filter(area => !filters.gradeLevel || area.gradeLevel === filters.gradeLevel)),
    findAllGlobalSubjects: jest.fn(async () => [
      { id: 'subj-math', name: 'Mathematics', code: 'MATH' },
      { id: 'subj-eng', name: 'English', code: 'ENG' }
    ])
  };
  return new CBCAssessmentUseCases(cbc, {} as any, academic, {} as any);
}

const filters = { termId: 'term-3', academicYearId: '2026' };

describe('School-wide CBC subject analytics', () => {
  it('combines grade records and legacy aliases into one subject with weighted percentages', async () => {
    const result = await setup().getCBCAnalytics(filters);
    expect(result.subjectAnalytics).toHaveLength(2);
    expect(result.subjectAnalytics.find(subject => subject.id === 'subj-math')).toMatchObject({
      name: 'Mathematics', total: 5, ee: 80, be: 20, counts: { ee: 4, me: 0, ae: 0, be: 1 }
    });
    expect(result.subjectAnalytics.find(subject => subject.id === 'subj-eng')?.total).toBe(0);
    expect(result.totalAssessments).toBe(5);
    expect(result.distribution[BE]).toBe(1);
  });

  it('applies the selected grade to both combined subjects and headline totals', async () => {
    const result = await setup().getCBCAnalytics({ ...filters, gradeLevel: CBCGradeLevel.GRADE_4 });
    expect(result.totalAssessments).toBe(2);
    expect(result.proficiencyRatePercentage).toBe(50);
    expect(result.subjectAnalytics.find(subject => subject.id === 'subj-math')).toMatchObject({ total: 2, ee: 50, be: 50 });
  });

  it('combines only authorized learning areas', async () => {
    const result = await setup().getCBCAnalytics({ ...filters, authorize: async record => record.learningAreaId === 'math-g1' });
    expect(result.subjectAnalytics).toHaveLength(1);
    expect(result.subjectAnalytics[0]).toMatchObject({ total: 3, ee: 100 });
    expect(result.totalAssessments).toBe(3);
  });

  it('retains an explicit learning-area scope', async () => {
    const result = await setup().getCBCAnalytics({ ...filters, learningAreaId: 'math-g4' });
    expect(result.subjectAnalytics).toHaveLength(1);
    expect(result.subjectAnalytics[0]).toMatchObject({ total: 1, be: 100 });
    expect(result.totalAssessments).toBe(1);
  });
});
