import { promises as fs } from 'fs';
import path from 'path';
import { Pool } from 'pg';

export async function ensureVisualPortfolioDeletionSchema(pool: Pool): Promise<void> {
  const migration=path.resolve(process.cwd(),'database','migrations','20261229_visual_portfolio_deletion_requests.sql');
  await pool.query(await fs.readFile(migration,'utf8'));
}
