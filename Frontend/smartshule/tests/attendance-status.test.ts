import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerCounts,ATTENDANCE_STATUSES,attendanceMeaning} from '../src/utils/attendanceStatus.ts';
test('a fresh or partial roster never assumes present or absent for missing marks',()=>{
 const students=[{id:'a'},{id:'b'},{id:'c'}];
 assert.deepEqual(registerCounts(students,{}),{present:0,absent:0,late:0,excused:0,sick:0,marked:0,unmarked:3,rate:null});
 const partial=registerCounts(students,{a:'EXCUSED'});assert.equal(partial.excused,1);assert.equal(partial.unmarked,2);assert.equal(partial.present,0);assert.equal(partial.absent,0);
});
test('each persisted status has its own count and late counts as attending',()=>{
 const students=ATTENDANCE_STATUSES.map(id=>({id}));
 const counts=registerCounts(students,Object.fromEntries(ATTENDANCE_STATUSES.map(s=>[s,s])));
 assert.deepEqual(counts,{present:1,absent:1,late:1,excused:1,sick:1,marked:5,unmarked:0,rate:40});
 assert.match(attendanceMeaning.EXCUSED,/does not count as attending/);assert.match(attendanceMeaning.SICK,/does not count as attending/);
});
test('records outside the displayed roster cannot inflate the displayed totals',()=>{
 assert.equal(registerCounts([{id:'a'}],{a:'LATE',oldLearner:'PRESENT'}).marked,1);
 assert.equal(registerCounts([{id:'a'}],{a:'LATE'}).rate,100);
});
