import mongoose from 'mongoose';
import { AssessmentToolSession } from '../../../core/domain/cbc/AssessmentTool';
import { AssessmentToolFilter, IAssessmentToolRepository } from '../../../core/ports/repositories/IAssessmentToolRepository';

const schema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    schoolId: { type: String, required: true },
    teacherId: String,
    toolType: String,
    academicYearId: String,
    termId: String,
    classRoomId: String,
    streamId: String,
    learningAreaId: String,
    status: String,
    parentVisible: Boolean,
    assessmentDate: String,
    body: mongoose.Schema.Types.Mixed,
  },
  { versionKey: false }
);
schema.index({ schoolId: 1, academicYearId: 1, termId: 1 });

const Model = mongoose.models.AssessmentToolRecord || mongoose.model('AssessmentToolRecord', schema);

export class MongoAssessmentToolRepository implements IAssessmentToolRepository {
  public async list(schoolId: string, filters: AssessmentToolFilter = {}): Promise<AssessmentToolSession[]> {
    const query: Record<string, any> = { schoolId };
    if (filters.teacherId) query.teacherId = filters.teacherId;
    if (filters.academicYearId) query.academicYearId = filters.academicYearId;
    if (filters.termId) query.termId = filters.termId;
    if (filters.classRoomId) query.classRoomId = filters.classRoomId;
    if (filters.streamId) query.streamId = filters.streamId;
    if (filters.learningAreaId) query.learningAreaId = filters.learningAreaId;
    if (filters.toolType) query.toolType = filters.toolType;
    if (filters.status) query.status = filters.status;
    if (filters.studentId) query['body.entries.studentId'] = filters.studentId;
    const rows = await Model.find(query).lean();
    return rows.map((row: any) => row.body as AssessmentToolSession);
  }

  public async findById(schoolId: string, id: string): Promise<AssessmentToolSession | null> {
    const row: any = await Model.findOne({ schoolId, id }).lean();
    return (row?.body as AssessmentToolSession) || null;
  }

  public async save(session: AssessmentToolSession): Promise<void> {
    const data = {
      id: session.id,
      schoolId: session.schoolId,
      teacherId: session.teacherId,
      toolType: session.toolType,
      academicYearId: session.academicYearId,
      termId: session.termId,
      classRoomId: session.classRoomId,
      streamId: session.streamId,
      learningAreaId: session.learningAreaId,
      status: session.status,
      parentVisible: session.parentVisible,
      assessmentDate: session.assessmentDate,
      body: session,
    };
    await Model.updateOne({ id: session.id, schoolId: session.schoolId }, { $set: data }, { upsert: true });
  }

  public async delete(schoolId: string, id: string): Promise<void> {
    await Model.deleteOne({ id, schoolId });
  }
}
