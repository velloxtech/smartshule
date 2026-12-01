import { ArchiveRetentionPolicy, archiveExpiry, defaultArchiveRetentionPolicy } from '../../core/domain/user/ArchiveRetentionPolicy';
import { IDeletedStudentRepository } from '../../core/ports/repositories/IDeletedStudentRepository';
import { IStudentRepository } from '../../core/ports/repositories/IStudentRepository';
import { ForbiddenError, ValidationError } from '../../core/domain/shared/Errors';
import { UserRole } from '../../core/domain/user/User';

export interface ArchiveActor { userId: string; schoolId?: string; role: UserRole }
export class ArchiveRetentionService {
  private archiveTasks = new Map<string, Promise<void>>();
  async withArchiveLock<T>(id: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.archiveTasks.get(id) || Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const tail = previous.then(() => gate);
    this.archiveTasks.set(id, tail);
    await previous;
    try { return await operation(); }
    finally { release(); if (this.archiveTasks.get(id) === tail) this.archiveTasks.delete(id); }
  }
  constructor(private archives: IDeletedStudentRepository, private students: IStudentRepository) {}
  private school(actor: ArchiveActor): string {
    if (!actor?.schoolId || ![UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN].includes(actor.role))
      throw new ForbiddenError('School administrator access is required for archive policies.');
    return actor.schoolId;
  }
  async getForSchool(schoolId: string) {
    return await this.archives.getRetentionPolicy(schoolId) || defaultArchiveRetentionPolicy(schoolId);
  }
  async get(actor: ArchiveActor) { return this.getForSchool(this.school(actor)); }
  async save(actor: ArchiveActor, input: { retentionDays: number; autoDeleteEnabled: boolean; applyToExisting?: boolean }) {
    const schoolId = this.school(actor);
    if (!Number.isInteger(input.retentionDays) || input.retentionDays < 1 || input.retentionDays > 36500)
      throw new ValidationError('Retention must be between 1 and 36500 whole days.');
    if (typeof input.autoDeleteEnabled !== 'boolean' || (input.applyToExisting !== undefined && typeof input.applyToExisting !== 'boolean'))
      throw new ValidationError('Archive policy options must be true or false.');
    if (input.applyToExisting) {
      // Keep cleanup paused if rewriting existing expiry dates fails partway through.
      const previous = await this.getForSchool(schoolId);
      await this.archives.saveRetentionPolicy({ ...previous, autoDeleteEnabled: false, updatedAt: new Date().toISOString(), updatedByUserId: actor.userId });
      for (const row of await this.archives.findAll({ schoolId })) {
        await this.withArchiveLock(row.id, async () => {
          const current = await this.archives.findById(row.id);
          if (!current || current.schoolId !== schoolId) return;
          current.setRetentionDays(input.retentionDays);
          await this.archives.save(current);
        });
      }
    }
    const policy: ArchiveRetentionPolicy = { schoolId, retentionDays: input.retentionDays,
      autoDeleteEnabled: input.autoDeleteEnabled, updatedAt: new Date().toISOString(), updatedByUserId: actor.userId };
    await this.archives.saveRetentionPolicy(policy);
    return policy;
  }
  async purgeExpired(now = new Date()) {
    const policies = new Map<string, ArchiveRetentionPolicy>();
    const deleted: Array<{ id: string; schoolId: string }> = [];
    for (const row of await this.archives.findAll()) {
      let policy = policies.get(row.schoolId);
      if (!policy) { policy = await this.getForSchool(row.schoolId); policies.set(row.schoolId, policy); }
      if (!policy.autoDeleteEnabled) continue;
      await this.withArchiveLock(row.id, async () => {
        const current = await this.archives.findById(row.id);
        if (!current || current.schoolId !== row.schoolId) return;
        // Honor an administrator turning cleanup off while a batch is running.
        if (!(await this.getForSchool(current.schoolId)).autoDeleteEnabled) return;
        const expiry = current.retentionExpiresAt || archiveExpiry(current.archivedAt, current.retentionDays);
        if (new Date(expiry).getTime() > now.getTime() || !Number.isFinite(new Date(expiry).getTime())) return;
        // A partially completed restoration must retain its recovery snapshot.
        if (await this.students.findById(current.studentId)) return;
        await this.archives.delete(current.id);
        deleted.push({ id: current.id, schoolId: current.schoolId });
      });
    }
    return deleted;
  }
}
