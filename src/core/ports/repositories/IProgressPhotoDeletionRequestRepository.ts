export type ProgressPhotoDeletionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ProgressPhotoDeletionRequest {
  id: string;
  schoolId: string;
  photoId: string;
  studentId: string;
  photoTitle: string;
  requesterUserId: string;
  reason: string;
  status: ProgressPhotoDeletionStatus;
  reviewComment?: string;
  reviewedByUserId?: string;
  requestedAt: Date | string;
  reviewedAt?: Date | string;
}

export interface ProgressPhotoDeletionRequestFilter {
  schoolId: string;
  requesterUserId?: string;
  photoId?: string;
  studentId?: string;
  status?: ProgressPhotoDeletionStatus;
}

export interface IProgressPhotoDeletionRequestRepository {
  create(request: ProgressPhotoDeletionRequest): Promise<ProgressPhotoDeletionRequest>;
  findById(id: string): Promise<ProgressPhotoDeletionRequest | null>;
  findPendingByPhoto(schoolId: string, photoId: string): Promise<ProgressPhotoDeletionRequest | null>;
  findMany(filter: ProgressPhotoDeletionRequestFilter): Promise<ProgressPhotoDeletionRequest[]>;
  update(request: ProgressPhotoDeletionRequest): Promise<ProgressPhotoDeletionRequest>;
}
