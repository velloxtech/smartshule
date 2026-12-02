import { CalendarPlanningController } from '../../src/infrastructure/http/controllers/CalendarPlanningController';
import { AppContainer } from '../../src/infrastructure/container';
import { AcademicYear, AcademicTerm } from '../../src/core/domain/academic/AcademicYear';
import { ClassRoom, LearningArea, EducationLevel } from '../../src/core/domain/academic/ClassRoom';
import { SubjectTeacherAssignment } from '../../src/core/domain/academic/TeacherAssignment';
import { CBCGradeLevel } from '../../src/core/domain/user/Student';
import { Teacher } from '../../src/core/domain/user/Teacher';
import { User, UserRole, UserStatus } from '../../src/core/domain/user/User';
import { Strand, SubStrand } from '../../src/core/domain/cbc/CbcAssessment';
import { Timetable } from '../../src/core/domain/timetable/Timetable';

// Every record belongs to a new in-memory container; no real database or integrations.
describe('Teaching workspace continuation and reporting', () => {
  let c: AppContainer;
  const teacher = { userId: 'weekly-teacher', role: UserRole.TEACHER, schoolId: 'weekly-school' };
  const admin = { userId: 'weekly-admin', role: UserRole.ADMIN, schoolId: 'weekly-school' };
  const scope = { schoolId: teacher.schoolId, academicYearId: 'weekly-year', termId: 'weekly-term', classRoomId: 'weekly-class', learningAreaId: 'weekly-math' };
  const content = { specificLearningOutcomes: ['Compare fractions'], keyInquiryQuestions: ['Which fraction is larger?'], learningExperiences: ['Compare paper models'], learningResources: ['Paper'], assessmentMethods: ['Observe comparisons'] };

  beforeEach(async () => {
    c = new AppContainer();
    await c.academicRepository.saveYear(AcademicYear.create({ schoolId: teacher.schoolId, name: '2026', startDate: '2026-01-01', endDate: '2026-12-31', isCurrent: true }, scope.academicYearId));
    await c.academicRepository.saveTerm(AcademicTerm.create({ academicYearId: scope.academicYearId, name: 'Term 3', termNumber: 3, startDate: '2026-11-09', endDate: '2026-11-20', isCurrent: true }, scope.termId));
    await c.academicRepository.saveClass(ClassRoom.create({ schoolId: teacher.schoolId, name: 'Grade 3', gradeLevel: CBCGradeLevel.GRADE_3, educationLevel: EducationLevel.LOWER_PRIMARY }, scope.classRoomId));
    await c.academicRepository.saveLearningArea(LearningArea.create({ schoolId: teacher.schoolId, name: 'Mathematics', code: 'MATH', gradeLevel: CBCGradeLevel.GRADE_3, educationLevel: EducationLevel.LOWER_PRIMARY, isElective: false }, scope.learningAreaId));
    await c.userRepository.save(User.create({ email: 'weekly@example.test', firstName: 'Weekly', lastName: 'Teacher', role: UserRole.TEACHER, status: UserStatus.ACTIVE, schoolId: teacher.schoolId, passwordHash: 'test-only' }, teacher.userId));
    await c.userRepository.save(User.create({ email: 'admin@example.test', firstName: 'Weekly', lastName: 'Admin', role: admin.role, status: UserStatus.ACTIVE, schoolId: admin.schoolId, passwordHash: 'test-only' }, admin.userId));
    await c.teacherRepository.save(Teacher.create({ userId: teacher.userId, employeeNumber: 'W1', specialization: [], assignedClassStreamIds: [] }, 'weekly-profile'));
    await c.academicRepository.saveSubjectTeacherAssignment(SubjectTeacherAssignment.create({ ...scope, teacherId: 'weekly-profile', role: 'SUBJECT_TEACHER', isActive: true, effectiveFrom: '2020-01-01' }, 'weekly-duty'));
    await c.CBCAssessmentRepository.saveStrand(Strand.create({ learningAreaId: scope.learningAreaId, gradeLevel: CBCGradeLevel.GRADE_3, code: 'N1', title: 'Numbers' }, 'weekly-strand'));
    await c.CBCAssessmentRepository.saveSubStrand(SubStrand.create({ strandId: 'weekly-strand', code: 'F1', title: 'Fractions', specificLearningOutcomes: ['Compare fractions'] }, 'weekly-sub'));
    await c.timetableRepository.save(Timetable.create({ ...scope, isActive: true, slots: [{ id: 'weekly-period', dayOfWeek: 'MONDAY', periodNumber: 1, startTime: '09:00', endTime: '09:40', learningAreaId: scope.learningAreaId, isBreak: false, isLunch: false }] }, 'weekly-timetable'));
    await c.calendarPlanning.saveCalendar(admin, scope, { startDate: '2026-11-09', endDate: '2026-11-20', teachingDays: [1, 2, 3, 4, 5], exceptions: [], published: true }, 0);
  });

  const saveCoverage = () => c.termAllocations.saveDraft(teacher, scope, [{ subStrandId: 'weekly-sub', lessons: 2 }], 0);
  const saveReadyCoverage = saveCoverage;
  const prepare = async () => {
    const approved = await saveReadyCoverage();
    return c.termAllocations.prepareWeekly(teacher, approved.scheme.id, approved.scheme.planningState!.revision);
  };

  it('retains partial teaching history, reschedules and completes a later session without another scheme approval', async () => {
    let draft=await prepare();
    const entry=draft.scheme.entries[0];
    draft=await c.termAllocations.saveWeeklyLesson(teacher,draft.scheme.id,entry.id,draft.scheme.planningState!.revision,content);
    await c.termAllocations.submitWeekly(teacher,draft.scheme.id,draft.scheme.planningState!.revision,[entry.id]);
    await c.curriculumUseCases.reviewScheme(draft.scheme.id,admin.userId,true,'Ready for teaching',admin);
    const record=(body:any,actor=teacher):Promise<any>=>new Promise((resolve,reject)=>new CalendarPlanningController(c).recordTaught({user:actor,query:scope,body:{schemeId:draft.scheme.id,schemeEntryId:entry.id,notes:'Practised comparing paper fractions',...body}} as any,{json:resolve} as any,reject));
    const first=(await record({actualDate:'2026-11-09',teachingStatus:'PARTIAL',outcomesCovered:[],remainingWork:'Children need more practice',nextTeachingDate:'2026-11-10',comprehensionLevel:'NEEDS_REMEDIATION'})).data;
    await c.recordOfWorkUseCases.submitDiaryEntry(first.id,teacher);
    const before=await c.termAllocations.weekly(teacher,draft.scheme.id);
    expect(before.weeks[0].lessons[0].statuses.taught).toBe(false);
    expect(before.coverageSummary.confirmedOutcomes).toBe(0);
    const second=(await record({actualDate:'2026-11-10',teachingStatus:'REQUIRES_REVISION',outcomesCovered:[],continuationOfRecordId:first.id,nextTeachingDate:'2026-11-11'})).data;
    await c.recordOfWorkUseCases.submitDiaryEntry(second.id,teacher);
    await expect(record({actualDate:'2026-11-10',teachingStatus:'COMPLETED',continuationOfRecordId:first.id})).rejects.toThrow('already has a record');
    const last=(await record({actualDate:'2026-11-11',teachingStatus:'COMPLETED',outcomesCovered:content.specificLearningOutcomes,continuationOfRecordId:second.id})).data;
    await c.recordOfWorkUseCases.submitDiaryEntry(last.id,teacher);
    const reported=await c.termAllocations.weekly(teacher,draft.scheme.id);
    expect(reported.coverageSummary.recordedOutcomes).toBe(1);
    expect(reported.coverageSummary.confirmedOutcomes).toBe(0);
    await c.recordOfWorkUseCases.approveDiaryEntry(last.id,{},admin);
    const verified=await c.termAllocations.weekly(teacher,draft.scheme.id);
    expect(verified.coverageSummary.confirmedOutcomes).toBe(1);
    expect(verified.weeks[0].lessons[0].recordsOfWork).toHaveLength(3);
    expect((await c.recordOfWorkRepository.findById(first.id))!.toJSON().reflectionData?.remainingWork).toBe('Children need more practice');
    expect((await c.schemeOfWorkRepository.findById(draft.scheme.id))!.entries[0].scheduledDate).toBe('2026-11-09');
    const remedial=(await record({actualDate:'2026-11-12',teachingStatus:'REQUIRES_REVISION',outcomesCovered:[],continuationOfRecordId:last.id,notes:'Repeat fraction activities for learners needing support'})).data;
    await c.recordOfWorkUseCases.submitDiaryEntry(remedial.id,teacher);
    const repeated=await c.termAllocations.weekly(teacher,draft.scheme.id);
    expect(repeated.weeks[0].lessons[0].recordsOfWork).toHaveLength(4);
    expect(repeated.coverageSummary.confirmedOutcomes).toBe(1);
    await c.academicRepository.saveTerm(AcademicTerm.create({academicYearId:scope.academicYearId,name:'Next planning period',termNumber:1,startDate:'2026-11-21',endDate:'2026-11-30',isCurrent:false},'weekly-next'));
    const continuity=await c.planningWorkflow.continuity(admin,{...scope,termId:'weekly-next'});
    expect(continuity.unfinishedEntries.some(item=>item.sourceEntryId===entry.id)).toBe(true);
    await expect(record({actualDate:'2026-11-12',teachingStatus:'IN_PROGRESS',continuationOfRecordId:'missing-record'})).rejects.toThrow('submitted teaching session');
    await expect(record({actualDate:'2026-11-12',teachingStatus:'IN_PROGRESS'}, {...teacher,userId:'unassigned-teacher'})).rejects.toThrow();
  });

  it('never claims outcomes for rescheduled work or accepts invalid follow-up dates', async()=>{
    let draft=await prepare();const entry=draft.scheme.entries[0];
    draft=await c.termAllocations.saveWeeklyLesson(teacher,draft.scheme.id,entry.id,draft.scheme.planningState!.revision,content);
    await c.termAllocations.submitWeekly(teacher,draft.scheme.id,draft.scheme.planningState!.revision,[entry.id]);
    await c.curriculumUseCases.reviewScheme(draft.scheme.id,admin.userId,true,'Ready',admin);
    const record=(body:any):Promise<any>=>new Promise((resolve,reject)=>new CalendarPlanningController(c).recordTaught({user:teacher,query:scope,body:{schemeId:draft.scheme.id,schemeEntryId:entry.id,actualDate:'2026-11-09',notes:'Moved to another teaching day',teachingStatus:'RESCHEDULED',...body}} as any,{json:resolve} as any,reject));
    await expect(record({outcomesCovered:content.specificLearningOutcomes})).rejects.toThrow('cannot claim taught outcomes');
    await expect(record({nextTeachingDate:'2026-11-08'})).rejects.toThrow('follow-up date');
    await expect(record({nextTeachingDate:'2026-11-21'})).rejects.toThrow('follow-up date');
    await record({nextTeachingDate:'2026-11-12',outcomesCovered:[]});
    const weekly=await c.termAllocations.weekly(teacher,draft.scheme.id);
    expect(weekly.weeks[0].lessons[0].statuses.taught).toBe(false);
    expect(weekly.coverageSummary.recordedOutcomes).toBe(0);
  });

  it('saves learner differentiation with a scheme-linked plan without adding lesson approval',async()=>{
    let draft=await prepare();const entry=draft.scheme.entries[0];
    draft=await c.termAllocations.saveWeeklyLesson(teacher,draft.scheme.id,entry.id,draft.scheme.planningState!.revision,content);
    await c.termAllocations.submitWeekly(teacher,draft.scheme.id,draft.scheme.planningState!.revision,[entry.id]);
    await c.curriculumUseCases.reviewScheme(draft.scheme.id,admin.userId,true,'Ready',admin);
    const plan=await c.curriculumUseCases.createLessonPlan({teacherId:teacher.userId,...scope,schemeOfWorkEntryId:entry.id,lessonDate:'2026-11-09',lessonTime:'09:00-09:40',durationMinutes:40,strand:entry.strandTitle,subStrand:entry.subStrandTitle,specificLearningOutcomes:content.specificLearningOutcomes,keyInquiryQuestions:[],coreCompetenciesAddressed:[],valuesAddressed:[],learningResources:content.learningResources,differentiation:'Use larger paper pieces and support a small group',steps:[{stepNumber:1,stepTitle:'Development',durationMinutes:40,teacherActivities:'Model fractions',learnerActivities:'Compare pieces'}]},teacher);
    const saved=(await c.lessonPlanRepository.findById(plan.id))!.toJSON();
    expect(saved.differentiation).toBe('Use larger paper pieces and support a small group');
    expect(saved.status).toBe('DRAFT');
  });

});
