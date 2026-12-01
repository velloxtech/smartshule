import { AppContainer } from '../../src/infrastructure/container';
import { setupTestFixtures } from '../helpers/testFixtures';
import { Student, StudentStatus } from '../../src/core/domain/user/Student';
import { UserRole, UserStatus } from '../../src/core/domain/user/User';
import { CBCReportCard, PerformanceLevel } from '../../src/core/domain/cbc/CbcAssessment';
import { DeletedStudent } from '../../src/core/domain/user/DeletedStudent';
import { createAuthMiddleware } from '../../src/infrastructure/http/middlewares/authMiddleware';

const actor = { email: 'admin@smartshule.ac.ke', userId: 'usr-admin-01', schoolId: 'school-001', role: UserRole.ADMIN };
describe('Transfers and school archive policies', () => {
  let c: AppContainer;
  beforeEach(async () => { c = new AppContainer(); await setupTestFixtures(c); });

  const transfer = async () => {
    await c.studentUseCases.updateStudent('student-001', { status: StudentStatus.TRANSFERRED }, actor);
    return (await c.deletedStudentRepository.findByStudentId('student-001'))!;
  };

  it('archives a transferred learner, unlinks parents and rejects their already-issued token', async () => {
    const report = await transfer();
    expect(report.studentData.status).toBe(StudentStatus.TRANSFERRED);
    expect(report.reason).toContain('Transferred');
    expect(await c.studentRepository.findById('student-001')).toBeNull();
    const guardian = await c.guardianRepository.findById('guardian-001');
    expect(guardian!.studentIds).not.toContain('student-001');
    const user = await c.userRepository.findById('usr-guardian-01');
    expect(user!.status).toBe(UserStatus.SUSPENDED);
    const tokens = { verifyAccessToken: () => ({ userId: user!.id, role: user!.role, schoolId: user!.schoolId }) };
    let error: any;
    await createAuthMiddleware(tokens as any, c.userRepository)({ headers: { authorization: 'Bearer old-token' } } as any, {} as any, e => { error = e; });
    expect(error?.message).toContain('account permissions have changed');
  });

  it('does not accept a transfer status submitted through a parent edit', async () => {
    const result = await c.studentUseCases.updateStudent('student-001', { status: StudentStatus.TRANSFERRED }, { ...actor, userId: 'usr-guardian-01', role: UserRole.GUARDIAN });
    expect(result.archived).toBe(false);
    expect((await c.studentRepository.findById('student-001'))!.status).toBe(StudentStatus.ACTIVE);
    expect(await c.deletedStudentRepository.findByStudentId('student-001')).toBeNull();
  });

  it('never removes operational data if persisting the archive fails', async () => {
    const before = await c.feeRepository.findInvoices({ studentId: 'student-001' });
    jest.spyOn(c.deletedStudentRepository, 'save').mockRejectedValueOnce(new Error('Archive storage unavailable'));
    await expect(transfer()).rejects.toThrow('Archive storage unavailable');
    expect((await c.studentRepository.findById('student-001'))!.status).toBe(StudentStatus.ACTIVE);
    expect(await c.feeRepository.findInvoices({ studentId: 'student-001' })).toHaveLength(before.length);
    expect((await c.userRepository.findById('usr-guardian-01'))!.status).toBe(UserStatus.ACTIVE);
  });

  it('preserves a shared parent login for another enrolled child and removes only the transferred learner', async () => {
    const original = (await c.studentRepository.findById('student-001'))!;
    await c.studentRepository.save(Student.create({ ...original.toJSON(), admissionNumber: 'SIBLING-002', status: StudentStatus.ACTIVE }, 'sibling'));
    const guardian = (await c.guardianRepository.findById('guardian-001'))!;
    guardian.linkStudent('sibling'); await c.guardianRepository.update(guardian);
    await transfer();
    expect((await c.userRepository.findById('usr-guardian-01'))!.status).toBe(UserStatus.ACTIVE);
    expect((await c.guardianRepository.findById('guardian-001'))!.studentIds).toEqual(['sibling']);
  });

  it('restores parent access when restoring the first of two children transferred at different times', async () => {
    const original = (await c.studentRepository.findById('student-001'))!;
    await c.studentRepository.save(Student.create({ ...original.toJSON(), admissionNumber: 'SIBLING-RESTORE', guardianIds: ['guardian-001'], status: StudentStatus.ACTIVE }, 'sibling'));
    const guardian = (await c.guardianRepository.findById('guardian-001'))!;
    guardian.linkStudent('sibling'); await c.guardianRepository.update(guardian);
    const firstArchive = await transfer();
    await c.studentUseCases.updateStudent('sibling', { status: StudentStatus.TRANSFERRED }, actor);
    expect((await c.userRepository.findById('usr-guardian-01'))!.status).toBe(UserStatus.SUSPENDED);
    await c.studentUseCases.restoreStudent(firstArchive.id, actor);
    expect((await c.userRepository.findById('usr-guardian-01'))!.status).toBe(UserStatus.ACTIVE);
    expect((await c.guardianRepository.findById('guardian-001'))!.studentIds).toEqual(['student-001']);
    expect(await c.deletedStudentRepository.findByStudentId('sibling')).not.toBeNull();
  });

  it('keeps staff permissions when a staff member is also a guardian', async () => {
    const parent = (await c.userRepository.findById('usr-guardian-01'))!;
    const { User } = await import('../../src/core/domain/user/User');
    await c.userRepository.save(User.create({ ...parent.toJSON(), passwordHash: parent.passwordHash, role: UserRole.DEPUTY_HEAD_TEACHER }, parent.id));
    await transfer();
    expect((await c.userRepository.findById(parent.id))!.status).toBe(UserStatus.ACTIVE);
  });

  it('restores saved report cards and parent access together with the active learner', async () => {
    const student = (await c.studentRepository.findById('student-001'))!;
    const report = CBCReportCard.create({ studentId: student.id, termId: 'term-2026-1', academicYearId: 'year-2026', gradeLevel: student.gradeLevel,
      learningAreaAssessments: [], coreCompetencyAssessments: [], valueAssessments: [], attendanceDaysPresent: 17, attendanceDaysTotal: 20,
      classTeacherRemarks: 'Original remarks', headTeacherRemarks: 'Steady progress', overallAverageScore: 73, overallPerformanceLevel: PerformanceLevel.MEETING_EXPECTATIONS,
    }, 'transfer-report');
    await c.CBCAssessmentRepository.saveReportCard(report);
    const archived = await transfer();
    expect(await c.CBCAssessmentRepository.findReportCardsByStudent(student.id)).toHaveLength(0);
    await c.studentUseCases.restoreStudent(archived.id, actor);
    expect((await c.studentRepository.findById(student.id))!.status).toBe(StudentStatus.ACTIVE);
    expect((await c.userRepository.findById('usr-guardian-01'))!.status).toBe(UserStatus.ACTIVE);
    expect((await c.CBCAssessmentRepository.findReportCardById(report.id))!.toJSON()).toMatchObject({ classTeacherRemarks: 'Original remarks', attendanceSummary: { present: 17, total: 20 } });
    expect(await c.deletedStudentRepository.findById(archived.id)).toBeNull();
  });

  it('uses the school policy for new archives and leaves automatic deletion off by default', async () => {
    const defaults = await c.studentUseCases.archiveRetention!.get(actor);
    expect(defaults.autoDeleteEnabled).toBe(false);
    await c.studentUseCases.archiveRetention!.save(actor, { retentionDays: 90, autoDeleteEnabled: false });
    const archived = await transfer();
    expect(archived.retentionDays).toBe(90);
    const days = (new Date(archived.retentionExpiresAt!).getTime() - archived.archivedAt.getTime()) / 86400000;
    expect(days).toBeCloseTo(90, 3);
    expect(await c.studentUseCases.archiveRetention!.purgeExpired(new Date('2100-01-01'))).toEqual([]);
    expect(await c.deletedStudentRepository.findById(archived.id)).not.toBeNull();
  });

  it('can apply a changed duration to existing archives using their original archive date', async () => {
    const archived = await transfer();
    const savePolicy = c.deletedStudentRepository.saveRetentionPolicy.bind(c.deletedStudentRepository);
    jest.spyOn(c.deletedStudentRepository, 'saveRetentionPolicy').mockImplementation(async policy => {
      // SQL storage requires timestamps on both the temporary paused policy and final policy.
      expect(Number.isFinite(Date.parse(policy.updatedAt || ''))).toBe(true);
      await savePolicy(policy);
    });
    const originalDate = archived.archivedAt;
    await c.studentUseCases.archiveRetention!.save(actor, { retentionDays: 30, autoDeleteEnabled: false, applyToExisting: true });
    const updated = (await c.deletedStudentRepository.findById(archived.id))!;
    expect(updated.archivedAt).toEqual(originalDate);
    expect(new Date(updated.retentionExpiresAt!).getTime()).toBe(originalDate.getTime() + 30 * 86400000);
  });

  it('keeps automatic cleanup disabled if updating existing archive expiry dates fails', async () => {
    await transfer();
    await c.studentUseCases.archiveRetention!.save(actor, { retentionDays: 90, autoDeleteEnabled: true });
    jest.spyOn(c.deletedStudentRepository, 'save').mockRejectedValueOnce(new Error('Archive update failed'));
    await expect(c.studentUseCases.archiveRetention!.save(actor, { retentionDays: 1, autoDeleteEnabled: true, applyToExisting: true })).rejects.toThrow('Archive update failed');
    expect((await c.studentUseCases.archiveRetention!.get(actor)).autoDeleteEnabled).toBe(false);
    expect(await c.studentUseCases.archiveRetention!.purgeExpired(new Date('2100-01-01'))).toEqual([]);
  });

  it('does not shorten existing archive dates when applying a policy only to future archives', async () => {
    const archived = await transfer();
    const expiry = archived.retentionExpiresAt;
    await c.studentUseCases.archiveRetention!.save(actor, { retentionDays: 1, autoDeleteEnabled: true });
    expect((await c.deletedStudentRepository.findById(archived.id))!.retentionExpiresAt).toEqual(expiry);
    expect(await c.studentUseCases.archiveRetention!.purgeExpired(new Date(Date.now() + 2 * 86400000))).toEqual([]);
  });

  it('automatically deletes expired archives only for schools that enabled cleanup', async () => {
    const archived = await transfer();
    const other = DeletedStudent.create({ ...archived.toJSON(), schoolId: 'other-school', studentId: 'other-learner' }, 'other-archive');
    await c.deletedStudentRepository.save(other);
    await c.studentUseCases.archiveRetention!.save(actor, { retentionDays: 1, autoDeleteEnabled: true, applyToExisting: true });
    const deleted = await c.studentUseCases.archiveRetention!.purgeExpired(new Date(Date.now() + 2 * 86400000));
    expect(deleted).toEqual([{ id: archived.id, schoolId: actor.schoolId }]);
    expect(await c.deletedStudentRepository.findById(other.id)).not.toBeNull();
  });

  it('keeps the recovery snapshot if restoration has already recreated the active learner', async () => {
    const student = (await c.studentRepository.findById('student-001'))!;
    const archived = await transfer();
    await c.studentRepository.save(student);
    await c.studentUseCases.archiveRetention!.save(actor, { retentionDays: 1, autoDeleteEnabled: true, applyToExisting: true });
    expect(await c.studentUseCases.archiveRetention!.purgeExpired(new Date('2100-01-01'))).toEqual([]);
    await expect(c.studentUseCases.permanentDeleteStudent(archived.id, actor)).rejects.toThrow('active records');
    // A restoration can be retried without losing its snapshot to an admission-number conflict.
    await expect(c.studentUseCases.restoreStudent(archived.id, actor)).resolves.toBeDefined();
  });

  it('scopes View, Restore, Delete and policy updates to the authenticated school', async () => {
    const archived = await transfer();
    const outsider = { ...actor, schoolId: 'other-school' };
    await expect(c.studentUseCases.getDeletedStudentById(archived.id, outsider)).rejects.toThrow('access denied');
    await expect(c.studentUseCases.restoreStudent(archived.id, outsider)).rejects.toThrow('access denied');
    await expect(c.studentUseCases.permanentDeleteStudent(archived.id, outsider)).rejects.toThrow('access denied');
    await expect(c.studentUseCases.getArchiveCompletenessReport(archived.id, outsider)).rejects.toThrow('access denied');
    await expect(c.studentUseCases.archiveRetention!.save({ ...actor, role: UserRole.PARENT }, { retentionDays: 1, autoDeleteEnabled: true })).rejects.toThrow('administrator');
    for (const retentionDays of [0, -1, 1.5, 36501, NaN]) await expect(c.studentUseCases.archiveRetention!.save(actor, { retentionDays, autoDeleteEnabled: true })).rejects.toThrow('whole days');
  });

  it('waits for restoration before a cleanup check can delete the same dossier', async () => {
    const student = (await c.studentRepository.findById('student-001'))!;
    const archived = await transfer();
    await c.studentUseCases.archiveRetention!.save(actor, { retentionDays: 1, autoDeleteEnabled: true, applyToExisting: true });
    let release!: () => void;
    let entered!: () => void;
    const ready = new Promise<void>(resolve => { entered = resolve; });
    const gate = new Promise<void>(resolve => { release = resolve; });
    const restoration = c.studentUseCases.archiveRetention!.withArchiveLock(archived.id, async () => {
      entered(); await gate; await c.studentRepository.save(student);
    });
    await ready;
    const sweep = c.studentUseCases.archiveRetention!.purgeExpired(new Date('2100-01-01'));
    release(); await restoration;
    expect(await sweep).toEqual([]);
    expect(await c.deletedStudentRepository.findById(archived.id)).not.toBeNull();
  });

  it('allows an explicit administrator Delete action independently of automatic expiry', async () => {
    const archived = await transfer();
    await c.studentUseCases.permanentDeleteStudent(archived.id, { ...actor, role: UserRole.SCHOOL_ADMIN });
    expect(await c.deletedStudentRepository.findById(archived.id)).toBeNull();
  });
});
