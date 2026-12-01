import { CBCAssessmentUseCases } from '../../src/application/cbc/CbcAssessmentUseCases';
import { TeacherAssignmentAccess } from '../../src/application/shared/TeacherAssignmentAccess';
import { UserRole } from '../../src/core/domain/user/User';
import { ALL_NAV_MODULES, isTabPermitted } from '../../Frontend/smartshule/src/utils/rbac';

describe('Learner report history', () => {
  const actor = { userId: 'admin', role: UserRole.ADMIN, schoolId: 'school' };
  const card = (id: string, year: string, term: string) => ({
    academicYearId: year, termId: term,
    toJSON: () => ({ id, studentId: 'learner', academicYearId: year, termId: term,
      gradeLevel: year === '2025' ? 'GRADE_2' : 'GRADE_3', classTeacherRemarks: 'Original remarks' }),
  });
  const setup = () => {
    const cbc = { findReportCardsByStudent: jest.fn().mockResolvedValue([
      card('old', '2025', 't1'), card('new', '2026', 't2'), card('first', '2026', 't1'),
    ]), saveReportCard: jest.fn() };
    const students = { findById: jest.fn().mockResolvedValue({ id: 'learner', schoolId: 'school' }) };
    const academic = {
      findYearById: jest.fn().mockImplementation(async id => ({ name: id, startDate: `${id}-01-01` })),
      findTermsByYear: jest.fn().mockResolvedValue([{ id: 't1', name: 'Term 1', termNumber: 1 }, { id: 't2', name: 'Term 2', termNumber: 2 }]),
    };
    return { cbc, students, academic, useCases: new CBCAssessmentUseCases(cbc as any, students as any, academic as any, {} as any) };
  };

  it('returns all saved years newest first, preserving historical classes and remarks', async () => {
    const { useCases, cbc } = setup();
    const reports = await useCases.getLearnerReportHistory('learner', actor);
    expect(reports.map(r => r.id)).toEqual(['new', 'first', 'old']);
    expect(reports[2]).toMatchObject({ academicYearName: '2025', termName: 'Term 1', gradeLevel: 'GRADE_2', classTeacherRemarks: 'Original remarks' });
    expect(cbc.saveReportCard).not.toHaveBeenCalled();
  });

  it('returns an empty history without generating reports', async () => {
    const { useCases, cbc } = setup();
    cbc.findReportCardsByStudent.mockResolvedValue([]);
    await expect(useCases.getLearnerReportHistory('learner', actor)).resolves.toEqual([]);
    expect(cbc.saveReportCard).not.toHaveBeenCalled();
  });

  it('rejects cross-school and unscoped requests before reading reports', async () => {
    const { useCases, cbc } = setup();
    await expect(useCases.getLearnerReportHistory('learner', { ...actor, schoolId: 'other' })).rejects.toThrow('School access denied');
    await expect(useCases.getLearnerReportHistory('learner', { ...actor, schoolId: undefined })).rejects.toThrow('School access denied');
    expect(cbc.findReportCardsByStudent).not.toHaveBeenCalled();
  });

  it('rejects parents and teachers whose class assignment cannot be verified', async () => {
    const { useCases, cbc } = setup();
    await expect(useCases.getLearnerReportHistory('learner', { ...actor, role: UserRole.PARENT })).rejects.toThrow('restricted');
    await expect(useCases.getLearnerReportHistory('learner', { ...actor, role: UserRole.TEACHER })).rejects.toThrow('class-teacher assignment');
    expect(cbc.findReportCardsByStudent).not.toHaveBeenCalled();
  });

  it('allows an assigned class teacher to read cards from every year', async () => {
    const { cbc, students, academic } = setup();
    const permitted = jest.spyOn(TeacherAssignmentAccess.prototype, 'canClassTeacher').mockResolvedValue(true);
    const useCases = new CBCAssessmentUseCases(cbc as any, students as any, academic as any, {} as any, undefined, undefined, {} as any);
    const reports = await useCases.getLearnerReportHistory('learner', { ...actor, role: UserRole.TEACHER });
    expect(reports.map(r => r.id)).toEqual(['new', 'first', 'old']);
    expect(permitted).toHaveBeenCalledWith(expect.objectContaining({ role: UserRole.TEACHER }), expect.objectContaining({ schoolId: 'school' }));
  });

  it('reports missing learners and invalid identifiers', async () => {
    const { useCases, students } = setup();
    await expect(useCases.getLearnerReportHistory('', actor)).rejects.toThrow('Student ID is required');
    students.findById.mockResolvedValue(null);
    await expect(useCases.getLearnerReportHistory('missing', actor)).rejects.toThrow('Student');
  });

  it('has one independent navigation item for academic staff', () => {
    const modules = ALL_NAV_MODULES.filter(m => m.items.some(i => i.id === 'learner-profiles'));
    expect(modules).toHaveLength(1);
    expect(modules[0].isStandalone).toBe(true);
    expect(modules[0].items).toHaveLength(1);
    expect(isTabPermitted('learner-profiles', UserRole.HEAD_TEACHER as any)).toBe(true);
    expect(isTabPermitted('learner-profiles', UserRole.DEPUTY_HEAD_TEACHER as any)).toBe(true);
    expect(isTabPermitted('learner-profiles', UserRole.PARENT as any)).toBe(false);
  });
});
