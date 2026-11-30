import { RegisterStudentSchema } from '../../src/infrastructure/http/controllers/StudentController';
import { RegisterStudentDTO, StudentUseCases } from '../../src/application/students/StudentUseCases';
import { Student, StudentGender, CBCGradeLevel } from '../../src/core/domain/user/Student';
import { InMemoryStudentRepository } from '../../src/infrastructure/database/in-memory/InMemoryRepositories';
import { PostgresStudentRepository } from '../../src/infrastructure/database/postgres/PostgresRepositories';

const admission = (): RegisterStudentDTO => ({
  admissionNumber: '0091', firstName: 'Learner', lastName: 'Test', dateOfBirth: '2020-01-01',
  gender: StudentGender.FEMALE, gradeLevel: CBCGradeLevel.GRADE_1,
  schoolId: 'school-001', academicYearId: 'year-2026',
  parentDetails: {
    father: { fullName: ' Father Test ', nationalId: ' 12345678 ' },
    mother: { fullName: ' Mother Test ', nationalId: ' A1234567 ' }
  }
});

describe('Required parent identities at admission', () => {
  it.each(['father', 'mother'] as const)('rejects missing, blank and invalid %s details at both boundaries', async role => {
    for (const field of ['fullName', 'nationalId'] as const) {
      for (const value of [undefined, '', '   ', ...(field === 'nationalId' ? ['123', '123-4567'] : [])]) {
        const dto = admission();
        (dto.parentDetails![role] as any)[field] = value;
        expect(RegisterStudentSchema.safeParse(dto).success).toBe(false);
        const repository = { save: jest.fn(), findByAdmissionNumber: jest.fn() };
        const useCases = new StudentUseCases(repository as any, {} as any, {} as any, {} as any);
        await expect(useCases.registerStudent(dto)).rejects.toThrow(/required/);
        expect(repository.save).not.toHaveBeenCalled();
        expect(repository.findByAdmissionNumber).not.toHaveBeenCalled();
      }
    }
    const dto = admission();
    delete (dto.parentDetails as any)[role];
    expect(RegisterStudentSchema.safeParse(dto).success).toBe(false);
  });

  it('requires both parents even when a primary guardian is supplied', () => {
    const dto = { ...admission(), parentDetails: undefined, guardian: {
      firstName: 'Primary', lastName: 'Guardian', phone: '+254711223344',
      relationship: 'MOTHER', nationalId: '12345678', emergencyContact: '+254711223344'
    } };
    expect(RegisterStudentSchema.safeParse(dto).success).toBe(false);
  });

  it('trims and persists both parents while allowing legacy profiles to load', async () => {
    const repository = new InMemoryStudentRepository();
    const useCases = new StudentUseCases(repository, {} as any, {} as any, {} as any);
    const result = await useCases.registerStudent(admission());
    const saved = await repository.findById(result.id);
    expect(saved?.toJSON().parentDetails).toEqual({
      father: { fullName: 'Father Test', nationalId: '12345678' },
      mother: { fullName: 'Mother Test', nationalId: 'A1234567' }
    });
    expect(RegisterStudentSchema.parse(admission()).parentDetails).toEqual(saved?.parentDetails);
    const { parentDetails, ...legacy } = saved!.toJSON();
    expect(Student.create(legacy, 'legacy').parentDetails).toBeUndefined();
  });

  it('saves and reloads parent details through PostgreSQL', async () => {
    const memory = new InMemoryStudentRepository();
    const result = await new StudentUseCases(memory, {} as any, {} as any, {} as any).registerStudent(admission());
    const student = (await memory.findById(result.id))!;
    const query = jest.fn().mockResolvedValue({ rows: [] });
    const repository = new PostgresStudentRepository({ query } as any);
    await repository.save(student);
    const [sql, values] = query.mock.calls[0];
    expect(sql).toContain('parent_details = EXCLUDED.parent_details');
    expect(JSON.parse(values[25])).toEqual(student.parentDetails);
    query.mockResolvedValueOnce({ rows: [{
      id: student.id, admission_number: student.admissionNumber,
      parent_details: values[25], guardian_ids: [], first_name: 'Learner', last_name: 'Test'
    }] });
    expect((await repository.findById(student.id))?.parentDetails).toEqual(student.parentDetails);
  });
});
