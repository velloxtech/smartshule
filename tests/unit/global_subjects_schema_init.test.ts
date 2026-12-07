import { PostgresDatabaseInitializer } from '../../src/infrastructure/database/postgres/PostgresRepositories';

describe('PostgresDatabaseInitializer global_subjects schema', () => {
  it('creates global_subjects and aligns learning_areas columns and constraints during initializeSchema', async () => {
    const queries: string[] = [];
    const pool = {
      query: jest.fn(async (sql: string) => {
        queries.push(sql);
        return { rows: [] };
      }),
    } as any;

    await PostgresDatabaseInitializer.initializeSchema(pool);

    const ddl = queries[0] || '';
    expect(ddl).toContain('CREATE TABLE IF NOT EXISTS global_subjects');
    expect(ddl).toContain('CONSTRAINT uq_global_subjects_school_code UNIQUE (school_id, code)');
    expect(ddl).toContain('CREATE TABLE IF NOT EXISTS learning_areas');
    expect(ddl).toContain('global_subject_id VARCHAR(100)');
    expect(ddl).toContain('CONSTRAINT unique_school_grade_subject_code UNIQUE (school_id, grade_level, code)');
    expect(ddl).toContain('CONSTRAINT fk_learning_areas_global_subject FOREIGN KEY (global_subject_id) REFERENCES global_subjects(id)');

    const supplemental = queries.find(q => q.includes('ALTER TABLE learning_areas ADD COLUMN IF NOT EXISTS global_subject_id')) || '';
    expect(supplemental).toContain('ALTER TABLE learning_areas ADD COLUMN IF NOT EXISTS grade_level');
    expect(supplemental).toContain('ALTER TABLE learning_areas DROP CONSTRAINT IF EXISTS uq_school_learning_area_code');
    expect(supplemental).toContain('ALTER TABLE learning_areas DROP CONSTRAINT IF EXISTS unique_school_subject_code');
    expect(supplemental).toContain('CREATE INDEX IF NOT EXISTS idx_global_subjects_school ON global_subjects(school_id)');
    expect(supplemental).toContain('CREATE INDEX IF NOT EXISTS idx_learning_areas_global_subject ON learning_areas(global_subject_id)');
  });
});
