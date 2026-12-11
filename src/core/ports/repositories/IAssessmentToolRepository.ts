import { AssessmentToolSession } from '../../domain/cbc/AssessmentTool';

export interface AssessmentToolFilter {
  teacherId?: string;
  academicYearId?: string;
  termId?: string;
  classRoomId?: string;
  streamId?: string;
  learningAreaId?: string;
  toolType?: string;
  status?: string;
  studentId?: string;
}

export interface IAssessmentToolRepository {
  list(schoolId: string, filters?: AssessmentToolFilter): Promise<AssessmentToolSession[]>;
  findById(schoolId: string, id: string): Promise<AssessmentToolSession | null>;
  save(session: AssessmentToolSession): Promise<void>;
  delete(schoolId: string, id: string): Promise<void>;
}
