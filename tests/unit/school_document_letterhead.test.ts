import {SystemLogController} from '../../src/infrastructure/http/controllers/SystemLogController';
import {School} from '../../src/core/domain/academic/School';
import {weeklySchemePDF,weeklyMonitoringDoc} from '../../src/infrastructure/http/exports/WeeklySchemeExport';
import {inflateRawSync} from 'node:zlib';
const school=School.create({name:'Fixture School',code:'FIX',address:'Box 12 - 40123, Kisumu',phone:'+254700000000',email:'school@example.test',motto:'Learning together',currency:'KES'},'school');
describe('School headings in server document exports',()=>{
 it('refuses anonymous weekly documents when the school has not been configured',()=>{expect(()=>weeklySchemePDF({weeks:[]})).toThrow('School letterhead');expect(()=>weeklyMonitoringDoc({monitoringRegister:[]})).toThrow('School letterhead');});
 it('heads the school audit CSV without changing its data columns or exporting another school',async()=>{
  const useCases={exportLogsCsv:jest.fn().mockResolvedValue('Log ID,Action\r\nlog-1,USER_LOGIN')};const academic={getSchool:jest.fn().mockResolvedValue(school)};
  const controller=new SystemLogController(useCases as any,academic as any);let output='';const res:any={setHeader:jest.fn(),status:jest.fn().mockReturnThis(),send:jest.fn((text:string)=>{output=text;})};const next=jest.fn();
  await controller.downloadLogsCsv({query:{schoolId:'other'},user:{schoolId:'school'}} as any,res,next);
  expect(next).not.toHaveBeenCalled();expect(academic.getSchool).toHaveBeenCalledWith('school');expect(output).toContain('"School","Fixture School"');expect(output).toContain('Box 12');expect(output).toContain('school@example.test');expect(output).toContain('Log ID,Action\r\nlog-1,USER_LOGIN');
 });
 it('retains the school address and contact lines in weekly PDF and Word reports',()=>{
  const data={school:school.toJSON(),documentSerial:'4G82S1S60',weeks:[],monitoringRegister:[]};
  const pdf=weeklySchemePDF(data).toString('latin1');expect(pdf).toContain('Fixture School');expect(pdf).toContain('Box 12');expect(pdf).toContain('school@example.test');
  const doc=weeklyMonitoringDoc(data);let offset=0,xml='';
  while(doc.readUInt32LE(offset)===0x04034b50){const size=doc.readUInt32LE(offset+18),nameLength=doc.readUInt16LE(offset+26),extra=doc.readUInt16LE(offset+28),name=doc.subarray(offset+30,offset+30+nameLength).toString();const start=offset+30+nameLength+extra;if(name==='word/document.xml')xml=inflateRawSync(doc.subarray(start,start+size)).toString();offset=start+size;}
  expect(xml).toContain('Fixture School');expect(xml).toContain('Box 12');expect(xml).toContain('school@example.test');expect(xml).toContain('Learning together');
 });
});
