import {InvoiceStatus,PaymentStatus,StudentInvoice,Payment} from '../../core/domain/finance/Fee';
/** Term receipts and invoice balances must use the same invoices, never all-school cash receipts. */
export function wholeTermFinance(invoices:StudentInvoice[],payments:Payment[]){
  const cents=(value:unknown)=>Math.round((Number(value)||0)*100);
  const rows=[...new Map(invoices.map(invoice=>[invoice.id,invoice])).values()].filter(invoice=>![InvoiceStatus.DRAFT,InvoiceStatus.CANCELLED,InvoiceStatus.VOIDED,InvoiceStatus.CARRIED_FORWARD].includes(invoice.status));
  const selected=new Set(rows.map(invoice=>invoice.id));
  let allocated=0,legacy=0,legacyCount=0;
  for(const payment of [...new Map(payments.map(payment=>[payment.id,payment])).values()]){
    if(payment.status!==PaymentStatus.COMPLETED)continue;
    if(payment.allocationBreakdown?.length){
      allocated+=payment.allocationBreakdown.filter(item=>selected.has(item.invoiceId)).reduce((sum,item)=>sum+cents(item.amount),0);
    }else if(selected.has(payment.invoiceId)){
      legacy+=Math.max(0,cents(payment.amount)-cents(payment.overpaymentAmount));legacyCount++;
    }
  }
  const billed=rows.reduce((sum,row)=>sum+cents(row.amountPayable),0);
  const applied=rows.reduce((sum,row)=>sum+cents(row.amountPaid),0);
  const arrears=rows.reduce((sum,row)=>sum+cents(row.balance),0);
  const overpaid=rows.reduce((sum,row)=>sum+Math.max(0,cents(row.amountPaid)-cents(row.amountPayable)),0);
  const collected=allocated+legacy;
  return {
    totalInvoiced:billed/100,totalCollected:collected/100,totalApplied:applied/100,totalArrears:arrears/100,
    invoiceOverpayments:overpaid/100,expectedOutstanding:(billed-applied+overpaid)/100,
    reconciliationDifference:(arrears-(billed-applied+overpaid))/100,
    receiptAllocationDifference:(applied-collected)/100,
    allocatedReceipts:allocated/100,legacyLinkedReceipts:legacy/100,legacyReceiptCount:legacyCount,
    collectionRate:billed>0?Math.round(collected/billed*1000)/10:0,
    defaultersCount:new Set(rows.filter(row=>cents(row.balance)>0).map(row=>row.studentId)).size,
    invoiceCount:rows.length,
    note:'Finance metrics derived strictly from verified billing invoices and recorded receipts for the selected term. Draft, cancelled, voided and carried-forward invoices are excluded. Applied payments/credits and recorded balances come from the same invoices. Receipt totals include completed allocations to these invoices; legacy receipts without allocation details are shown separately, excluding recorded overpayments. Differences are disclosed for review; source balances are not changed.'
  };
}
