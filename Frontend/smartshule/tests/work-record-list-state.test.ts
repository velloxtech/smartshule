import assert from 'node:assert/strict';
import {test} from 'node:test';
import {workRecordListState,type WorkRecordTab} from '../src/utils/workRecordListState';
import type {RecordOfWork} from '../src/types';

const all={filters:{classId:'',areaId:''},search:'',week:'ALL',status:'ALL' as WorkRecordTab};
const record=(id:string,status:string,classId='pp1',areaId='math',week=1)=>({id,status,classRoomId:classId,learningAreaId:areaId,className:classId,subjectName:areaId,weekNumber:week,lessonTopic:'Counting objects'} as RecordOfWork);
const records=Array.from({length:36},(_,i)=>record(String(i),i<13?'APPROVED':'SUBMITTED',i<20?'pp1':'g4',i%2?'math':'english',i<10?1:2));

test('36 records with 13 approved and 23 pending produce exactly matching badges and status rows',()=>{
 const state=workRecordListState(records,{...all,status:'APPROVED'});
 assert.equal(state.summary.totalLessons,36);assert.equal(state.summary.approvedCount,13);assert.equal(state.summary.submittedCount,23);
 assert.equal(state.visible.length,13);assert.equal(state.summary.officialCoveragePercentage,36);
 assert.equal(workRecordListState(records,{...all,status:'SUBMITTED'}).visible.length,23);
 assert.equal(workRecordListState(records,{...all,status:'DRAFT'}).visible.length,0);
 assert.equal(state.summary.draftsCount+state.summary.submittedCount+state.summary.approvedCount+state.summary.returnedCount,36);
});
test('class, subject, search and week apply before totals and status selection',()=>{
 const options={...all,filters:{classId:'pp1',areaId:'math'},week:'1',search:'counting',status:'APPROVED' as WorkRecordTab};
 const state=workRecordListState(records,options);
 assert.equal(state.matching.length,5);assert.equal(state.summary.totalLessons,5);assert.equal(state.summary.approvedCount,5);assert.equal(state.visible.length,5);
 const pending=workRecordListState(records,{...options,status:'SUBMITTED'});
 assert.equal(pending.visible.length,0);assert.deepEqual(pending.summary,state.summary);
 assert.equal(workRecordListState(records,all).visible.length,36);
});
test('unknown stored statuses remain visible and counted without changing saved records',()=>{
 const input=[record('draft','DRAFT'),record('returned','RETURNED'),record('legacy','LEGACY')];
 const original=JSON.stringify(input);
 const state=workRecordListState(input,{...all,status:'OTHER'});
 assert.deepEqual(state.visible.map(row=>row.id),['legacy']);
 assert.equal(state.summary.otherCount,1);assert.equal(state.summary.draftsCount,1);assert.equal(state.summary.returnedCount,1);
 assert.equal(JSON.stringify(input),original);
});
test('empty or nonmatching authorized records produce zero counts and zero rows',()=>{
 for(const input of [[],records]){
  const state=workRecordListState(input,{...all,filters:{classId:'unassigned',areaId:''}});
  assert.equal(state.summary.totalLessons,0);assert.equal(state.summary.approvedCount,0);assert.equal(state.visible.length,0);
 }
});
