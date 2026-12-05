import {RecordOfWorkUseCases} from '../../src/application/curriculum-plans/RecordOfWorkUseCases';

const actor={userId:'login',role:'TEACHER',schoolId:'school'};
const record=(id:string,teacherId:string,status:string,schoolId='school')=>({id,teacherId,status,schoolId,weekNumber:1,lessonDate:'2026-11-09'});
const rows=[record('approved','login','APPROVED'),record('pending-one','login','SUBMITTED'),record('pending-two','login','SUBMITTED'),record('draft-profile','profile','DRAFT'),record('other-teacher','someone-else','SUBMITTED'),record('other-school','login','SUBMITTED','another-school')];
const setup=(profile:any={id:'profile'})=>{
 const repo={find:jest.fn(async(filters:any)=>rows.filter(row=>(!filters.teacherId||row.teacherId===filters.teacherId)&&(!filters.schoolId||row.schoolId===filters.schoolId)&&(!filters.status||row.status===filters.status)))};
 const teachers={findByUserId:jest.fn().mockResolvedValue(profile)};
 return {repo,useCases:new RecordOfWorkUseCases(repo as any,undefined,undefined,teachers as any)};
};
describe('Record of Work teacher identity compatibility',()=>{
 it('loads the two submitted legacy records behind the pending-review count',async()=>{
  const {repo,useCases}=setup();
  const result=await useCases.listDiaryEntries({status:'SUBMITTED'},actor);
  expect(result.map(row=>row.id)).toEqual(['pending-one','pending-two']);
  expect(repo.find.mock.calls.map(([filters])=>filters)).toEqual([
   {status:'SUBMITTED',schoolId:'school',teacherId:'login'},
   {status:'SUBMITTED',schoolId:'school',teacherId:'profile'}
  ]);
 });
 it('combines login-owned and profile-owned records without including colleagues or other schools',async()=>{
  const {useCases}=setup();
  expect((await useCases.listDiaryEntries({},actor)).map(row=>row.id)).toEqual(['approved','pending-one','pending-two','draft-profile']);
 });
 it('overrides forged owner filters and retains class, period, week and status constraints in both queries',async()=>{
  const {repo,useCases}=setup();
  await useCases.listDiaryEntries({teacherId:'someone-else',classRoomId:'class',term:'Term 3',academicYear:'2026',weekNumber:2,status:'SUBMITTED'},actor);
  for(const [filters] of repo.find.mock.calls){expect(filters).toMatchObject({schoolId:'school',classRoomId:'class',term:'Term 3',academicYear:'2026',weekNumber:2,status:'SUBMITTED'});expect(['login','profile']).toContain(filters.teacherId);}
 });
 it('does not run an unscoped query if a profile is missing or shares the login identity',async()=>{
  for(const profile of [null,{id:'login'}]){const {repo,useCases}=setup(profile);await useCases.listDiaryEntries({},actor);expect(repo.find).toHaveBeenCalledTimes(1);expect(repo.find).toHaveBeenCalledWith({schoolId:'school',teacherId:'login'});}
 });
 it('rejects cross-school requests and missing teacher identity before reading records',async()=>{
  const {repo,useCases}=setup();
  await expect(useCases.listDiaryEntries({schoolId:'another-school'},actor)).rejects.toThrow('School access denied');
  await expect(useCases.listDiaryEntries({},{role:'TEACHER',schoolId:'school'})).rejects.toThrow('teacher identity');
  expect(repo.find).not.toHaveBeenCalled();
 });
 it('keeps supervisor school scope and explicit teacher filters intact',async()=>{
  const {repo,useCases}=setup();
  await useCases.listDiaryEntries({teacherId:'profile',status:'DRAFT'},{...actor,role:'HEAD_TEACHER'});
  expect(repo.find).toHaveBeenCalledTimes(1);expect(repo.find).toHaveBeenCalledWith({schoolId:'school',teacherId:'profile',status:'DRAFT'});
 });
 it('returns each saved record once even if compatible queries return an overlapping row',async()=>{
  const {repo,useCases}=setup();repo.find.mockImplementation(async()=>[rows[0]]);
  expect((await useCases.listDiaryEntries({},actor)).map(row=>row.id)).toEqual(['approved']);
 });
});
