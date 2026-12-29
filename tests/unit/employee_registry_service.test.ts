import { EmployeeRegistryService } from '../../src/application/hr/EmployeeRegistryService';

describe('EmployeeRegistryService', () => {
  const originalKey = process.env.HR_DATA_ENCRYPTION_KEY;
  afterEach(() => { if (originalKey === undefined) delete process.env.HR_DATA_ENCRYPTION_KEY; else process.env.HR_DATA_ENCRYPTION_KEY = originalKey; });

  it('encrypts and decrypts employee profile details with authenticated encryption', () => {
    process.env.HR_DATA_ENCRYPTION_KEY = 'a'.repeat(64);
    const service = new EmployeeRegistryService({} as any);
    const ciphertext = (service as any).encryptProfileData({ nationalId: '12345678', bankAccountNumber: '00112233' });
    expect(ciphertext).not.toContain('12345678');
    expect(ciphertext).not.toContain('00112233');
    expect((service as any).decryptProfileData({ profile_data: JSON.parse(ciphertext) }).profile_data).toEqual({ nationalId: '12345678', bankAccountNumber: '00112233' });
  });

  it('rejects short encryption keys rather than deriving a weak key', () => {
    process.env.HR_DATA_ENCRYPTION_KEY = 'short';
    const service = new EmployeeRegistryService({} as any);
    expect(() => (service as any).encryptProfileData({ nationalId: 'x' })).toThrow('must be exactly 32 bytes');
  });

  it('does not allow a remittance to be marked paid without date and payment reference', async () => {
    const service = new EmployeeRegistryService({} as any);
    await expect(service.saveCompliance({ userId: 'hr', schoolId: 'school-a', role: 'HR_ADMIN' }, {
      agency: 'NSSF', recordType: 'PAYMENT', obligationName: 'Monthly remittance', status: 'PAID'
    })).rejects.toThrow('A payment date and payment reference are required');
  });

  it('does not allow compliance to be marked complete without officer, reference, and evidence', async () => {
    const service = new EmployeeRegistryService({} as any);
    await expect(service.saveCompliance({ userId: 'hr', schoolId: 'school-a', role: 'HR_ADMIN' }, {
      agency: 'TSC', recordType: 'VERIFICATION', obligationName: 'Teacher registration', status: 'COMPLIANT'
    })).rejects.toThrow('A responsible officer, reference, and evidence details are required');
  });
});
