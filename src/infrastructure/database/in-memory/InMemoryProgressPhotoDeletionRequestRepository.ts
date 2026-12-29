import {
  IProgressPhotoDeletionRequestRepository,
  ProgressPhotoDeletionRequest,
  ProgressPhotoDeletionRequestFilter,
} from '../../../core/ports/repositories/IProgressPhotoDeletionRequestRepository';

export class InMemoryProgressPhotoDeletionRequestRepository implements IProgressPhotoDeletionRequestRepository {
  private rows = new Map<string, ProgressPhotoDeletionRequest>();
  async create(request: ProgressPhotoDeletionRequest) {
    if (await this.findPendingByPhoto(request.schoolId, request.photoId)) throw new Error('A pending deletion request already exists for this photo.');
    this.rows.set(request.id, {...request}); return {...request};
  }
  async findById(id: string) { const row=this.rows.get(id); return row ? {...row} : null; }
  async findPendingByPhoto(schoolId: string, photoId: string) {
    const row=[...this.rows.values()].find(item=>item.schoolId===schoolId&&item.photoId===photoId&&item.status==='PENDING');
    return row ? {...row} : null;
  }
  async findMany(filter: ProgressPhotoDeletionRequestFilter) {
    return [...this.rows.values()].filter(row=>row.schoolId===filter.schoolId&&(!filter.requesterUserId||row.requesterUserId===filter.requesterUserId)&&(!filter.photoId||row.photoId===filter.photoId)&&(!filter.studentId||row.studentId===filter.studentId)&&(!filter.status||row.status===filter.status)).sort((a,b)=>new Date(b.requestedAt).getTime()-new Date(a.requestedAt).getTime()).map(row=>({...row}));
  }
  async update(request: ProgressPhotoDeletionRequest) {
    if (!this.rows.has(request.id)) throw new Error('Deletion request not found.');
    this.rows.set(request.id,{...request}); return {...request};
  }
}
