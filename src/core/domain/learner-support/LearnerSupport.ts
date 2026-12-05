import { createHash } from 'node:crypto';
export const canReadLearnerSupportDocument = (role:string) => ['TEACHER','SUPER_ADMIN','ADMIN','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER','CURRICULUM_TEACHER'].includes(role);
export type SupportStatus = 'ACTIVE' | 'MONITORING' | 'RESOLVED' | 'DISMISSED';
export interface SupportScope {
  schoolId: string; studentId: string; classRoomId: string; streamId?: string;
  learningAreaId: string; academicYearId: string; termId: string;
  topicType?: 'STRAND' | 'SUB_STRAND'; topicId?: string;
}
export interface SupportEvidence {
  id: string; studentId: string; learningAreaId: string; topicType?: 'STRAND' | 'SUB_STRAND'; topicId?: string;
  date: string; at: string; level: 'EE' | 'ME' | 'AE' | 'BE'; source: string; note: string;
}
export interface SupportFlag {
  id: string; scope: SupportScope; studentName: string; className: string; learningAreaName: string; topicName: string;
  reason: string; evidence: SupportEvidence[]; latestEvidenceAt: string; existingCaseId?: string; canEdit?: boolean;
}
export interface SupportEntry {
  id: string; date: string; observedLearningNeed: string; baselineEvidence: string;
  interventionProvided: string; progressEvidence: string; nextAction: string;
  teacherId: string; teacherName: string; recordedAt: string; status: SupportStatus;
}
export interface HomeActivity {
  id: string; goal: string; activity: string; resources: string; minutes: number;
  checkUnderstanding: string; sharedBy: string; teacherName: string; sharedAt: string;
}
export interface SupportCase {
  id: string; scope: SupportScope; studentName: string; admissionNumber: string;
  className: string; learningAreaName: string; topicName: string;
  origin: 'ASSESSMENT' | 'TEACHER'; initialEvidence: SupportEvidence[];
  status: SupportStatus; reviewDate?: string; revision: number; createdAt: string; updatedAt: string;
  entries: SupportEntry[]; homeActivities: HomeActivity[];
  parentFeedback: Array<{ id: string; activityId: string; parentId: string; parentName: string; attempted: boolean; note: string; at: string }>;
  adminReviews: Array<{ id: string; actorId: string; actorName: string; note: string; at: string }>;
}
export const supportCaseId = (scope: SupportScope) => 'support-'+createHash('sha256').update(JSON.stringify([
  scope.schoolId, scope.studentId, scope.learningAreaId, scope.topicType || '', scope.topicId || '', scope.academicYearId, scope.termId,
])).digest('hex').slice(0,40);

/** Recent evidence prompts review; it never diagnoses or changes an intervention's status. */
export function detectSupportSignals(evidence: SupportEvidence[], today: string) {
  const cutoff = new Date(today+'T00:00:00Z'); cutoff.setUTCDate(cutoff.getUTCDate()-42);
  const from = cutoff.toISOString().slice(0,10);
  const groups = new Map<string,SupportEvidence[]>();
  for (const item of evidence) {
    const parsed=new Date(item.date+'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==item.date)continue;
    if (!['EE','ME','AE','BE'].includes(item.level) || item.date < from || item.date > today) continue;
    const key=JSON.stringify([item.studentId,item.learningAreaId,item.topicType||'',item.topicId||'']);
    const rows=groups.get(key)||[]; rows.push(item); groups.set(key,rows);
  }
  return [...groups.values()].flatMap(items=>{
    const ordered=[...new Map(items.map(item=>[item.id,item])).values()].sort((a,b)=>b.date.localeCompare(a.date)||b.at.localeCompare(a.at)||b.id.localeCompare(a.id));
    const recent=ordered.slice(0,3), latest=recent[0];
    if (!latest || latest.level==='ME' || latest.level==='EE') return [];
    const consecutive:SupportEvidence[]=[];
    for (const row of recent) { if(row.level==='ME'||row.level==='EE')break; consecutive.push(row); }
    const repeated=latest.level==='AE' && new Set(consecutive.filter(row=>row.level==='AE').map(row=>row.date)).size>=2;
    const continuingBelow=consecutive.some(row=>row.level==='BE');
    if(!continuingBelow&&!repeated)return [];
    return [{latest, evidence:latest.level==='BE'?[latest]:consecutive, reason:latest.level==='BE'?'Recent assessment below expectations — teacher review suggested':continuingBelow?'Recent below-expectations result with continuing approaching-expectations performance — teacher review suggested':'Approaching expectations on separate assessment dates — follow-up suggested'}];
  });
}
