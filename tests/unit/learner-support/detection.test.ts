import {detectSupportSignals,SupportEvidence} from '../../../src/core/domain/learner-support/LearnerSupport';
const row=(id:string,level:SupportEvidence['level'],date:string,overrides:Partial<SupportEvidence>={}):SupportEvidence=>({id,level,date,at:date+'T08:00:00Z',studentId:'learner',learningAreaId:'math',topicType:'SUB_STRAND',topicId:'fractions',source:'Observation',note:'Evidence',...overrides});
describe('Early learning-support signals',()=>{
 test('one recent BE result prompts review but absence of assessment does not',()=>{
  expect(detectSupportSignals([],'2026-12-05')).toEqual([]);
  expect(detectSupportSignals([row('one','BE','2026-12-04')],'2026-12-05')).toHaveLength(1);
  expect(detectSupportSignals([row('one','AE','2026-12-04')],'2026-12-05')).toHaveLength(0);
 });
 test('AE must repeat on separate dates, without duplicate rows counting twice',()=>{
  expect(detectSupportSignals([row('one','AE','2026-12-04'),row('two','AE','2026-12-03')],'2026-12-05')).toHaveLength(1);
  expect(detectSupportSignals([row('one','AE','2026-12-04'),row('two','AE','2026-12-04')],'2026-12-05')).toHaveLength(0);
  const same=row('one','AE','2026-12-04');expect(detectSupportSignals([same,same],'2026-12-05')).toHaveLength(0);
 });
 test('a current ME or EE result clears the suggestion and interrupts old AE streaks',()=>{
  for(const level of ['ME','EE'] as const)expect(detectSupportSignals([row('old','BE','2026-12-01'),row('new',level,'2026-12-04')],'2026-12-05')).toHaveLength(0);
  expect(detectSupportSignals([row('old','AE','2026-12-01'),row('middle','ME','2026-12-02'),row('new','AE','2026-12-04')],'2026-12-05')).toHaveLength(0);
 });
 test('improvement from BE to AE retains a review suggestion until expectations are met',()=>{
  const signals=detectSupportSignals([row('low','BE','2026-12-03'),row('improving','AE','2026-12-04')],'2026-12-05');
  expect(signals).toHaveLength(1);expect(signals[0].evidence).toHaveLength(2);
 });
 test('stale and future evidence cannot flag a learner',()=>{
  expect(detectSupportSignals([row('stale','BE','2026-10-01'),row('future','BE','2026-12-06')],'2026-12-05')).toHaveLength(0);
 });
 test('subjects, topics and learners remain separate; results are not class rankings',()=>{
  const data=[row('one','AE','2026-12-04'),row('two','AE','2026-12-03',{topicId:'counting'}),row('three','AE','2026-12-03',{studentId:'another'}),row('four','AE','2026-12-03',{learningAreaId:'english'})];
  expect(detectSupportSignals(data,'2026-12-05')).toHaveLength(0);
 });
 test('editing an old observation does not make it newer than a more recent assessment',()=>{
  expect(detectSupportSignals([row('old','BE','2026-12-01',{at:'2026-12-05T09:00:00Z'}),row('new','ME','2026-12-04')],'2026-12-05')).toHaveLength(0);
 });
});
