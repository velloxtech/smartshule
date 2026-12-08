// Isolated HTTP fixtures only. Application API clients and server contracts are untouched.
const names=['Jabali Kilonzo','Amani Wanjiru Njoroge','Neema Achieng'];
const learnerNames=process.env.AUDIT_LARGE_CLASS?Array.from({length:25},(_,i)=>names[i]||`Fictional Learner ${i+1}`):names;
const students=learnerNames.map((name,i)=>({id:`learner-${i}`,firstName:name.split(' ')[0],lastName:name.split(' ').slice(1).join(' '),name,fullName:name,admissionNumber:`LAB-2026-000${i}`,admNo:`LAB-2026-000${i}`,classRoomId:'class',classroomId:'class',streamId:'stream',className:'Grade 3',streamName:'Jacaranda',gradeLevel:'GRADE_3',gender:'FEMALE',status:'ACTIVE',guardianName:'Fixture Guardian',guardianPhone:'+254700000001',guardian:{firstName:'Fixture',lastName:'Guardian',phone:'+254700000001'},attendance:{todayStatus:i?'NOT_RECORDED':'PRESENT',history:[]}}));
const user=role=>({id:'fixture-user',userId:'fixture-user',schoolId:'fixture-school',role,fullName:'Fixture User',name:'Fixture User',firstName:'Fixture',lastName:'User',email:'fixture@example.test',hasEnrolledChildren:false});
const roster=names.map((name,i)=>({teacherId:`teacher-${i}`,userId:`user-${i}`,name,email:'educator@example.test',phoneNumber:'+254712345678',tscNumber:'TSC-12345678',employeeNumber:'EMP-123456',specialization:['Mathematical Activities','English Language Activities'],assignedClassStreamIds:['Grade 3 Jacaranda'],date:'2026-12-08',status:['CLOCKED_IN','CLOCKED_OUT','NOT_CLOCKED_IN'][i],clockInTime:i<2?'07:45 AM':null,clockOutTime:i===1?'04:15 PM':null,distanceMeters:i<2?35:null,inCompound:i===0,accuracyMeters:10}));
const faculty=()=>({date:'2026-12-08',summary:{totalTeachers:3,clockedIn:1,clockedOut:1,notClockedIn:1,attendancePercentage:67},roster});
function dataFor(url,role,state){
 const p=url.pathname.replace(/^\/api\/v1/,'');
 if(p==='/auth/profile')return user(role);
 if(p==='/auth/setup-status')return {hasAdmin:true,totalUsers:1};
 if(p==='/academics/context')return {currentYear:{id:'year',name:'2026'},currentTerm:{id:'term',name:'Term 3 - 2026',termNumber:3,startDate:'2026-09-01',endDate:'2026-12-31'}};
 if(p==='/academics/school')return {id:'fixture-school',name:'Fixture School',logoUrl:'/logo.png'};
 if(p==='/academics/classes')return [{id:'class',name:'Grade 3',gradeLevel:'GRADE_3',educationLevel:'LOWER_PRIMARY'}];
 if(p.includes('/streams'))return [{id:'stream',name:'Jacaranda',classRoomId:'class'}];
 if(p==='/teachers/me/profile')return {id:'fixture-teacher',user:user(role),assignedClassStreamIds:['stream'],specialization:['Mathematical Activities']};
 if(p==='/academics/teacher/authorized-context')return {assignedClasses:[{id:'class',name:'Grade 3',classRoomId:'class',classRoomName:'Grade 3',streamId:'stream',streamName:'Jacaranda',streams:[{id:'stream',name:'Jacaranda'}],subjectsByStream:{}}],authorizedSubjectsByClass:{class:[]},subjectAssignments:[],teacher:{id:'fixture-teacher'}};
 if(p==='/students/guardian/me')return {children:students,guardian:{user:user(role)}};
 if(p==='/students')return students;
 if(p==='/staff-leave')return {rows:[],policy:{countWeekends:false,allowances:{}},year:2026,staff:[{id:'fixture-user',name:'Fixture User',role}],balances:[],permissions:{canReview:['SUPER_ADMIN','ADMIN','HEAD_TEACHER'].includes(role),canCoordinate:false,canManagePolicy:role==='SUPER_ADMIN'}};
 if(p==='/enquiries')return {items:[],total:0,page:1,limit:20,counts:{NEW:0,CONTACTED:0,RESOLVED:0,CLOSED:0}};
 if(p==='/geofence/roster')return state.faculty||faculty();
 if(p==='/broadsheets/stream'){
  const learningAreas=process.env.AUDIT_POPULATED_REPORTS?['Mathematical Activities','English Language Activities','Kiswahili','Environmental Activities','Creative Arts','Religious Education'].map((name,i)=>({id:`area-${i}`,name})):[];
  const rows=learningAreas.length?students.map((student,i)=>({studentId:student.id,admissionNumber:student.admissionNumber,studentName:student.name,gender:'FEMALE',streamId:'stream',streamName:'Jacaranda',subjects:Object.fromEntries(learningAreas.map(area=>[area.id,{learningAreaId:area.id,learningAreaName:area.name,performanceLevel:'ME',levelLabel:'ME',numericScore:70,points:3}])),totalScore:420,averageScore:70,totalPoints:18,meanPoints:3,overallPerformanceLevel:'ME',rank:i+1,remarks:'Meeting expectations'})):[];
  return {streamId:'stream',streamName:'Jacaranda',classId:'class',className:'Grade 3',gradeLevel:'GRADE_3',termName:'Term 3',yearName:'2026',learningAreas,rows,subjectSummaries:learningAreas.map(area=>({learningAreaId:area.id,learningAreaName:area.name,averageScore:70,counts:{EE:0,ME:rows.length,AE:0,BE:0}})),streamMeanScore:70,totalStudents:rows.length};
 }
 if(p==='/finance/cashflow-ledger')return {totalMoneyIn:0,totalMoneyOut:0,netCashFlow:0,isSurplus:true,feeInflow:0,otherInflow:0,accountBalances:{bank:{balance:0,opening:0,inflows:0,outflows:0},mpesa:{balance:0,opening:0,inflows:0,outflows:0},pettyCash:{balance:0,opening:0,inflows:0,outflows:0},totalLiquidCash:0},voteHeadBreakdown:[],incomeBreakdown:[],recentLedger:[],totalLedgerCount:0};
 if(p==='/geofence')return {id:'geofence',schoolId:'fixture-school',schoolLatitude:-1.286389,schoolLongitude:36.817223,radiusMeters:150,isEnabled:true};
 if(p==='/geofence/records')return [];
 if(p==='/geofence/today')return null;
 if(p==='/attendance/daily')return {id:'register',entries:state.entries||[{studentId:'learner-0',status:'PRESENT',remarks:'Previously recorded'}]};
 if(p.startsWith('/attendance/student/'))return {stats:{totalSessions:4,present:2,absent:1,late:1,excused:0,sick:0,overallAttendanceRate:75},history:[{date:'2026-12-07',type:'DAILY_MORNING',status:'ABSENT',remarks:'Approved family appointment'}]};
 if(p.includes('/analytics/'))return {finance:{},enrolmentOverview:{classes:[]},attendanceSummary:{},recentActivities:[]};
 return [];
}
module.exports={students,user,roster,faculty,dataFor};
