import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {activityApplies,teachingCalendarDay,calendarMonthDates,shiftCalendarMonth,lessonCalendarDates} from '../src/utils/teachingCalendar.ts';
import {TeachingMonthCalendar} from '../src/components/curriculum/TeachingMonthCalendar.tsx';
import {workspaceLessonState} from '../src/utils/workspaceLessons.ts';
import type {CalendarActivity} from '../src/utils/schoolCalendar.ts';
const scope={classRoomId:'pp1',streamId:'jacaranda'};
const slots=[{id:'one',classRoomId:'pp1',streamId:'jacaranda',dayOfWeek:'MONDAY',periodNumber:1,startTime:'09:00',endTime:'09:40',learningAreaName:'Mathematical Activities'},{id:'two',classRoomId:'pp1',streamId:'jacaranda',dayOfWeek:'MONDAY',periodNumber:2,startTime:'10:00',endTime:'10:40'}];
const day=(activities:CalendarActivity[]=[],date='2026-11-02')=>teachingCalendarDay(date,scope,'2026-11-01','2026-11-30',slots,activities);
const activity=(patch:Partial<CalendarActivity>={}):CalendarActivity=>({date:'2026-11-02',reason:'Sports day',kind:'ACTIVITY',...patch});
test('teaching days come from the actual class/stream timetable and stay within term weekdays',()=>{
 assert.equal(day().teaching.length,2);assert.equal(day([],'2026-11-03').teaching.length,0);assert.equal(day([],'2026-10-26').teaching.length,0);
 assert.equal(teachingCalendarDay('2026-11-07',scope,'2026-11-01','2026-11-30',[{...slots[0],dayOfWeek:'SATURDAY'}],[]).teaching.length,0);
 assert.equal(teachingCalendarDay('2026-11-02',scope,'2026-11-01','2026-11-30',[{...slots[0],classRoomId:'other'},{...slots[1],streamId:'acacia'}],[]).teaching.length,0);
});
test('whole-school full-day activities are orange and remove normal teaching for that date',()=>{
 const result=day([activity()]);assert.equal(result.schoolEvents.length,1);assert.equal(result.classEvents.length,0);assert.equal(result.teaching.length,0);assert.equal(result.scheduled.length,2);
});
test('class and stream activities are yellow only for the affected cohort',()=>{
 assert.equal(day([activity({classRoomIds:['pp1']})]).classEvents.length,1);
 assert.equal(day([activity({classRoomIds:['grade4']})]).events.length,0);
 assert.equal(day([activity({streamIds:['acacia']})]).events.length,0);
 assert.equal(day([activity({streamIds:['jacaranda']})]).classEvents.length,1);
 assert.equal(activityApplies(activity({classRoomIds:['grade4'],streamIds:['jacaranda']}),scope),false);
});
test('partial-day activities cancel only their affected times or periods, retaining other teaching',()=>{
 assert.deepEqual(day([activity({classRoomIds:['pp1'],periodNumbers:[1]})]).teaching.map(slot=>slot.id),['two']);
 assert.deepEqual(day([activity({startTime:'09:10',endTime:'09:30'})]).teaching.map(slot=>slot.id),['two']);
 assert.equal(day([activity({startTime:'09:40',endTime:'10:00'})]).teaching.length,2);
});
test('overlapping class and school activities and multi-day closures remain individually visible',()=>{
 const result=day([activity({date:'2026-11-01',endDate:'2026-11-04',kind:'CLOSURE'}),activity({classRoomIds:['pp1']})]);
 assert.equal(result.schoolEvents.length,1);assert.equal(result.classEvents.length,1);assert.equal(result.events.length,2);assert.equal(result.teaching.length,0);
});
test('inactive timetables, disabled days and break slots cannot become green teaching days',()=>{
 const result=teachingCalendarDay('2026-11-02',scope,'2026-11-01','2026-11-30',[{...slots[0],dayEnabled:false},{...slots[1],timetableActive:false},{...slots[0],isBreak:true},{...slots[1],isLunch:true}],[]);
 assert.equal(result.teaching.length,0);
});
test('month navigation preserves Monday-based complete weeks across years and leap dates',()=>{
 const dates=calendarMonthDates('2028-02');assert.ok(dates.includes('2028-02-29'));assert.equal(dates.length%7,0);assert.equal(new Date(dates[0]+'T00:00:00Z').getUTCDay(),1);
 assert.equal(shiftCalendarMonth('2026-12',1),'2027-01');assert.equal(shiftCalendarMonth('2027-01',-1),'2026-12');
});
test('rescheduled and partially covered lessons retain original and actual teaching dates without automatic completion',()=>{
 const result=workspaceLessonState({date:'2026-11-02',recordsOfWork:[{id:'record',lessonDate:'2026-11-03',status:'SUBMITTED',reflectionData:{teachingStatus:'PARTIAL',nextTeachingDate:'2026-11-06'}}]});
 assert.deepEqual(lessonCalendarDates(result),['2026-11-06','2026-11-02','2026-11-03']);assert.equal(result.status,'PARTIAL');assert.equal(workspaceLessonState({date:'2020-01-01'}).status,'NOT_STARTED');
});
test('the calendar labels colour meanings, both activity scopes and selected/today dates accessibly',()=>{
 const html=renderToStaticMarkup(<TeachingMonthCalendar month="2026-11" onMonth={()=>{}} selected="2026-11-02" onSelect={()=>{}} today="2026-11-02" start="2026-11-01" end="2026-11-30" scope={scope} slots={slots} activities={[activity({periodNumbers:[1]}),activity({classRoomIds:['pp1'],periodNumbers:[1]})]}/>);
 for(const label of ['Teaching day (T)','Class activity (C)','School-wide activity (S)','School-wide activity','Class activity','Teaching day'])assert.ok(html.includes(label));
 assert.match(html,/aria-current="date"/);assert.match(html,/aria-pressed="true"/);assert.match(html,/ring-primary/);assert.match(html,/bg-orange-100/);assert.match(html,/bg-yellow-300/);assert.match(html,/bg-green-700/);
});
