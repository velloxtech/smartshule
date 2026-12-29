import { Pool } from 'pg';
import {
  IProgressPhotoDeletionRequestRepository,
  ProgressPhotoDeletionRequest,
  ProgressPhotoDeletionRequestFilter,
} from '../../../core/ports/repositories/IProgressPhotoDeletionRequestRepository';

function mapRow(row: any): ProgressPhotoDeletionRequest {
  return {id:row.id,schoolId:row.school_id,photoId:row.photo_id,studentId:row.student_id,photoTitle:row.photo_title,requesterUserId:row.requester_user_id,reason:row.reason,status:row.status,reviewComment:row.review_comment||undefined,reviewedByUserId:row.reviewed_by_user_id||undefined,requestedAt:row.requested_at,reviewedAt:row.reviewed_at||undefined};
}

export class PostgresProgressPhotoDeletionRequestRepository implements IProgressPhotoDeletionRequestRepository {
  constructor(private readonly pool: Pool) {}
  async create(request: ProgressPhotoDeletionRequest) {
    const result=await this.pool.query(`INSERT INTO visual_portfolio_deletion_requests(id,school_id,photo_id,student_id,photo_title,requester_user_id,reason,status,requested_at) VALUES($1,$2,$3,$4,$5,$6,$7,'PENDING',$8) RETURNING *`,[request.id,request.schoolId,request.photoId,request.studentId,request.photoTitle,request.requesterUserId,request.reason,request.requestedAt]);
    return mapRow(result.rows[0]);
  }
  async findById(id: string) { const result=await this.pool.query('SELECT * FROM visual_portfolio_deletion_requests WHERE id=$1',[id]);return result.rows[0]?mapRow(result.rows[0]):null; }
  async findPendingByPhoto(schoolId: string, photoId: string) { const result=await this.pool.query(`SELECT * FROM visual_portfolio_deletion_requests WHERE school_id=$1 AND photo_id=$2 AND status='PENDING'`,[schoolId,photoId]);return result.rows[0]?mapRow(result.rows[0]):null; }
  async findMany(filter: ProgressPhotoDeletionRequestFilter) {
    const values: unknown[]=[filter.schoolId],where=['school_id=$1'];
    for(const [column,value] of [['requester_user_id',filter.requesterUserId],['photo_id',filter.photoId],['student_id',filter.studentId],['status',filter.status]] as const) if(value){values.push(value);where.push(`${column}=$${values.length}`);}
    const result=await this.pool.query(`SELECT * FROM visual_portfolio_deletion_requests WHERE ${where.join(' AND ')} ORDER BY requested_at DESC`,values);return result.rows.map(mapRow);
  }
  async update(request: ProgressPhotoDeletionRequest) {
    const result=await this.pool.query(`UPDATE visual_portfolio_deletion_requests SET status=$2,review_comment=$3,reviewed_by_user_id=$4,reviewed_at=$5 WHERE id=$1 AND school_id=$6 RETURNING *`,[request.id,request.status,request.reviewComment||null,request.reviewedByUserId||null,request.reviewedAt||null,request.schoolId]);
    if(!result.rows[0]) throw new Error('Deletion request not found.');return mapRow(result.rows[0]);
  }
}
