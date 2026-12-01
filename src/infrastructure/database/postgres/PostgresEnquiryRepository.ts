import { Pool } from 'pg';
import { IEnquiryRepository } from '../../../core/ports/repositories/IEnquiryRepository';
import { Enquiry, EnquiryFilters, EnquiryNote, EnquiryStatus, EnquiryReplyResult, emptyEnquiryCounts } from '../../../core/domain/admissions/Enquiry';
export const ENQUIRY_SCHEMA = `CREATE TABLE IF NOT EXISTS admissions_enquiries (
  id TEXT PRIMARY KEY, school_id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT,
  message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','IN_PROGRESS','AWAITING_PARENT','RESOLVED','CLOSED')),
  notes JSONB NOT NULL DEFAULT '[]'::jsonb, notification_status TEXT NOT NULL DEFAULT 'PENDING', version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admissions_enquiries_school_status ON admissions_enquiries(school_id,status,created_at DESC);`;
export class PostgresEnquiryRepository implements IEnquiryRepository {
  constructor(private readonly pool: Pool) {}
  private map(row: any): Enquiry { return { id: row.id, schoolId: row.school_id, name: row.name, email: row.email, phone: row.phone || undefined, message: row.message, status: row.status, notes: typeof row.notes === 'string' ? JSON.parse(row.notes) : row.notes, notificationStatus: row.notification_status, version: Number(row.version), createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString() }; }
  async create(entry: Enquiry) { await this.pool.query('INSERT INTO admissions_enquiries (id,school_id,name,email,phone,message,status,notes,notification_status,version,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12)', [entry.id, entry.schoolId, entry.name, entry.email, entry.phone || null, entry.message, entry.status, JSON.stringify(entry.notes), entry.notificationStatus, entry.version, entry.createdAt, entry.updatedAt]); }
  async findById(schoolId: string, id: string) { const result = await this.pool.query('SELECT * FROM admissions_enquiries WHERE school_id=$1 AND id=$2', [schoolId, id]); return result.rows[0] ? this.map(result.rows[0]) : null; }
  async list(schoolId: string, filters: EnquiryFilters) {
    const where = `school_id=$1 AND ($2::text IS NULL OR status=$2) AND ($3::text='' OR position(lower($3) in lower(concat_ws(' ',name,email,phone,message)))>0)`;
    const values = [schoolId, filters.status || null, filters.search || ''];
    const [rows, total, groups] = await Promise.all([
      this.pool.query(`SELECT * FROM admissions_enquiries WHERE ${where} ORDER BY created_at DESC,id DESC LIMIT $4 OFFSET $5`, [...values, filters.limit, filters.offset]),
      this.pool.query(`SELECT count(*) AS count FROM admissions_enquiries WHERE ${where}`, values),
      this.pool.query('SELECT status,count(*) AS count FROM admissions_enquiries WHERE school_id=$1 GROUP BY status', [schoolId]),
    ]);
    const counts = emptyEnquiryCounts(); groups.rows.forEach(row => { if (row.status in counts) counts[row.status as EnquiryStatus] = Number(row.count); });
    return { items: rows.rows.map(row => this.map(row)), total: Number(total.rows[0]?.count || 0), counts };
  }
  async update(schoolId: string, id: string, version: number, status: EnquiryStatus, note: EnquiryNote) {
    const result = await this.pool.query('UPDATE admissions_enquiries SET status=$4,notes=notes || $5::jsonb,updated_at=$6,version=version+1 WHERE school_id=$1 AND id=$2 AND version=$3 RETURNING *', [schoolId, id, version, status, JSON.stringify([note]), note.createdAt]);
    return result.rows[0] ? this.map(result.rows[0]) : null;
  }
  async completeReply(schoolId: string, id: string, noteId: string, reservedVersion: number, result: EnquiryReplyResult, statusAfterReply?: EnquiryStatus) {
    const updated = await this.pool.query(`UPDATE admissions_enquiries SET
      notes=(SELECT jsonb_agg(CASE WHEN item->>'id'=$3 THEN item || $4::jsonb || CASE WHEN version=$5 AND $6::text IS NOT NULL THEN jsonb_build_object('status',$6::text) ELSE '{}'::jsonb END ELSE item END ORDER BY ordinal)
        FROM jsonb_array_elements(notes) WITH ORDINALITY AS history(item,ordinal)),
      status=CASE WHEN version=$5 AND $6::text IS NOT NULL THEN $6 ELSE status END,
      updated_at=$7, version=version+1
      WHERE school_id=$1 AND id=$2 AND EXISTS (SELECT 1 FROM jsonb_array_elements(notes) AS item WHERE item->>'id'=$3 AND item->>'deliveryStatus'='SENDING') RETURNING *`,
      [schoolId, id, noteId, JSON.stringify(result), reservedVersion, statusAfterReply || null, result.completedAt]);
    return updated.rows[0] ? this.map(updated.rows[0]) : null;
  }
  async setNotificationStatus(schoolId: string, id: string, status: Enquiry['notificationStatus']) { await this.pool.query('UPDATE admissions_enquiries SET notification_status=$3 WHERE school_id=$1 AND id=$2', [schoolId, id, status]); }
}
