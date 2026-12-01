import {wholeTermFinance} from '../../src/application/analytics/wholeTermFinance';
import {StudentInvoice,Payment,InvoiceStatus,PaymentStatus} from '../../src/core/domain/finance/Fee';
const invoice=(id:string,change:any={})=>({id,studentId:'student-'+id,amountPayable:1000,amountPaid:300,balance:700,status:InvoiceStatus.PARTIALLY_PAID,...change} as StudentInvoice);
const payment=(id:string,change:any={})=>({id,invoiceId:'term',amount:300,overpaymentAmount:0,status:PaymentStatus.COMPLETED,allocationBreakdown:[],...change} as Payment);
describe('Whole-term invoice and receipt reconciliation',()=>{
 it('does not compare a selected term against all school receipts',()=>{
  const report=wholeTermFinance([invoice('term')],[payment('term-payment'),payment('other-term',{invoiceId:'other-term',amount:63792})]);
  expect(report).toMatchObject({totalInvoiced:1000,totalCollected:300,totalApplied:300,totalArrears:700,reconciliationDifference:0,receiptAllocationDifference:0,collectionRate:30});
 });
 it('uses allocation entries for split payments and excludes overpayment credit',()=>{
  const report=wholeTermFinance([invoice('term')],[payment('split',{amount:1000,allocationBreakdown:[{invoiceId:'term',amount:300},{invoiceId:'old-term',amount:600}],overpaymentAmount:100})]);
  expect(report.totalCollected).toBe(300);expect(report.allocatedReceipts).toBe(300);expect(report.legacyLinkedReceipts).toBe(0);
  expect(wholeTermFinance([invoice('term')],[payment('legacy',{amount:400,overpaymentAmount:100})]).totalCollected).toBe(300);
 });
 it('discloses unmatched invoice payments and balance discrepancies without altering records',()=>{
  const original=invoice('term',{amountPaid:350,balance:725});
  const report=wholeTermFinance([original],[payment('receipt')]);
  expect(report).toMatchObject({expectedOutstanding:650,totalArrears:725,reconciliationDifference:75,receiptAllocationDifference:50});
  expect(original.balance).toBe(725);
 });
 it('excludes cancelled, voided, draft and carried-forward invoices and failed or reversed receipts',()=>{
  const rows=[invoice('term'),...[InvoiceStatus.CANCELLED,InvoiceStatus.VOIDED,InvoiceStatus.DRAFT,InvoiceStatus.CARRIED_FORWARD].map((status,n)=>invoice('excluded'+n,{status}))];
  const receipts=[payment('ok'),payment('pending',{status:PaymentStatus.PENDING}),payment('reversed',{status:PaymentStatus.REVERSED}),payment('failed',{status:PaymentStatus.FAILED})];
  expect(wholeTermFinance(rows,receipts)).toMatchObject({invoiceCount:1,totalInvoiced:1000,totalCollected:300});
 });
 it('counts learners once and reconciles overpaid invoices and fractional currency',()=>{
  const report=wholeTermFinance([invoice('a',{studentId:'same',amountPayable:100.05,amountPaid:125.05,balance:0}),invoice('b',{studentId:'same',amountPayable:200.1,amountPaid:0,balance:200.1}),invoice('c',{studentId:'same',amountPayable:10.01,amountPaid:0,balance:10.01})],[]);
  expect(report.defaultersCount).toBe(1);expect(report.reconciliationDifference).toBe(0);expect(report.invoiceOverpayments).toBe(25);
 });
});
