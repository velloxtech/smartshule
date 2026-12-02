import {AppContainer} from '../../src/infrastructure/container';
import {setupTestFixtures} from '../helpers/testFixtures';
import {AttendanceStatus,AttendanceType,summarizeAttendance} from '../../src/core/domain/attendance/Attendance';
import {Student,StudentGender,StudentStatus,CBCGradeLevel} from '../../src/core/domain/user/Student';
import {ClassRoom,Stream,EducationLevel} from '../../src/core/domain/academic/ClassRoom';

const statuses=[AttendanceStatus.PRESENT,AttendanceStatus.LATE,AttendanceStatus.ABSENT,AttendanceStatus.EXCUSED,AttendanceStatus.SICK];
describe('Attendance status interpretation across register and administration',()=>{
 let c:AppContainer;
 const schoolId='school-001',academicYearId='year-2026',termId='term-2026-1',classRoomId='status-class',streamId='status-stream';
 const date='2026-11-18';
 const mark=(entries:Array<{studentId:string;status:AttendanceStatus}>)=>c.attendanceUseCases.markAttendance({schoolId,academicYearId,termId,classRoomId,streamId,date,type:AttendanceType.DAILY_MORNING,markedByTeacherId:'fixture-teacher',entries});
 beforeEach(async()=>{
  c=new AppContainer();await setupTestFixtures(c);
  await c.academicRepository.saveClass(ClassRoom.create({schoolId,name:'Grade 3 status check',gradeLevel:CBCGradeLevel.GRADE_3,educationLevel:EducationLevel.LOWER_PRIMARY},classRoomId));
  await c.academicRepository.saveStream(Stream.create({classRoomId,name:'Status',capacity:10},streamId));
  for(let n=0;n<5;n++)await c.studentRepository.save(Student.create({schoolId,academicYearId,classroomId:classRoomId,streamId,firstName:'Fictional',lastName:`Learner ${n}`,admissionNumber:`STATUS-${n}`,dateOfBirth:'2017-01-01',gender:StudentGender.FEMALE,gradeLevel:CBCGradeLevel.GRADE_3,status:StudentStatus.ACTIVE,guardianIds:[]},`status-student-${n}`));
 });
 it('counts late as attending and keeps all five persisted statuses separate',async()=>{
  const saved=await mark(statuses.map((status,n)=>({studentId:`status-student-${n}`,status})));
  expect(saved.summary).toMatchObject({present:1,late:1,absent:1,excused:1,sick:1,attending:2,attendancePercentage:40});
  const daily=await c.analyticsUseCases.getSchoolDashboardSummary({schoolId,date,classRoomId,academicYearId,termId});
  expect(daily.attendanceSummary).toMatchObject({present:1,late:1,absent:1,excused:1,sick:1,totalMarked:5,presentPercentage:40,completedRegisters:1,unmarkedLearners:0});
  const report=await c.attendanceUseCases.getAttendanceReport({schoolId,date,classRoomId});
  expect(report.aggregateStats).toMatchObject({present:1,late:1,absent:1,excused:1,sick:1,overallAttendanceRate:40});
 });
 it('retains partial marking without completing the class or assuming the rest are present/absent',async()=>{
  await mark([{studentId:'status-student-0',status:AttendanceStatus.EXCUSED}]);
  const daily=await c.analyticsUseCases.getSchoolDashboardSummary({schoolId,date,classRoomId,academicYearId,termId});
  expect(daily.attendanceSummary).toMatchObject({present:0,absent:0,excused:1,totalMarked:1,unmarkedLearners:4,completedRegisters:0,unmarkedRegisters:1,presentPercentage:0});
 });
 it('follow-up resolution and subsequent saves preserve history without excusing an absence',async()=>{
  const saved=await mark([{studentId:'status-student-0',status:AttendanceStatus.ABSENT}]);
  await c.attendanceUseCases.recordAbsenceFollowUp(saved.id,'status-student-0',{resolutionStatus:'RESOLVED',guardianResponse:'Contact completed; register status unchanged'});
  const updated=await mark([{studentId:'status-student-0',status:AttendanceStatus.ABSENT}]);
  expect(updated.entries[0]).toMatchObject({status:'ABSENT',followUp:{resolutionStatus:'RESOLVED'}});
 });
 it('rejects invalid statuses and duplicate learners without saving a partial register',async()=>{
  await expect(mark([{studentId:'status-student-0',status:'UNKNOWN' as AttendanceStatus}])).rejects.toThrow('Select Present');
  await expect(mark([{studentId:'status-student-0',status:AttendanceStatus.PRESENT},{studentId:'status-student-0',status:AttendanceStatus.ABSENT}])).rejects.toThrow('only appear once');
  expect(await c.attendanceRepository.findRegister(streamId,date,AttendanceType.DAILY_MORNING,classRoomId)).toBeNull();
 });
 it('never reports perfect attendance when no attendance has been recorded',()=>{
  expect(summarizeAttendance([])).toMatchObject({marked:0,attending:0,attendancePercentage:0});
  expect(summarizeAttendance([{status:'NOT_RECORDED'}])).toMatchObject({marked:0,unmarked:1,attendancePercentage:0});
 });
 it('morning dashboard ignores afternoon or lesson attendance rather than picking an arbitrary status',async()=>{
  await c.attendanceUseCases.markAttendance({schoolId,academicYearId,termId,classRoomId,streamId,date,type:AttendanceType.DAILY_AFTERNOON,markedByTeacherId:'fixture-teacher',entries:[{studentId:'status-student-0',status:AttendanceStatus.PRESENT}]});
  const daily=await c.analyticsUseCases.getSchoolDashboardSummary({schoolId,date,classRoomId,academicYearId,termId});
  expect(daily.attendanceSummary).toMatchObject({totalMarked:0,completedRegisters:0,unmarkedLearners:5,hasData:false});
 });

});
