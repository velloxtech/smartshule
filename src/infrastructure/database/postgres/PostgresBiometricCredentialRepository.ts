import { Pool } from 'pg';
import { IBiometricCredentialRepository } from '../../../core/ports/repositories/IBiometricCredentialRepository';
import { BiometricCredential, BiometricDeviceType } from '../../../core/domain/auth/BiometricCredential';

export class PostgresBiometricCredentialRepository implements IBiometricCredentialRepository {
  constructor(private pool: Pool) {}

  private mapRow(row: any): BiometricCredential {
    return new BiometricCredential({
      id: row.id,
      userId: row.user_id,
      credentialId: row.credential_id,
      publicKey: row.public_key,
      counter: Number(row.counter) || 0,
      deviceLabel: row.device_label,
      deviceType: (row.device_type as BiometricDeviceType) || 'platform_generic',
      transports: Array.isArray(row.transports) ? row.transports : [],
      aaguid: row.aaguid || undefined,
      backupEligible: Boolean(row.backup_eligible),
      backupState: Boolean(row.backup_state),
      createdAt: row.created_at ? new Date(row.created_at) : new Date(),
      lastUsedAt: row.last_used_at ? new Date(row.last_used_at) : null
    });
  }

  async save(credential: BiometricCredential): Promise<BiometricCredential> {
    const query = `
        INSERT INTO biometric_credentials (
          id, user_id, credential_id, public_key, counter,
          device_label, device_type, transports, aaguid,
          backup_eligible, backup_state, created_at, last_used_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        ON CONFLICT (credential_id) DO UPDATE SET
          counter = EXCLUDED.counter,
          last_used_at = EXCLUDED.last_used_at
        RETURNING *;
    `;
    const values = [
        credential.id,
        credential.userId,
        credential.credentialId,
        credential.publicKey,
        credential.counter,
        credential.deviceLabel,
        credential.deviceType,
        credential.transports,
        credential.aaguid || null,
        credential.backupEligible,
        credential.backupState,
        credential.createdAt,
        credential.lastUsedAt
    ];
    const res = await this.pool.query(query, values);
    return this.mapRow(res.rows[0]);
  }

  async findById(id: string): Promise<BiometricCredential | null> {
    const res = await this.pool.query('SELECT * FROM biometric_credentials WHERE id = $1', [id]);
    return res.rows.length ? this.mapRow(res.rows[0]) : null;
  }

  async findByCredentialId(credentialId: string): Promise<BiometricCredential | null> {
    const res = await this.pool.query('SELECT * FROM biometric_credentials WHERE credential_id = $1', [credentialId]);
    return res.rows.length ? this.mapRow(res.rows[0]) : null;
  }

  async findByUserId(userId: string): Promise<BiometricCredential[]> {
    const res = await this.pool.query(
      'SELECT * FROM biometric_credentials WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    return res.rows.map(row => this.mapRow(row));
  }

  async update(credential: BiometricCredential): Promise<BiometricCredential> {
    const res = await this.pool.query(
      `UPDATE biometric_credentials
         SET counter = $1, last_used_at = $2
         WHERE id = $3`,
      [credential.counter, credential.lastUsedAt, credential.id]
    );
    if (!res.rowCount) throw new Error('Biometric credential was not found for update.');
    return credential;
  }

  async delete(id: string): Promise<void> {
    await this.pool.query('DELETE FROM biometric_credentials WHERE id = $1', [id]);
  }

  async deleteByUserIdAndCredentialId(userId: string, credentialId: string): Promise<boolean> {
    const res = await this.pool.query(
      'DELETE FROM biometric_credentials WHERE user_id = $1 AND credential_id = $2',
      [userId, credentialId]
    );
    return (res.rowCount ?? 0) > 0;
  }
}
