import { ArchiveRetentionPolicy } from '../../domain/user/ArchiveRetentionPolicy';
import { DeletedStudent } from '../../domain/user/DeletedStudent';

export interface DeletedStudentFilterCriteria {
  schoolId?: string;
  search?: string;
  gradeLevel?: string;
}

export interface IDeletedStudentRepository {
  getRetentionPolicy(schoolId: string): Promise<ArchiveRetentionPolicy | null>;
  saveRetentionPolicy(policy: ArchiveRetentionPolicy): Promise<void>;
  save(deletedStudent: DeletedStudent): Promise<void>;
  findById(id: string): Promise<DeletedStudent | null>;
  findByStudentId(studentId: string): Promise<DeletedStudent | null>;
  findByAdmissionNumber(admissionNumber: string, schoolId?: string): Promise<DeletedStudent | null>;
  findAll(filters?: DeletedStudentFilterCriteria): Promise<DeletedStudent[]>;
  delete(id: string): Promise<void>;
}
