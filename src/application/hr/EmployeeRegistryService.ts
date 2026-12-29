import { Pool } from 'pg';
import { randomUUID, createCipheriv, createDecipheriv, randomBytes } from 'crypto';

export interface HrActor { userId: string; schoolId: string; role: string }
export interface EmployeeDraft {
  userId: string; teacherId?: string; employeeCategory?: string; employmentType?: string;
  employmentStatus?: string; jobTitle?: string; department?: string; startDate?: string;
  contractStartDate?: string; contractEndDate?: string; reportingManagerUserId?: string;
  profileData?: Record<string, unknown>; completionStatus?: 'DRAFT' | 'IN_PROGRESS' | 'COMPLETE';
}
export interface ComplianceDraft { employeeProfileId?: string; agency: string; recordType: string; obligationName: string; period?: string; status?: string; dueDate?: string; submittedAt?: string; paidAt?: string; expiresAt?: string; filingReference?: string; paymentReference?: string; responsibleUserId?: string; evidenceMetadata?: Record<string, unknown> }

/** School-scoped employee registry operations. User identity remains in the existing users table. */
export class EmployeeRegistryService {
  constructor(private readonly pool: Pool) {}

  private encryptionKey(): Buffer {
    const configured = process.env.HR_DATA_ENCRYPTION_KEY || '';
    if (!configured) throw new Error('HR_DATA_ENCRYPTION_KEY is required before saving confidential employee details.');
    if (/^[a-f\d]{64}$/i.test(configured)) return Buffer.from(configured, 'hex');
    try { const decoded = Buffer.from(configured, 'base64'); if (decoded.length === 32) return decoded; } catch {}
    throw new Error('HR_DATA_ENCRYPTION_KEY must be exactly 32 bytes encoded as 64 hex characters or base64.');
  }
  private encryptProfileData(data: Record<string, unknown>): string {
    const key = this.encryptionKey(), iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
    return JSON.stringify({ __encrypted: `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${encrypted.toString('base64')}` });
  }
  private decryptProfileData(row: any) {
    const value = row.profile_data;
    if (!value?.__encrypted) return row;
    const [, version, iv, tag, ciphertext] = value.__encrypted.match(/^(v1):([^:]+):([^:]+):(.+)$/) || [];
    if (version !== 'v1') throw new Error('Unsupported employee data encryption version.');
    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return { ...row, profile_data: JSON.parse(Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8')) };
  }

  async list(actor: HrActor, filters: { q?: string; status?: string; category?: string } = {}) {
    const values: unknown[] = [actor.schoolId];
    const where = ['e.school_id = $1'];
    if (filters.status) { values.push(filters.status); where.push(`e.employment_status = $${values.length}`); }
    if (filters.category) { values.push(filters.category); where.push(`e.employee_category = $${values.length}`); }
    if (filters.q?.trim()) { values.push(`%${filters.q.trim()}%`); where.push(`(e.employee_number ILIKE $${values.length} OR e.job_title ILIKE $${values.length} OR e.department ILIKE $${values.length} OR u.first_name || ' ' || u.last_name ILIKE $${values.length} OR u.email ILIKE $${values.length})`); }
    const result = await this.pool.query(`SELECT e.id,e.school_id,e.user_id,e.teacher_id,e.employee_number,e.employee_category,e.employment_type,e.employment_status,e.job_title,e.department,e.start_date,e.contract_start_date,e.contract_end_date,e.reporting_manager_user_id,e.completion_status,e.created_at,e.updated_at,u.first_name,u.last_name,u.email,u.phone,u.role,t.tsc_number FROM employee_profiles e JOIN users u ON u.id=e.user_id LEFT JOIN teachers t ON t.id=e.teacher_id WHERE ${where.join(' AND ')} ORDER BY u.last_name, u.first_name`, values);
    return result.rows;
  }

  async get(actor: HrActor, id: string) {
    const result = await this.pool.query(`SELECT e.*, u.first_name, u.last_name, u.email, u.phone, u.role, t.tsc_number FROM employee_profiles e JOIN users u ON u.id=e.user_id LEFT JOIN teachers t ON t.id=e.teacher_id WHERE e.school_id=$1 AND e.id=$2`, [actor.schoolId, id]);
    return result.rows[0] ? this.decryptProfileData(result.rows[0]) : null;
  }

  async candidates(actor: HrActor, q = '') {
    const result = await this.pool.query(`SELECT u.id,u.first_name,u.last_name,u.email,u.role,t.id AS teacher_id FROM users u LEFT JOIN teachers t ON t.user_id=u.id WHERE u.school_id=$1 AND u.role NOT IN ('PARENT','GUARDIAN','STUDENT') AND ($2='' OR u.first_name || ' ' || u.last_name ILIKE $3 OR u.email ILIKE $3) AND NOT EXISTS (SELECT 1 FROM employee_profiles e WHERE e.school_id=u.school_id AND e.user_id=u.id) ORDER BY u.last_name,u.first_name LIMIT 100`, [actor.schoolId, q.trim(), `%${q.trim()}%`]);
    return result.rows;
  }

  async compliance(actor: HrActor) {
    const result = await this.pool.query(`SELECT c.id,c.school_id,c.employee_profile_id,c.agency,c.record_type,c.obligation_name,c.period,c.status,c.due_date,c.submitted_at,c.paid_at,c.expires_at,c.filing_reference,c.payment_reference,c.responsible_user_id,c.created_at,c.updated_at,u.first_name AS responsible_first_name,u.last_name AS responsible_last_name,e.employee_number FROM hr_compliance_records c LEFT JOIN users u ON u.id=c.responsible_user_id LEFT JOIN employee_profiles e ON e.id=c.employee_profile_id AND e.school_id=c.school_id WHERE c.school_id=$1 ORDER BY c.due_date NULLS LAST,c.updated_at DESC`, [actor.schoolId]);
    return result.rows;
  }
  async saveCompliance(actor: HrActor, draft: ComplianceDraft, id?: string) {
    if (draft.status === 'SUBMITTED' && (!draft.submittedAt || !draft.filingReference)) throw new Error('A filing date and agency reference are required before recording submission.');
    if (draft.status === 'PAID' && (!draft.paidAt || !draft.paymentReference)) throw new Error('A payment date and payment reference are required before recording a remittance.');
    if (draft.status === 'COMPLIANT' && (!draft.responsibleUserId || !draft.evidenceMetadata || Object.keys(draft.evidenceMetadata).length === 0 || (!draft.filingReference && !draft.paymentReference))) throw new Error('A responsible officer, reference, and evidence details are required before marking an obligation compliant.');
    const evidence = this.encryptProfileData(draft.evidenceMetadata || {});
    const client=await this.pool.connect();
    try {
      await client.query('BEGIN');
      if (draft.employeeProfileId) { const employee = await client.query('SELECT id FROM employee_profiles WHERE id=$1 AND school_id=$2',[draft.employeeProfileId,actor.schoolId]); if (!employee.rows[0]) throw new Error('Employee profile is outside this school.'); }
      if (draft.responsibleUserId) { const responsible = await client.query('SELECT id FROM users WHERE id=$1 AND school_id=$2',[draft.responsibleUserId,actor.schoolId]); if (!responsible.rows[0]) throw new Error('Responsible officer is outside this school.'); }
      const recordId=id||randomUUID();
      const result=id
       ? await client.query(`UPDATE hr_compliance_records SET employee_profile_id=$3,agency=$4,record_type=$5,obligation_name=$6,period=$7,status=$8,due_date=$9,submitted_at=$10,paid_at=$11,expires_at=$12,filing_reference=$13,payment_reference=$14,responsible_user_id=$15,evidence_metadata=$16::jsonb,updated_by_user_id=$17,updated_at=now() WHERE id=$1 AND school_id=$2 RETURNING *`,[id,actor.schoolId,draft.employeeProfileId||null,draft.agency,draft.recordType,draft.obligationName,draft.period||null,draft.status||'PENDING',draft.dueDate||null,draft.submittedAt||null,draft.paidAt||null,draft.expiresAt||null,draft.filingReference||null,draft.paymentReference||null,draft.responsibleUserId||null,evidence,actor.userId])
       : await client.query(`INSERT INTO hr_compliance_records(id,school_id,employee_profile_id,agency,record_type,obligation_name,period,status,due_date,submitted_at,paid_at,expires_at,filing_reference,payment_reference,responsible_user_id,evidence_metadata,created_by_user_id,updated_by_user_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17,$17) RETURNING *`,[recordId,actor.schoolId,draft.employeeProfileId||null,draft.agency,draft.recordType,draft.obligationName,draft.period||null,draft.status||'PENDING',draft.dueDate||null,draft.submittedAt||null,draft.paidAt||null,draft.expiresAt||null,draft.filingReference||null,draft.paymentReference||null,draft.responsibleUserId||null,evidence,actor.userId]);
      if (!result.rows[0]) throw new Error('Compliance record not found.');
      await client.query('INSERT INTO hr_compliance_events(id,school_id,compliance_record_id,actor_user_id,action,changed_fields) VALUES($1,$2,$3,$4,$5,$6::jsonb)',[randomUUID(),actor.schoolId,recordId,actor.userId,id?'UPDATED':'CREATED',JSON.stringify(Object.keys(draft))]);
      await client.query('COMMIT');return result.rows[0];
    } catch(error) { await client.query('ROLLBACK');throw error; } finally {client.release();}
  }

  async saveDraft(actor: HrActor, draft: EmployeeDraft, id?: string) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const user = await client.query('SELECT id, school_id FROM users WHERE id=$1 FOR UPDATE', [draft.userId]);
      if (!user.rows[0] || user.rows[0].school_id !== actor.schoolId) throw new Error('The selected user is not in this school.');
      let linkedTeacherNumber: string | undefined;
      if (draft.teacherId) {
        const teacher = await client.query('SELECT id, user_id, employee_number FROM teachers WHERE id=$1', [draft.teacherId]);
        if (!teacher.rows[0] || teacher.rows[0].user_id !== draft.userId) throw new Error('Teacher profile does not belong to the selected user.');
        linkedTeacherNumber = teacher.rows[0].employee_number;
      }
      if (draft.reportingManagerUserId) {
        const manager = await client.query('SELECT id FROM users WHERE id=$1 AND school_id=$2', [draft.reportingManagerUserId, actor.schoolId]);
        if (!manager.rows[0]) throw new Error('Reporting manager must belong to this school.');
      }
      if (id) {
        const current = await client.query('SELECT profile_data FROM employee_profiles WHERE id=$1 AND school_id=$2 FOR UPDATE', [id, actor.schoolId]);
        if (!current.rows[0]) throw new Error('Employee record not found.');
        const currentData = this.decryptProfileData({ profile_data: current.rows[0].profile_data }).profile_data || {};
        const result = await client.query(`UPDATE employee_profiles SET employee_category=COALESCE($3,employee_category), employment_type=COALESCE($4,employment_type), employment_status=COALESCE($5,employment_status), job_title=COALESCE($6,job_title), department=COALESCE($7,department), start_date=COALESCE($8,start_date), contract_start_date=COALESCE($9,contract_start_date), contract_end_date=COALESCE($10,contract_end_date), reporting_manager_user_id=COALESCE($11,reporting_manager_user_id), profile_data=$12::jsonb, completion_status=COALESCE($13,completion_status), updated_by_user_id=$14, updated_at=now() WHERE id=$1 AND school_id=$2 RETURNING *`, [id, actor.schoolId, draft.employeeCategory, draft.employmentType || null, draft.employmentStatus, draft.jobTitle || null, draft.department || null, draft.startDate || null, draft.contractStartDate || null, draft.contractEndDate || null, draft.reportingManagerUserId || null, this.encryptProfileData({ ...currentData, ...(draft.profileData || {}) }), draft.completionStatus, actor.userId]);
        if (!result.rows[0]) throw new Error('Employee record not found.');
        await client.query('INSERT INTO employee_profile_events(id,school_id,employee_profile_id,actor_user_id,action,changed_fields) VALUES($1,$2,$3,$4,$5,$6::jsonb)', [randomUUID(), actor.schoolId, id, actor.userId, 'PROFILE_UPDATED', JSON.stringify(Object.keys(draft))]);
        await client.query('COMMIT');
        return result.rows[0];
      }
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [actor.schoolId]);
      const existing = await client.query('SELECT id FROM employee_profiles WHERE school_id=$1 AND user_id=$2', [actor.schoolId, draft.userId]);
      if (existing.rows[0]) throw new Error('This user already has an employee profile.');
      let employeeNumber = linkedTeacherNumber;
      if (!employeeNumber) {
        const sequence = await client.query(`SELECT COALESCE(MAX(NULLIF(regexp_replace(employee_number, '^EMP-', ''), '')::bigint),0)+1 AS next FROM employee_profiles WHERE school_id=$1 AND employee_number ~ '^EMP-[0-9]+$'`, [actor.schoolId]);
        employeeNumber = `EMP-${String(sequence.rows[0].next).padStart(6, '0')}`;
      }
      const profileId = randomUUID();
      const result = await client.query(`INSERT INTO employee_profiles(id,school_id,user_id,teacher_id,employee_number,employee_category,employment_type,employment_status,job_title,department,start_date,contract_start_date,contract_end_date,reporting_manager_user_id,profile_data,completion_status,created_by_user_id,updated_by_user_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16,$17,$17) RETURNING *`, [profileId, actor.schoolId, draft.userId, draft.teacherId || null, employeeNumber, draft.employeeCategory || (draft.teacherId ? 'TEACHING' : 'NON_TEACHING'), draft.employmentType || null, draft.employmentStatus || 'ACTIVE', draft.jobTitle || null, draft.department || null, draft.startDate || null, draft.contractStartDate || null, draft.contractEndDate || null, draft.reportingManagerUserId || null, this.encryptProfileData(draft.profileData || {}), draft.completionStatus || 'DRAFT', actor.userId]);
      await client.query('INSERT INTO employee_profile_events(id,school_id,employee_profile_id,actor_user_id,action,changed_fields) VALUES($1,$2,$3,$4,$5,$6::jsonb)', [randomUUID(), actor.schoolId, profileId, actor.userId, 'PROFILE_CREATED', JSON.stringify(Object.keys(draft))]);
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
}
