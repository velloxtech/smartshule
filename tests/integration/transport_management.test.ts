import request from 'supertest';
import {AppContainer} from '../../src/infrastructure/container';
import {createExpressApp} from '../../src/infrastructure/http/app';
import {User, UserRole, UserStatus} from '../../src/core/domain/user/User';
import {Student, StudentGender, StudentStatus, CBCGradeLevel} from '../../src/core/domain/user/Student';
import {TransportExpenseCategory} from '../../src/core/domain/finance/TransportExpense';

const actor = {userId: 'transport-bursar', role: UserRole.BURSAR, schoolId: 'school'};
describe('Transport management HTTP workflows', () => {
  let c: AppContainer, app: ReturnType<typeof createExpressApp>, token: string, enrollmentId: string;
  const auth = () => ({Authorization: `Bearer ${token}`});
  beforeEach(async () => {
    c = new AppContainer();
    await c.userRepository.save(User.create({firstName: 'Transport', lastName: 'Bursar', schoolId: 'school', passwordHash: 'unused', role: UserRole.BURSAR, status: UserStatus.ACTIVE}, actor.userId));
    token = c.tokenService.generateAccessToken({...actor, email: ''});
    for (const [id, schoolId] of [['own', 'school'], ['foreign', 'other-school']]) await c.studentRepository.save(Student.create({schoolId, firstName: id, lastName: 'Learner', admissionNumber: id, dateOfBirth: '2015-01-01', gender: StudentGender.FEMALE, gradeLevel: CBCGradeLevel.GRADE_4, academicYearId: 'year', guardianIds: [], status: StudentStatus.ACTIVE}, id));
    const created = await c.transportFeeUseCases.enrollStudent({studentId: 'own', amount: 4000, planName: 'Westlands', pickupPoint: 'Junction'}, actor);
    enrollmentId = created.enrollment.id;
    app = createExpressApp(c);
  });
  it('edits an enrollment and includes suspended records in the management roster', async () => {
    const edit = await request(app).put(`/api/v1/transport/enrollments/${enrollmentId}`).set(auth()).send({planName: 'Parklands', pickupPoint: 'Market', amount: 4500, status: 'SUSPENDED', notes: 'Pickup changed'});
    expect(edit.status).toBe(200);
    const roster = await request(app).get('/api/v1/transport/enrollments').set(auth());
    expect(roster.body.data).toEqual([expect.objectContaining({planName: 'Parklands', pickupPoint: 'Market', amount: 4500, status: 'SUSPENDED'})]);
  });
  it('records manual payment details, returns history, and safely replays a retried save', async () => {
    const payload = {amount: 1200, paymentMethod: 'MPESA', transactionReference: 'MANUAL-MPESA-123', paymentDate: '2026-12-12', notes: 'Confirmed on school statement', idempotencyKey: 'same-manual-save'};
    const first = await request(app).post(`/api/v1/transport/enrollments/${enrollmentId}/payments`).set(auth()).send(payload);
    const retry = await request(app).post(`/api/v1/transport/enrollments/${enrollmentId}/payments`).set(auth()).send(payload);
    expect(first.status).toBe(200); expect(retry.status).toBe(200);
    expect(retry.body.data.receiptNumber).toBe(first.body.data.receiptNumber);
    expect(retry.body.data.isDuplicateReplay).toBe(true);
    const history = await request(app).get(`/api/v1/transport/enrollments/${enrollmentId}`).set(auth());
    expect(history.status).toBe(200);
    expect(history.body.data).toMatchObject({amountPaid: 1200, balance: 2800, payments: [expect.objectContaining({...payload, receiptNumber: first.body.data.receiptNumber})]});
    expect(await c.feeRepository.findInvoices({studentId: 'own'})).toEqual([]);
    expect(await c.lunchFeeRepository.findEnrollments({})).toEqual([]);
  });
  it('rejects an idempotency key reused for another school or changed payment amount', async () => {
    const payload = {amount: 100, paymentMethod: 'CASH', idempotencyKey: 'saved-request'};
    expect((await request(app).post(`/api/v1/transport/enrollments/${enrollmentId}/payments`).set(auth()).send(payload)).status).toBe(200);
    expect((await request(app).post(`/api/v1/transport/enrollments/${enrollmentId}/payments`).set(auth()).send({...payload, amount: 999})).status).toBe(409);
    const foreign = await c.transportFeeUseCases.enrollStudent({studentId: 'foreign', amount: 2000}, {...actor, schoolId: 'other-school'});
    await expect(c.transportFeeUseCases.recordPayment(foreign.enrollment.id, {...payload, transactionReference: 'other-reference'}, {...actor, schoolId: 'other-school'})).rejects.toThrow('another transport enrollment');
    expect(await c.transportFeeRepository.findPayments(foreign.enrollment.id)).toEqual([]);
    expect((await c.transportFeeRepository.findPayments(enrollmentId))).toHaveLength(1);
  });
  it('retains receipt history after a learner is removed', async () => {
    await request(app).post(`/api/v1/transport/enrollments/${enrollmentId}/payments`).set(auth()).send({amount: 100, paymentMethod: 'CASH', idempotencyKey: 'retained'});
    expect((await request(app).delete(`/api/v1/transport/enrollments/${enrollmentId}`).set(auth())).status).toBe(200);
    const history = await request(app).get(`/api/v1/transport/enrollments/${enrollmentId}`).set(auth());
    expect(history.body.data.status).toBe('CANCELLED');
    expect(history.body.data.payments).toHaveLength(1);
  });
  it('records transport expense categories and scopes the expense ledger to the bursar’s school', async () => {
    await c.transportFeeUseCases.recordExpense({title: 'Foreign fuel', category: TransportExpenseCategory.FUEL, amount: 50, vendorPayee: 'Other supplier'}, {...actor, schoolId: 'other-school'});
    const created = await request(app).post('/api/v1/transport/expenses').set(auth()).send({title: 'School bus diesel', category: 'FUEL', amount: 2500, expenseDate: '2026-12-12', paymentMethod: 'BANK_TRANSFER', paymentReference: 'BANK-01', vendorPayee: 'Fuel station', notes: 'Route top up'});
    expect(created.status).toBe(201);
    expect(created.body.data.receiptVoucherNumber).toMatch(/^VCH-TRNS-/);
    const ledger = await request(app).get('/api/v1/transport/expenses').set(auth());
    expect(ledger.status).toBe(200);
    expect(ledger.body.data).toEqual([expect.objectContaining({title: 'School bus diesel', schoolId: 'school', amount: 2500, category: 'FUEL', paymentReference: 'BANK-01'})]);
    expect((await request(app).get('/api/v1/transport/expenses?schoolId=other-school').set(auth())).status).toBe(403);
    expect((await request(app).post('/api/v1/transport/expenses').set(auth()).send({schoolId: 'other-school', title: 'Spoofed cost', category: 'FUEL', amount: 25, vendorPayee: 'Supplier'})).status).toBe(403);
  });
  it('denies other schools and reduced parent-view authority access to transport histories and expenses', async () => {
    const foreign = await c.transportFeeUseCases.enrollStudent({studentId: 'foreign', amount: 2000}, {...actor, schoolId: 'other-school'});
    expect((await request(app).get(`/api/v1/transport/enrollments/${foreign.enrollment.id}`).set(auth())).status).toBe(404);
    for (const path of ['/api/v1/transport/expenses', `/api/v1/transport/enrollments/${enrollmentId}`]) {
      expect((await request(app).get(path).set(auth()).set('X-Portal-View', 'PARENT')).status).toBe(403);
      expect((await request(app).get(path)).status).toBe(401);
    }
  });
  it('rejects invalid expenses and payments without changing the ledger', async () => {
    expect((await request(app).post('/api/v1/transport/expenses').set(auth()).send({title: 'Invalid', category: 'UNKNOWN', amount: -1, vendorPayee: 'Supplier'})).status).toBe(400);
    expect((await request(app).post(`/api/v1/transport/enrollments/${enrollmentId}/payments`).set(auth()).send({amount: 0, paymentMethod: 'CASH'})).status).toBe(400);
    expect(await c.transportFeeRepository.findExpenses({})).toEqual([]);
    expect(await c.transportFeeRepository.findPayments(enrollmentId)).toEqual([]);
  });
});
