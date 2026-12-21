import { promises as fs } from 'fs';
import path from 'path';
import { Pool } from 'pg';

/** Applies the additive enhancement migration during the existing PostgreSQL bootstrap. */
export async function ensureSystemEnhancementSchema(pool: Pool): Promise<void> {
  const migrationPath = path.resolve(process.cwd(), 'database', 'migrations', '20261220_system_enhancements.sql');
  const sql = await fs.readFile(migrationPath, 'utf8');
  await pool.query(sql);
}
