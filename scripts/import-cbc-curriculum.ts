import path from 'path';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import { resolveDatabaseConfig } from '../src/infrastructure/config/databaseResolver';
import { importCurriculumDataset } from '../src/application/curriculum/CurriculumDatasetImporter';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

async function main() {
  const datasetPath = path.resolve(process.cwd(), process.argv[2] || 'cbc_curriculum.json');
  const schoolId = process.env.CURRICULUM_SCHOOL_ID;
  if (!schoolId) throw new Error('Set CURRICULUM_SCHOOL_ID before importing curriculum records.');
  const config = resolveDatabaseConfig();
  const pool = new Pool({ connectionString: config.databaseUrl, ssl: config.isCloud ? { rejectUnauthorized: false } : false });
  try { console.log(await importCurriculumDataset(pool, datasetPath, schoolId)); }
  finally { await pool.end(); }
}

main().catch(error => { console.error(error); process.exit(1); });
