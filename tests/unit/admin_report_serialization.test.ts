import {MemoryDocumentRegistry} from '../../src/application/documents/DocumentRegistry';
import {adminReportDescriptor,documentSerialization} from '../../src/infrastructure/http/middlewares/documentSerialization';

describe('Administrative report issuance',()=>{
 it.each(['/schemes','/lesson-plans','/records-of-work'])('preserves public domain fields and serial identity for %s',async path=>{
  const registry=new MemoryDocumentRegistry();
  const publicRow={id:'document',teacherId:'teacher',schoolId:'school',status:'SUBMITTED',lessonTopic:'Counting'};
  class DomainDocument {
   private _id='document';private _props={teacherId:'teacher'};
   get id(){return this._id;}get teacherId(){return this._props.teacherId;}
   toJSON(){return {...publicRow};}
  }
  const run=(row:any)=>new Promise<any>((resolve,reject)=>{
   const req:any={path,query:{},method:'GET',user:{schoolId:'school'}};
   const res:any={statusCode:200,json:resolve};
   documentSerialization(registry)(req,res,(error?:any)=>error?reject(error):res.json({success:true,data:[row]}));
  });
  const domain=await run(new DomainDocument());
  expect(domain.data[0]).toMatchObject(publicRow);
  expect(domain.data[0]._props).toBeUndefined();expect(domain.data[0]._id).toBeUndefined();
  expect(domain.data[0].documentSerial).toBeTruthy();
  const plain=await run(publicRow);
  expect(plain.data[0].documentSerial).toBe(domain.data[0].documentSerial);
  expect(await registry.list('school')).toHaveLength(1);
 });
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
