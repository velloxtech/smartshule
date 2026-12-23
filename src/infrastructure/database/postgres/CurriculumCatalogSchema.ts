import { promises as fs } from 'fs';
import crypto from 'crypto';
import path from 'path';
import { Pool } from 'pg';
import { importCurriculumDataset } from '../../../application/curriculum/CurriculumDatasetImporter';

/** Applies the additive curriculum catalogue migration and auto-imports verified bundled records once per checksum. */
export async function ensureCurriculumCatalogSchema(pool: Pool): Promise<void> {
  const migrationPath = path.resolve(process.cwd(), 'database', 'migrations', '20261223_cbc_curriculum_catalog.sql');
  await pool.query(await fs.readFile(migrationPath, 'utf8'));

  const datasetPath = path.resolve(process.cwd(), 'cbc_curriculum.json');
  try {
    const raw = await fs.readFile(datasetPath, 'utf8');
    const dataset = JSON.parse(raw);
    if (dataset?.status !== 'VERIFIED' || !Array.isArray(dataset?.records) || dataset.records.length === 0) {
      return;
    }

    const checksum = crypto.createHash('sha256').update(raw).digest('hex');
    const existingRun = await pool.query(
      "SELECT id FROM curriculum_import_runs WHERE source_checksum = $1 AND status = 'COMPLETED' LIMIT 1",
      [checksum]
    );
    if (existingRun.rowCount && existingRun.rowCount > 0) {
      return;
    }

    let schoolIds: string[] = [];
    if (process.env.CURRICULUM_SCHOOL_ID) {
      schoolIds = [process.env.CURRICULUM_SCHOOL_ID.trim()].filter(Boolean);
    } else {
      const schools = await pool.query('SELECT id FROM schools ORDER BY id ASC').catch(() => ({ rows: [] as Array<{ id: string }> }));
      schoolIds = schools.rows.map((r) => r.id).filter(Boolean);
      if (schoolIds.length === 0) {
        schoolIds = ['school-001'];
      }
    }

    for (const schoolId of schoolIds) {
      const result = await importCurriculumDataset(pool, datasetPath, schoolId);
      console.log(`[CurriculumCatalog] Auto-imported ${datasetPath} for ${schoolId}:`, result);
    }
  } catch (error) {
    console.warn('[CurriculumCatalog] Auto-import skipped:', error instanceof Error ? error.message : String(error));
  }
}
