import {MemoryDocumentRegistry} from '../../src/application/documents/DocumentRegistry';
import {adminReportDescriptor,documentSerialization} from '../../src/infrastructure/http/middlewares/documentSerialization';

describe('Administrative report issuance',()=>{
 it('identifies scope consistently without merging different reporting periods',()=>{
  const a=adminReportDescriptor('/finance/cashflow-ledger',{startDate:'2026-01-01',endDate:'2026-02-01'});
  expect(adminReportDescriptor('/finance/cash-flow-ledger/',{endDate:'2026-02-01',startDate:'2026-01-01',download:'true'})).toEqual(a);
  expect(adminReportDescriptor('/finance/cashflow-ledger',{startDate:'2025-01-01'})).not.toEqual(a);
  expect(adminReportDescriptor('/analytics/dashboard',{})).toBeNull();
 });
 it('reuses serials across reprints but versions changed report content',async()=>{
  const registry=new MemoryDocumentRegistry();
  const first=await registry.issue('school','FINANCIAL_REPORT',{id:'report',generatedAt:'first',sections:[{reportDate:'today',amount:20}]});
  const second=await registry.issue('school','FINANCIAL_REPORT',{id:'report',generatedAt:'second',sections:[{reportDate:'tomorrow',amount:20}]});
  expect(second.serial).toBe(first.serial);
  const changed=await registry.issue('school','FINANCIAL_REPORT',{id:'report',generatedAt:'second',sections:[{amount:30}]});
  expect(changed.serial).not.toBe(first.serial);
  expect((await registry.find('school',first.serial))?.snapshot.sections[0].amount).toBe(20);
 });
 it.each(['/finance/cashflow-ledger','/finance/statements/student-a','/broadsheets/stream','/analytics/reports/whole-term','/analytics/dashboard'])('registers only successful authorized report responses for %s',async path=>{
  const registry=new MemoryDocumentRegistry();
  const run=(status:number,schoolId?:string)=>new Promise<any>((resolve,reject)=>{
   const req:any={path,query:{document:'executive'},method:'GET',user:{schoolId}};
   const res:any={statusCode:status,json:resolve};
   documentSerialization(registry)(req,res,(err?:any)=>err?reject(err):res.json({success:status===200,data:{total:123}}));
  });
  expect((await run(403,'school')).data.documentSerial).toBeUndefined();
  expect((await run(200)).data.documentSerial).toBeUndefined();
  const issued=await run(200,'school');expect(issued.data.documentSerial).toMatch(/^[A-Z0-9]{9}$/);
  expect((await run(200,'school')).data.documentSerial).toBe(issued.data.documentSerial);
  expect(await registry.list('school')).toHaveLength(1);
 });
});
