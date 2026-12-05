import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {AddTimetableSlotModal} from '../src/components/modals/AddTimetableSlotModal.tsx';
import {timetablePeriodOptions,timetableSlotDefaults,validateSlotTiming,teacherSlotConflict} from '../src/utils/timetableSlotEditor.ts';

const periods=[{periodNumber:4,startTime:'12:00',endTime:'12:40'},{periodNumber:12,startTime:'15:00',endTime:'15:30'}];
const source={id:'lesson',dayOfWeek:'MONDAY',periodNumber:4,startTime:'12:00',endTime:'12:40',learningAreaId:'english',teacherId:'teacher',roomName:'Room A'};
test('period options use the actual schedule, including periods beyond nine, and retain saved legacy periods',()=>{
 assert.deepEqual(timetablePeriodOptions(periods).map(item=>item.periodNumber),[4,12]);
 assert.deepEqual(timetablePeriodOptions(periods,{periodNumber:10,startTime:'14:00:00',endTime:'14:40:00'}).map(item=>[item.periodNumber,item.startTime]),[[4,'12:00'],[10,'14:00'],[12,'15:00']]);
 assert.deepEqual(timetablePeriodOptions([]),[]);
});
test('opening a fresh lesson cannot inherit another lesson’s teacher, subject, room or break label',()=>{
 const edit=timetableSlotDefaults({...source,isBreak:true,label:'Lunch'},periods);
 assert.equal(edit.roomName,'Room A');
 const fresh=timetableSlotDefaults(undefined,periods);
 for(const key of ['teacherId','learningAreaId','roomName','breakLabel'] as const)assert.equal(fresh[key],'');
 assert.equal(fresh.isBreak,false);assert.equal(fresh.startTime,'12:00');
 assert.equal(timetableSlotDefaults({...source,startTime:'11:45',endTime:'12:25'},periods).startTime,'11:45');
});
test('timing validation rejects reversed times, invalid clocks, weekends and fractional periods',()=>{
 assert.equal(validateSlotTiming('MONDAY','4','12:00','12:40'),'');
 for(const args of [['MONDAY','4','12:40','12:00'],['MONDAY','4','12:00','12:00'],['MONDAY','4','25:00','26:00'],['SUNDAY','4','12:00','12:40'],['MONDAY','1.5','12:00','12:40']])assert.ok(validateSlotTiming(...args as [string,string,string,string]));
});
test('availability ignores the edited lesson, permits an occupied destination swap and detects other real overlaps',()=>{
 const target={teacherId:'teacher',slotId:'lesson',timetableId:'table',classRoomId:'class',streamId:'A',dayOfWeek:'MONDAY',periodNumber:'4',startTime:'12:00',endTime:'12:40'};
 assert.equal(teacherSlotConflict([{...source,timetableId:'table'}],target),undefined);
 const destination={...source,id:'destination',timetableId:'table'};
 assert.equal(teacherSlotConflict([destination],target),undefined);
 const overlapping={...source,id:'other',timetableId:'table',periodNumber:5,startTime:'12:20',endTime:'13:00'};
 assert.equal(teacherSlotConflict([overlapping],target)?.id,'other');
 assert.equal(teacherSlotConflict([{...overlapping,timetableId:'other-table',periodNumber:4}],target)?.id,'other');
 assert.equal(teacherSlotConflict([{...overlapping,startTime:'12:40',endTime:'13:20'}],target),undefined);
 assert.equal(teacherSlotConflict([{...overlapping,isBreak:true}],target),undefined);
});
test('the dialog shows matching period and input times and accessible controls without technical revocation text',()=>{
 const html=renderToStaticMarkup(<AddTimetableSlotModal isOpen onClose={()=>{}} onSlotAdded={()=>{}} classRoomId="class" classes={[{id:'class',name:'Grade 4',gradeLevel:'GRADE_4'}]} learningAreas={[{id:'english',name:'English',gradeLevel:'GRADE_4'}]} teachers={[{id:'teacher',name:'Fictional teacher'}]} initialSlot={source} periods={periods}/>);
 assert.match(html,/Period 4 · 12:00–12:40/);assert.match(html,/Period 12 · 15:00–15:30/);
 assert.match(html,/id="timetable-start"[^>]*value="12:00"/);assert.match(html,/id="timetable-end"[^>]*value="12:40"/);
 assert.match(html,/role="dialog"/);assert.match(html,/ui-dialog-footer/);
 assert.doesNotMatch(html,/automated teacher clash revocation|10:00 - 10:45|LAB-LANG/);
});
