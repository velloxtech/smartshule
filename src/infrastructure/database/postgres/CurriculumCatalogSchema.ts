import { promises as fs } from 'fs';
import path from 'path';
import { Pool } from 'pg';

/** Applies the additive curriculum catalogue migration during PostgreSQL bootstrap. */
export async function ensureCurriculumCatalogSchema(pool: Pool): Promise<void> {
  const migrationPath = path.resolve(process.cwd(), 'database', 'migrations', '20261223_cbc_curriculum_catalog.sql');
  await pool.query(await fs.readFile(migrationPath, 'utf8'));
}
