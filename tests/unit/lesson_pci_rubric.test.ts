import {PostgresLessonPlanRepository} from '../../src/infrastructure/database/postgres/PostgresRepositories';
import {LessonPlan} from '../../src/core/domain/curriculum-plan/LessonPlan';
import {LessonRubricService,lessonAssessmentCohort} from '../../src/application/planning/LessonRubricService';
import {Student,StudentGender,StudentStatus,CBCGradeLevel} from '../../src/core/domain/user/Student';
import {PciIntegration,validatePciIntegrations} from '../../src/core/domain/curriculum-plan/LessonAssessment';
import {CreateLessonPlanSchema} from '../../src/infrastructure/http/controllers/CurriculumPlanController';
const scope={schoolId:'school',classRoomId:'class',streamId:'stream',academicYearId:'2027'};
const makeStudent=(id:string,changes:any={})=>Student.create({admissionNumber:'0001',firstName:'Fixture',lastName:id,dateOfBirth:'2018-01-01',gender:StudentGender.FEMALE,gradeLevel:CBCGradeLevel.GRADE_3,classroomId:scope.classRoomId,streamId:scope.streamId,schoolId:scope.schoolId,academicYearId:scope.academicYearId,guardianIds:[],status:StudentStatus.ACTIVE,...changes},id);
const rubric=Array.from({length:3},(_,i)=>({criterion:`Criterion ${i+1}`,exceeds:'Independently demonstrates',meets:'Demonstrates with confidence',approaching:'Demonstrates with support',below:'Requires significant guidance'}));
const rating=(studentId='one')=>({studentId,ratings:rubric.map((_,criterionIndex)=>({criterionIndex,level:3})),evidence:'Observed during the practical task',followUp:'Continue practice'});
const pci:PciIntegration={categoryCode:'PCI_04',reference:'GRACE_SEEDS_PCI_2027',specificIssue:'Financial literacy',learningOutcome:'Make a budget',learningActivity:'Prepare a shopping budget',coreCompetency:'CRITICAL_THINKING_AND_PROBLEM_SOLVING',valuePromoted:'RESPONSIBILITY',assessmentMethod:'Practical budgeting exercise',evidence:'Completed learner budget worksheet'};

describe('Individual lesson rubric assessment boundaries',()=>{
 const students=[makeStudent('one'),makeStudent('other-school',{schoolId:'other'}),makeStudent('other-class',{classroomId:'other'}),makeStudent('other-stream',{streamId:'other'}),makeStudent('other-year',{academicYearId:'2026'}),makeStudent('inactive',{status:StudentStatus.INACTIVE})];
 const service=new LessonRubricService({findAll:async()=>students} as any);
 it('filters a repository result to the exact active lesson cohort',async()=>{expect(await service.roster(scope)).toEqual([{id:'one',name:'Fixture one',admissionNumber:'0001'}]);});
 it.each(['other-school','other-class','other-stream','other-year','inactive','missing'])('rejects a learner outside the lesson cohort: %s',async id=>{await expect(service.assess(scope,rubric,[rating(id)],'teacher','COMPLETED')).rejects.toThrow('Every assessed learner');});
 it('snapshots trusted names and lesson descriptors rather than client-supplied labels',async()=>{
  const [saved]=await service.assess(scope,rubric,[{...rating(),studentName:'Forged name'} as any],'teacher','PARTIAL');
  expect(saved).toMatchObject({studentName:'Fixture one',admissionNumber:'0001',assessedByUserId:'teacher',ratings:[{criterionIndex:0,criterion:'Criterion 1',level:3,descriptor:'Demonstrates with confidence'},{criterionIndex:1},{criterionIndex:2}]});expect(saved.assessedAt).toBeTruthy();
 });
 it.each([[4,'EE'],[3,'ME'],[2,'AE'],[1,'BE']])('records score %i as %s for overall lesson understanding',async(score,code)=>{
  const [saved]=await service.assess(scope,undefined,[{...rating(),ratings:[{criterionIndex:0,level:Number(score)}]}],'teacher','COMPLETED');
  expect(saved.ratings[0].performanceLevel).toBe(code);expect(saved.ratings[0].criterion).toBe('Overall understanding of the lesson');
 });
 it('does not assign a default score to learners who were not assessed',async()=>{expect(await service.assess(scope,rubric,[],'teacher','COMPLETED')).toEqual([]);});
 it('requires complete unique criteria, evidence and actual teaching',async()=>{
  for(const rows of [[rating(),rating()],[{...rating(),ratings:[{criterionIndex:0,level:3}]}],[{...rating(),ratings:rubric.map(()=>({criterionIndex:0,level:3}))}],[{...rating(),ratings:rubric.map((_,criterionIndex)=>({criterionIndex,level:5}))}],[{...rating(),evidence:' '}]])await expect(service.assess(scope,rubric,rows,'teacher','COMPLETED')).rejects.toThrow();
  const [overall]=await service.assess(scope,undefined,[{...rating(),ratings:[{criterionIndex:0,level:3}]}],'teacher','COMPLETED');
  expect(overall.ratings).toEqual([{criterionIndex:0,criterion:'Overall understanding of the lesson',level:3,performanceLevel:'ME',descriptor:'Meeting expectations'}]);
  for(const status of ['POSTPONED','CANCELLED'])await expect(service.assess(scope,rubric,[rating()],'teacher',status)).rejects.toThrow('lesson that was taught');
 });
});
describe('PCI planning records from the school matrix',()=>{
 it('validates the six-category reference and ties integration to the lesson focus',()=>{
  expect(()=>validatePciIntegrations([pci],['Make a budget'],[pci.coreCompetency],[pci.valuePromoted])).not.toThrow();
  for(const row of [{...pci,categoryCode:'UNKNOWN'},{...pci,learningActivity:''},{...pci,reference:'unverified'}])expect(()=>validatePciIntegrations([row as any],['Make a budget'],[pci.coreCompetency],[pci.valuePromoted])).toThrow();
  expect(()=>validatePciIntegrations([pci],['Compare shapes'],[pci.coreCompetency],[pci.valuePromoted])).toThrow('must be selected');
 });
 it('retains PCI integration in the transport schema without accepting an unknown category',()=>{
  const partial=CreateLessonPlanSchema.pick({pciIntegrations:true});expect(partial.parse({pciIntegrations:[pci]}).pciIntegrations).toEqual([pci]);expect(()=>partial.parse({pciIntegrations:[{...pci,categoryCode:'UNKNOWN'}]})).toThrow();
 });
});


it('round-trips PCI integration and assessment criteria through PostgreSQL lesson metadata',async()=>{
 const plan=LessonPlan.create({teacherId:'teacher',learningAreaId:'area',classRoomId:'class',lessonDate:'2027-02-01',durationMinutes:35,strand:'Measurement',subStrand:'Money',specificLearningOutcomes:['Make a budget'],keyInquiryQuestions:['How can we plan spending?'],coreCompetenciesAddressed:[],valuesAddressed:[],learningResources:['Paper'],steps:[],pciIntegrations:[pci],assessmentRubric:rubric},'stored-plan');
 const query=jest.fn().mockResolvedValue({rows:[]});const repository=new PostgresLessonPlanRepository({query} as any);
 await repository.save(plan);const metadata=JSON.parse(query.mock.calls[0][1][27]);expect(metadata.pciIntegrations).toEqual([pci]);expect(metadata.assessmentRubric).toEqual(rubric);
 query.mockResolvedValueOnce({rows:[{id:plan.id,teacher_id:'teacher',learning_area_id:'area',classroom_id:'class',lesson_date:'2027-02-01',duration_minutes:35,strand:'Measurement',sub_strand:'Money',specific_learning_outcomes:['Make a budget'],key_inquiry_questions:['How can we plan spending?'],core_competencies_addressed:[],values_addressed:[],learning_resources:['Paper'],steps:[],lesson_details:metadata,created_at:new Date(),updated_at:new Date()}]});
 const reloaded=await repository.findById(plan.id);expect(reloaded!.toJSON().pciIntegrations).toEqual([pci]);expect(reloaded!.toJSON().assessmentRubric).toEqual(rubric);
});


describe('lesson-bound cohort resolution',()=>{
 const plan={classRoomId:'lesson-class',streamId:'lesson-stream',learningAreaId:'math'};
 const scheme={...plan,academicYearId:'2027'};
 it('takes the roster class and stream from the saved lesson',()=>{expect(lessonAssessmentCohort('school',plan,scheme)).toEqual({schoolId:'school',classRoomId:'lesson-class',streamId:'lesson-stream',academicYearId:'2027'});});
 it.each([{classRoomId:'different-class'},{streamId:'different-stream'},{learningAreaId:'different-area'}])('rejects a lesson/scheme mismatch %j',changes=>{expect(()=>lessonAssessmentCohort('school',{...plan,...changes},scheme)).toThrow('must match');});
 it('never queries a school-wide roster when the class or academic year is missing',async()=>{
  const findAll=jest.fn().mockResolvedValue([]);const service=new LessonRubricService({findAll} as any);
  for(const missing of [{classRoomId:''},{schoolId:''},{academicYearId:''}])await expect(service.roster({...scope,...missing})).rejects.toThrow('verified lesson class');
  expect(findAll).not.toHaveBeenCalled();
 });
});

it.each(['object','json-text'])('retains PCI metadata across list, detail and scheme lookup when stored as %s',async(format)=>{
 const metadata={pcis:['Water conservation'],pciIntegrations:[pci],assessmentRubric:rubric};
 const row={id:'pci-plan',teacher_id:'teacher',learning_area_id:'area',classroom_id:'class',lesson_date:'2027-02-01',duration_minutes:35,strand:'Measurement',sub_strand:'Money',specific_learning_outcomes:['Make a budget'],key_inquiry_questions:[],core_competencies_addressed:[],values_addressed:[],learning_resources:[],steps:[],lesson_details:format==='json-text'?JSON.stringify(metadata):metadata};
 const repository=new PostgresLessonPlanRepository({query:jest.fn().mockResolvedValue({rows:[row]})} as any);
 const variants=[await repository.findById(row.id),...(await repository.findAll()),...(await repository.findBySchemeEntryId('entry'))];
 for(const plan of variants){expect(plan!.toJSON().pcis).toEqual(metadata.pcis);expect(plan!.toJSON().pciIntegrations).toEqual([pci]);expect(plan!.toJSON().assessmentRubric).toEqual(rubric);}
});
