import {AppContainer} from '../../src/infrastructure/container';
import {User, UserRole, UserStatus} from '../../src/core/domain/user/User';
import {Student, StudentStatus, StudentGender, CBCGradeLevel} from '../../src/core/domain/user/Student';
import {AcademicYear, AcademicTerm} from '../../src/core/domain/academic/AcademicYear';
import {ClassRoom, EducationLevel, LearningArea, Stream} from '../../src/core/domain/academic/ClassRoom';
import {Teacher} from '../../src/core/domain/user/Teacher';
import {SubjectTeacherAssignment} from '../../src/core/domain/academic/TeacherAssignment';
import {FormativeAssessment, SummativeAssessment, AssessmentMethod, PerformanceLevel} from '../../src/core/domain/cbc/CbcAssessment';
import type {AssessmentToolSession} from '../../src/core/domain/cbc/AssessmentTool';
import {recordedScorePercentage} from '../../src/application/shared/AssessmentReporting';

const admin = {userId:'admin', schoolId:'school', role:UserRole.ADMIN};
const teacher = {userId:'teacher-user', schoolId:'school', role:UserRole.TEACHER};
describe('Assessment reporting uses saved outcomes and marks', () => {
  let c: AppContainer;
  beforeEach(async () => {
    c = new AppContainer();
    await c.academicRepository.saveYear(AcademicYear.create({schoolId:'school', name:'2026', startDate:'2026-01-01', endDate:'2026-12-31', isCurrent:true}, 'year'));
    await c.academicRepository.saveTerm(AcademicTerm.create({academicYearId:'year', name:'Term 3', termNumber:3, startDate:'2026-09-01', endDate:'2026-12-31', isCurrent:true},'term-2026-3'));
    await c.academicRepository.saveClass(ClassRoom.create({schoolId:'school', name:'Grade 4', gradeLevel:CBCGradeLevel.GRADE_4, educationLevel:EducationLevel.UPPER_PRIMARY},'class'));
    for (const id of ['east','west']) await c.academicRepository.saveStream(Stream.create({classRoomId:'class', name:id, capacity:30},id));
    for (const id of ['math','science']) await c.academicRepository.saveLearningArea(LearningArea.create({schoolId:'school', name:id==='math'?'Mathematics':'Science', code:id, gradeLevel:CBCGradeLevel.GRADE_4, educationLevel:EducationLevel.UPPER_PRIMARY, isElective:false},id));
    for (const [id,schoolId,streamId] of [['own','school','east'],['peer','school','west'],['foreign','other-school','east']]) await c.studentRepository.save(Student.create({schoolId, classroomId:'class', streamId, firstName:id,lastName:'Learner',admissionNumber:id,gradeLevel:CBCGradeLevel.GRADE_4,academicYearId:'year',dateOfBirth:'2015-01-01',gender:StudentGender.FEMALE,guardianIds:[],status:StudentStatus.ACTIVE},id));
    await c.userRepository.save(User.create({firstName:'Math',lastName:'Teacher',schoolId:'school',role:UserRole.TEACHER,status:UserStatus.ACTIVE,passwordHash:'unused'},teacher.userId));
    await c.teacherRepository.save(Teacher.create({userId:teacher.userId,employeeNumber:'T1',specialization:[],assignedClassStreamIds:[]},'teacher'));
    await c.academicRepository.saveSubjectTeacherAssignment(SubjectTeacherAssignment.create({teacherId:'teacher',schoolId:'school',academicYearId:'year',classRoomId:'class',streamId:'east',learningAreaId:'math',role:'SUBJECT_TEACHER',effectiveFrom:'2026-01-01',isActive:true},'duty'));
  });
  const formative = async (c:AppContainer, id='f', studentId='own', area='math') => c.CBCAssessmentRepository.saveFormative(FormativeAssessment.create({studentId,teacherId:'teacher',learningAreaId:area,subStrandId:'sub',academicYearId:'year',termId:'term-2026-t3',assessmentDate:'2026-12-10',assessmentMethod:AssessmentMethod.OBSERVATION,performanceLevel:PerformanceLevel.MEETING_EXPECTATIONS,specificOutcomeTested:'Outcome',teacherRemarks:'Saved observation'},id));
  const summative = async (c:AppContainer,id='s',studentId='own',area='math',rawScore=0) => c.CBCAssessmentRepository.saveSummative(SummativeAssessment.create({studentId,teacherId:'teacher',learningAreaId:area,academicYearId:'year',termId:'term-2026-3',evaluationDate:'2026-12-11',strandScores:[{strandId:'strand',strandTitle:'Saved strand',rawScore,maxScore:50,performanceLevel:PerformanceLevel.APPROACHING_EXPECTATIONS}],overallPerformanceLevel:PerformanceLevel.APPROACHING_EXPECTATIONS,teacherRemarks:'Recorded result'},id));
  it('includes saved CBC results even when the tool-session repository is empty',async()=>{
    await formative(c); await summative(c);
    const report=await c.assessmentToolUseCases.getReportingRecords({academicYearId:'year',termId:'term-2026-3'},admin);
    expect(report).toHaveLength(2);
    expect(report.find(r=>r.source==='CBC_SUMMATIVE')).toMatchObject({scorePercentage:0,status:'RECORDED',learningAreaName:'Mathematics'});
    expect(report.find(r=>r.source==='CBC_FORMATIVE')?.scorePercentage).toBeNull();
    const summary=await c.assessmentToolUseCases.getSummaryAndMonitoring({academicYearId:'year',termId:'term-2026-3'},admin);
    expect(summary).toMatchObject({assessmentsConducted:2,toolSessionsConducted:0,assessedLearners:1,totalLearners:2,completionPercentage:50,competencyProgressPercentage:50,distribution:{EE:0,ME:1,AE:1,BE:0}});
    expect(summary.teacherActivity[0]).toMatchObject({teacherName:'Math Teacher',assessmentCount:2,totalSessions:0});
    expect(await c.assessmentToolRepository!.list('school')).toHaveLength(0);
  });
  it('does not count blank or draft tool entries as assessed learners or proficiency',async()=>{
    const record:AssessmentToolSession={id:'draft',schoolId:'school',teacherId:teacher.userId,toolType:'FORMATIVE',title:'Draft',academicYearId:'year',termId:'term-2026-3',classRoomId:'class',streamId:'east',learningAreaId:'math',assessmentDate:'2026-12-11',indicators:[{id:'i',title:'Indicator'}],entries:[{studentId:'own',studentName:'Own',admissionNumber:'own',indicatorRatings:{i:PerformanceLevel.EXCEEDING_EXPECTATIONS}}],status:'DRAFT',parentVisible:false,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
    await c.assessmentToolRepository!.save(record);
    await c.assessmentToolRepository!.save({...record,id:'blank-submitted',status:'SUBMITTED',entries:[{studentId:'peer',studentName:'Peer',admissionNumber:'peer',indicatorRatings:{}}]});
    const summary=await c.assessmentToolUseCases.getSummaryAndMonitoring({academicYearId:'year'},admin);
    expect(summary).toMatchObject({assessmentsConducted:0,assessedLearners:0,completionPercentage:0,competencyProgressPercentage:null,assessmentsPending:1});
    expect(await c.assessmentToolUseCases.getReportingRecords({academicYearId:'year'},admin)).toEqual([]);
    const teacherSummary=await c.assessmentToolUseCases.getSummaryAndMonitoring({academicYearId:'year'},teacher);
    expect(teacherSummary.assessmentsPending).toBe(1);
  });
  it('limits teacher results to the assigned stream and learning area and excludes other schools',async()=>{
    await formative(c); await summative(c,'other-subject','own','science',40); await summative(c,'other-stream','peer','math',40); await summative(c,'other-school','foreign','math',40);
    const records=await c.assessmentToolUseCases.getReportingRecords({academicYearId:'year'},teacher);
    expect(records.map(r=>r.sourceRecordId)).toEqual(['f']);
    expect((await c.assessmentToolUseCases.getReportingRecords({academicYearId:'year'},admin))).toHaveLength(3);
    const summary=await c.assessmentToolUseCases.getSummaryAndMonitoring({academicYearId:'year'},teacher);
    expect(summary).toMatchObject({totalLearners:1,assessedLearners:1,assessmentsConducted:1,competencyProgressPercentage:100});
  });
  it('rejects invalid selected periods instead of silently falling back',async()=>{
    await expect(c.assessmentToolUseCases.getReportingRecords({academicYearId:'missing'},admin)).rejects.toThrow('selected academic year');
    await expect(c.assessmentToolUseCases.getSummaryAndMonitoring({academicYearId:'year',termId:'missing'},admin)).rejects.toThrow('selected term');
    await expect(c.assessmentToolUseCases.getReportingRecords({academicYearId:'year'},{...admin,role:UserRole.PARENT})).rejects.toThrow('restricted');
  });
  it('collapses repeated imports and flags disagreements without selecting a guessed mark',async()=>{
    await summative(c,'copy-a'); await summative(c,'copy-b');
    let records=await c.assessmentToolUseCases.getReportingRecords({academicYearId:'year'},admin);
    expect(records).toHaveLength(1); expect(records[0].scorePercentage).toBe(0); expect(records[0].duplicateIds).toHaveLength(2);
    await summative(c,'conflicting-copy','own','math',30);
    records=await c.assessmentToolUseCases.getReportingRecords({academicYearId:'year'},admin);
    expect(records).toHaveLength(1); expect(records[0].scorePercentage).toBeNull(); expect(records[0].scoreIssue).toMatch(/Conflicting duplicate/);
    expect(records[0].entries[0].overallLevel).toBeUndefined();
    const summary=await c.assessmentToolUseCases.getSummaryAndMonitoring({academicYearId:'year'},admin);
    expect(summary).toMatchObject({assessmentsConducted:1,assessedLearners:0,competencyProgressPercentage:null});
  });
  it('excludes orphaned results and leaves invalid stored marks unscored for review',async()=>{
    await summative(c,'orphan','missing-learner','math',20); await summative(c,'invalid','own','math',150);
    const records=await c.assessmentToolUseCases.getReportingRecords({academicYearId:'year'},admin);
    expect(records).toHaveLength(1); expect(records[0].sourceRecordId).toBe('invalid'); expect(records[0].scorePercentage).toBeNull(); expect(records[0].scoreIssue).toMatch(/exceeds/);
  });
  it('calculates weighted raw marks, preserves zero, and leaves unscored rubrics missing',()=>{
    const base={strandId:'x',strandTitle:'X',performanceLevel:PerformanceLevel.EXCEEDING_EXPECTATIONS};
    expect(recordedScorePercentage([{...base,rawScore:10,maxScore:20},{...base,rawScore:20,maxScore:80}])).toBe(30);
    expect(recordedScorePercentage([{...base,rawScore:0,maxScore:50}])).toBe(0);
    expect(recordedScorePercentage([base])).toBeNull();
    expect(recordedScorePercentage({ENG:80})).toBeNull();
    expect(recordedScorePercentage([{...base,rawScore:1,maxScore:0}])).toBeNull();
  });
});
