import { promises as fs } from 'fs';
import path from 'path';
import { Pool } from 'pg';

/** Applies the additive employee registry foundation to the existing PostgreSQL database. */
export async function ensureEmployeeRegistrySchema(pool: Pool): Promise<void> {
  for (const file of ['20261229_employee_registry_foundation.sql', '20261229_hr_compliance_register.sql']) {
    const migrationPath = path.resolve(process.cwd(), 'database', 'migrations', file);
    const sql = await fs.readFile(migrationPath, 'utf8');
    await pool.query(sql);
  }
}
