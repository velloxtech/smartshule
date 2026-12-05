import {createHash} from 'node:crypto';
import {Response,NextFunction} from 'express';
import {AuthenticatedRequest} from './authMiddleware';
import {DocumentRegistry} from '../../../application/documents/DocumentRegistry';

export function adminReportDescriptor(path:string, query:Record<string,unknown>) {
  const normalized=path.replace(/\/$/,'').replace('/cash-flow-ledger','/cashflow-ledger');
  const types:Record<string,[string,string]>={
    '/analytics/reports/whole-term':['WHOLE_TERM_REPORT','Whole-Term School Report'],
    '/finance/cashflow-ledger':['FINANCIAL_REPORT','Financial Statement'],
    '/broadsheets/stream':['MASTER_BROADSHEET','Master Broadsheet'],
  };
  let match=types[normalized];
  if(/^\/finance\/statements\/[^/]+$/.test(normalized))match=['FEE_STATEMENT','Learner Fee Statement'];
  if(normalized==='/staff-leave'&&query.document==='report')match=['STAFF_LEAVE_REPORT','Staff Leave Register'];
  if(normalized==='/analytics/dashboard'&&query.document==='executive')match=['EXECUTIVE_REPORT','School Executive Summary'];
  if(!match)return null;
  const scope=Object.fromEntries(Object.entries(query).filter(([key])=>!['schoolId','document','format','download'].includes(key)).sort(([a],[b])=>a.localeCompare(b)));
  const id='report:'+createHash('sha256').update(JSON.stringify([normalized,scope])).digest('hex');
  return {type:match[0],title:match[1],id};
}

/** Register only server-produced documents after their normal authorization has succeeded. */
export function documentSerialization(registry:DocumentRegistry) {
  return (req:AuthenticatedRequest,res:Response,next:NextFunction)=>{
    const administrative=req.method==='GET'?adminReportDescriptor(req.path,req.query):null;
    const report=/^\/CBC\/report-cards(?:\/generate)?\/?$/i.test(req.path);
    const receipt=req.path.match(/^\/finance\/payments\/([^/]+)\/receipt\/?$/);
    const match=req.path.match(/^\/(schemes|lesson-plans|records-of-work)(?:\/[^/]+(?:\/(?:export|print))?)?\/?$/);
    if((!match&&!report&&!receipt&&!administrative)||!req.user?.schoolId||req.method==='DELETE')return next();
    const type=administrative?.type||(report?'REPORT_CARD':receipt?'PAYMENT_RECEIPT':({'schemes':'SCHEME_OF_WORK','lesson-plans':'LESSON_PLAN','records-of-work':'RECORD_OF_WORK'} as Record<string,string>)[match![1]]);
    const schoolId=req.user.schoolId;
    const json=res.json.bind(res);
    res.json=((body:any)=>{
      if(res.statusCode>=400||!body?.success)return json(body);
      const enrich=async(value:any)=>{
        // Domain entities expose public IDs and fields through toJSON/getters.
        // Spreading an entity instead returns its internal _id/_props storage.
        const row=value&&typeof value.toJSON==='function'?value.toJSON():value;
        if(receipt&&row?.receipt){const issued=await registry.issue(schoolId,type,{...row.receipt,id:receipt[1],title:`Payment receipt ${row.receipt.receiptNumber||receipt[1]}`});return {...row,receipt:{...row.receipt,documentSerial:issued.serial,documentHash:issued.contentHash}};}
        if(administrative&&row&&typeof row==='object'&&!Array.isArray(row)) {
          const issued=await registry.issue(schoolId,type,{...row,id:administrative.id,title:administrative.title});
          return {...row,documentSerial:issued.serial,documentHash:issued.contentHash};
        }
        if(!row?.id||(!report&&!row.teacherId))return row;
        const issued=await registry.issue(schoolId,type,row);
        return {...row,documentSerial:issued.serial,documentHash:issued.contentHash};
      };
      void (async()=>{
        const data=Array.isArray(body.data)?await Promise.all(body.data.map(enrich)):await enrich(body.data);
        json({...body,data});
      })().catch(error=>{res.json=json;next(error);});
      return res;
    }) as typeof res.json;
    next();
  };
}
