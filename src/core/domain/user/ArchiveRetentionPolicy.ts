export interface ArchiveRetentionPolicy {
  schoolId: string;
  retentionDays: number;
  autoDeleteEnabled: boolean;
  updatedAt?: string;
  updatedByUserId?: string;
}

export const defaultArchiveRetentionPolicy = (schoolId: string): ArchiveRetentionPolicy => ({
  schoolId, retentionDays: 2557, autoDeleteEnabled: false,
});

export const archiveExpiry = (archivedAt: Date, days: number) =>
  new Date(new Date(archivedAt).getTime() + days * 24 * 60 * 60 * 1000);
