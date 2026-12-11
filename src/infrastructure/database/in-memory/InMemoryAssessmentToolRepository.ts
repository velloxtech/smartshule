import { AssessmentToolSession } from '../../../core/domain/cbc/AssessmentTool';
import { AssessmentToolFilter, IAssessmentToolRepository } from '../../../core/ports/repositories/IAssessmentToolRepository';

export class InMemoryAssessmentToolRepository implements IAssessmentToolRepository {
  private readonly records = new Map<string, AssessmentToolSession>();

  public async list(schoolId: string, filters: AssessmentToolFilter = {}): Promise<AssessmentToolSession[]> {
    return structuredClone(
      Array.from(this.records.values())
        .filter((session) => {
          if (session.schoolId !== schoolId) return false;
          if (filters.teacherId && session.teacherId !== filters.teacherId) return false;
          if (filters.academicYearId && session.academicYearId !== filters.academicYearId) return false;
          if (filters.termId && session.termId !== filters.termId) return false;
          if (filters.classRoomId && session.classRoomId !== filters.classRoomId) return false;
          if (filters.streamId && session.streamId !== filters.streamId) return false;
          if (filters.learningAreaId && session.learningAreaId !== filters.learningAreaId) return false;
          if (filters.toolType && session.toolType !== filters.toolType) return false;
          if (filters.status && session.status !== filters.status) return false;
          if (filters.studentId && !session.entries?.some((entry) => entry.studentId === filters.studentId)) return false;
          return true;
        })
        .sort((a, b) => b.assessmentDate.localeCompare(a.assessmentDate) || b.updatedAt.localeCompare(a.updatedAt))
    );
  }

  public async findById(schoolId: string, id: string): Promise<AssessmentToolSession | null> {
    const row = this.records.get(id);
    if (!row || row.schoolId !== schoolId) return null;
    return structuredClone(row);
  }

  public async save(session: AssessmentToolSession): Promise<void> {
    this.records.set(session.id, structuredClone(session));
  }

  public async delete(schoolId: string, id: string): Promise<void> {
    const existing = this.records.get(id);
    if (existing && existing.schoolId === schoolId) {
      this.records.delete(id);
    }
  }
}
