import { normalizeAdmissionFamily } from '../../src/application/students/AdmissionFamily';
import { GuardianRelationship } from '../../src/core/domain/user/Guardian';
import { RegisterStudentSchema } from '../../src/infrastructure/http/controllers/StudentController';
import { RegisterStudentDTO, StudentUseCases } from '../../src/application/students/StudentUseCases';
import { Student, StudentGender, CBCGradeLevel } from '../../src/core/domain/user/Student';
import { InMemoryStudentRepository, InMemoryGuardianRepository, InMemoryUserRepository } from '../../src/infrastructure/database/in-memory/InMemoryRepositories';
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

describe('Parent identities and primary contacts at admission', () => {
  it.each(['father', 'mother'] as const)('rejects incomplete or invalid %s identities at both boundaries', async role => {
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
    expect(RegisterStudentSchema.safeParse(dto).success).toBe(true);
  });

  it('accepts a responsible guardian without requiring unavailable parents', () => {
    const dto = { ...admission(), parentDetails: undefined, guardian: {
      firstName: 'Primary', lastName: 'Guardian', phone: '+254711223344',
      relationship: 'MOTHER', nationalId: '12345678', emergencyContact: '+254711223344'
    } };
    expect(RegisterStudentSchema.safeParse(dto).success).toBe(true);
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


  const contact = () => ({
    firstName: 'Stale', lastName: 'Name', phone: '+254711223344',
    nationalId: '99999999', relationship: GuardianRelationship.LEGAL_GUARDIAN,
    emergencyContact: '+254711223344'
  });

  it.each(['MOTHER', 'FATHER'] as const)('uses the selected %s identity for the contact and accepts one available parent', async primaryContact => {
    const role = primaryContact === 'MOTHER' ? 'mother' : 'father';
    const dto = { ...admission(), primaryContact, parentDetails: { [role]: admission().parentDetails![role] }, guardian: contact(), authorizeBilling: false };
    expect(RegisterStudentSchema.safeParse(dto).success).toBe(true);
    const students = new InMemoryStudentRepository();
    const users = new InMemoryUserRepository();
    const guardians = new InMemoryGuardianRepository();
    const hash = jest.fn(async () => 'hashed');
    const service = new StudentUseCases(students, guardians, users, { hash, compare: async () => true });
    const first = await service.registerStudent(dto);
    const second = await service.registerStudent({ ...dto, admissionNumber: '0092', firstName: 'Sibling' });
    const accounts = await users.findAll();
    expect(accounts).toHaveLength(1);
    expect(accounts[0].firstName).toBe(role === 'mother' ? 'Mother' : 'Father');
    expect(accounts[0].lastName).toBe('Test');
    expect(accounts[0].phone).toBe(dto.guardian.phone);
    const links = await guardians.findAll();
    expect(links).toHaveLength(1);
    expect(links[0].relationship).toBe(primaryContact);
    expect(links[0].nationalId).toBe(dto.parentDetails[role]!.nationalId.trim());
    expect(links[0].studentIds).toEqual(expect.arrayContaining([first.id, second.id]));
    expect(hash).toHaveBeenCalledTimes(1);
    expect((await students.findById(first.id))?.parentDetails?.[role].fullName).toBe(`${role === 'mother' ? 'Mother' : 'Father'} Test`);
  });

  it('requires a selected parent identity and primary phone before writing anything', async () => {
    for (const dto of [
      { ...admission(), primaryContact: 'MOTHER' as const, parentDetails: { father: admission().parentDetails!.father }, guardian: contact() },
      { ...admission(), primaryContact: 'FATHER' as const, guardian: undefined },
      { ...admission(), parentDetails: undefined, guardian: undefined }
    ]) {
      expect(RegisterStudentSchema.safeParse(dto).success).toBe(false);
      const repository = { save: jest.fn(), findByAdmissionNumber: jest.fn() };
      await expect(new StudentUseCases(repository as any, {} as any, {} as any, {} as any).registerStudent(dto)).rejects.toThrow(/required/);
      expect(repository.findByAdmissionNumber).not.toHaveBeenCalled();
      expect(repository.save).not.toHaveBeenCalled();
    }
  });

  it('accepts an Other guardian and preserves their identity', () => {
    const dto = { primaryContact: 'OTHER' as const, guardian: contact() };
    expect(RegisterStudentSchema.safeParse({ ...admission(), ...dto, parentDetails: undefined }).success).toBe(true);
    expect(normalizeAdmissionFamily(dto).guardian).toEqual(contact());
    expect(() => normalizeAdmissionFamily({ ...dto, guardian: { ...contact(), relationship: GuardianRelationship.MOTHER } })).toThrow(/Choose Mother/);
  });

  it('respects the option to save a parent contact without provisioning a portal account', async () => {
    const users = new InMemoryUserRepository();
    const guardians = new InMemoryGuardianRepository();
    await new StudentUseCases(new InMemoryStudentRepository(), guardians, users, {} as any).registerStudent({
      ...admission(), parentDetails: { mother: admission().parentDetails!.mother }, primaryContact: 'MOTHER', guardian: contact(), createParentAccount: false, authorizeBilling: false
    });
    expect(await users.findAll()).toHaveLength(0);
    expect(await guardians.findAll()).toHaveLength(1);
  });

  it.each(['MOTHER', 'FATHER'] as const)('persists the other parent and one additional emergency contact when %s is primary', async primaryContact => {
    const dto = admission();
    const otherRole = primaryContact === 'MOTHER' ? 'father' : 'mother';
    dto.primaryContact = primaryContact;
    dto.guardian = contact();
    dto.authorizeBilling = false;
    dto.parentDetails![otherRole]!.phone = '0722334455';
    dto.parentDetails!.additionalEmergencyContact = { fullName: ' Aunt Test ', relationship: ' Aunt ', phone: '0733445566' };
    const students = new InMemoryStudentRepository();
    const guardians = new InMemoryGuardianRepository();
    const users = new InMemoryUserRepository();
    const result = await new StudentUseCases(students, guardians, users, { hash: async () => 'hashed', compare: async () => true }).registerStudent(dto);
    const saved = (await students.findById(result.id))!;
    const expected = [
      { fullName: `${otherRole === 'father' ? 'Father' : 'Mother'} Test`, relationship: otherRole === 'father' ? 'Father' : 'Mother', phone: '+254722334455' },
      { fullName: 'Aunt Test', relationship: 'Aunt', phone: '+254733445566' }
    ];
    expect(saved.toJSON().emergencyContacts).toEqual(expected);
    expect(result.emergencyContacts).toEqual(expected);
    expect(await users.findAll()).toHaveLength(1);
    const query = jest.fn().mockResolvedValue({ rows: [] });
    const postgres = new PostgresStudentRepository({ query } as any);
    await postgres.save(saved);
    const familyJson = query.mock.calls[0][1][25];
    query.mockResolvedValueOnce({ rows: [{ id: saved.id, admission_number: saved.admissionNumber, parent_details: familyJson, guardian_ids: [], first_name: 'Learner', last_name: 'Test' }] });
    expect((await postgres.findById(saved.id))!.emergencyContacts).toEqual(expected);
  });

  it('requires the other parent phone when that parent is supplied, but accepts unavailable parents', () => {
    const dto = { ...admission(), primaryContact: 'MOTHER' as const, guardian: contact() };
    expect(RegisterStudentSchema.safeParse(dto).success).toBe(false);
    expect(() => normalizeAdmissionFamily(dto)).toThrow(/Father.*phone/);
    delete dto.parentDetails!.father;
    expect(RegisterStudentSchema.safeParse(dto).success).toBe(true);
  });

  it('rejects incomplete and duplicate additional emergency contacts', () => {
    for (const additional of [
      { fullName: 'Aunt Test', relationship: '', phone: '0733445566' },
      { fullName: 'Aunt Test', relationship: 'Aunt', phone: '123' },
      { fullName: '', relationship: 'Aunt', phone: '0733445566' },
      { fullName: 'Aunt Test', relationship: 'Aunt', phone: '0711223344' },
      { fullName: 'Aunt Test', relationship: 'Aunt', phone: '0722334455' }
    ]) {
      const dto = { ...admission(), primaryContact: 'MOTHER' as const, guardian: contact() };
      dto.parentDetails!.father!.phone = '0722334455';
      dto.parentDetails!.additionalEmergencyContact = additional;
      expect(RegisterStudentSchema.safeParse(dto).success).toBe(false);
      expect(() => normalizeAdmissionFamily(dto)).toThrow(/additional emergency contact/i);
    }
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
