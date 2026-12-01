import {ValidationError} from '../shared/Errors';
export const PCI_CATEGORY_NAMES = {
  PCI_01:'Global Citizenship', PCI_02:'Health Education', PCI_03:'Life Skills and Values Education',
  PCI_04:'Education for Sustainable Development (ESD)', PCI_05:'Learner Support Programmes', PCI_06:'Community Service Learning and Parental Engagement',
} as const;
export interface PciIntegration {
  categoryCode:keyof typeof PCI_CATEGORY_NAMES;
  specificIssue:string; learningOutcome:string; learningActivity:string; coreCompetency:string;
  valuePromoted:string; assessmentMethod:string; evidence:string;
  reference:'GRACE_SEEDS_PCI_2027';
}
export interface LessonRubricCriterion {criterion:string;exceeds:string;meets:string;approaching:string;below:string}
export const lessonRubricCriteria=(rubric:LessonRubricCriterion[]|undefined):LessonRubricCriterion[]=>rubric?.length?rubric:[{
  criterion:'Overall understanding of the lesson',exceeds:'Exceeding expectations',meets:'Meeting expectations',approaching:'Approaching expectations',below:'Below expectations',
}];
export interface LearnerRubricInput {studentId:string;ratings:Array<{criterionIndex:number;level:number}>;evidence:string;followUp?:string}
export interface LearnerRubricAssessment {
  studentId:string;studentName:string;admissionNumber:string;
  ratings:Array<{criterionIndex:number;criterion:string;level:number;performanceLevel?:'EE'|'ME'|'AE'|'BE';descriptor:string}>;
  evidence:string;followUp?:string;assessedByUserId:string;assessedAt:string;
}
export function validatePciIntegrations(rows:PciIntegration[]|undefined, outcomes:string[], competencies:string[], values:string[]) {
  if(!rows)return;
  if(!Array.isArray(rows)||rows.length>20)throw new ValidationError('Use at most 20 PCI integration records per lesson.');
  for(const row of rows){
    if(!row||!Object.prototype.hasOwnProperty.call(PCI_CATEGORY_NAMES,row.categoryCode)||row.reference!=='GRACE_SEEDS_PCI_2027')throw new ValidationError('Select a PCI category from the school integration matrix.');
    for(const key of ['specificIssue','learningOutcome','learningActivity','coreCompetency','valuePromoted','assessmentMethod','evidence'] as const)
      if(typeof row[key]!=='string'||!row[key].trim()||row[key].length>4000)throw new ValidationError('Complete the PCI issue, outcome, activity, competency, value, assessment and evidence fields.');
    if(!outcomes.includes(row.learningOutcome)||!competencies.includes(row.coreCompetency)||!values.includes(row.valuePromoted))throw new ValidationError('PCI outcomes, competencies and values must be selected in this lesson plan.');
  }
}
