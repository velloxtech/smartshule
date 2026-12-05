import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {timetableAgendaDays,timetableDayEntries} from '../src/utils/timetableAgenda';
import {TimetableDayAgenda} from '../src/components/common/TimetableDayAgenda';
import type {DayDefinition,PeriodDefinition,TimetableSlot} from '../src/types';
const days:DayDefinition[]=[{dayOfWeek:'MONDAY',label:'Monday',isEnabled:true},{dayOfWeek:'TUESDAY',label:'Tuesday',isEnabled:false}];
const periods:PeriodDefinition[]=[{periodNumber:1,name:'Period 1',startTime:'09:00',endTime:'09:40',isBreak:false,isLunch:false},{periodNumber:2,name:'Break',startTime:'09:40',endTime:'10:00',isBreak:true,isLunch:false}];
const lesson:TimetableSlot={id:'lesson',timetableId:'table',dayOfWeek:'MONDAY',periodNumber:1,startTime:'09:10',endTime:'09:50',learningAreaName:'Mathematical Activities',teacherName:'Fixture Teacher',roomName:'PP1 Jacaranda'};
const noop=()=>{};
test('day agenda retains all lessons at the same period and periods absent from the grid definition',()=>{
 const slots=[lesson,{...lesson,id:'second',startTime:'08:00'},{...lesson,id:'extra',periodNumber:9,startTime:'14:00'}];
 const entries=timetableDayEntries(periods,slots,'MONDAY',false);
 assert.deepEqual(entries.map(entry=>entry.slot?.id),['second','lesson','extra']);
 assert.equal(entries[2].period.periodNumber,9);
});
test('class view includes free periods and breaks; personal view contains only assigned sessions',()=>{
 assert.equal(timetableDayEntries(periods,[],'MONDAY',true).length,2);
 assert.equal(timetableDayEntries(periods,[],'MONDAY',false).length,0);
 assert.equal(timetableDayEntries(periods,[lesson],'TUESDAY',false).length,0);
});
test('disabled days stay excluded while additional scheduled days remain reachable',()=>{
 assert.deepEqual(timetableAgendaDays(days,[{...lesson,dayOfWeek:'SATURDAY'}]).map(day=>day.dayOfWeek),['MONDAY','SATURDAY']);
});
test('mobile agenda renders full subjects, actual session times, contact context and permitted editing',()=>{
 const html=renderToStaticMarkup(<TimetableDayAgenda days={days} periods={periods} slots={[lesson]} includeEmpty={false} canEditGrid={false} canEditPersonalLessons onEdit={noop}/>);
 for(const value of ['Mathematical Activities','09:10','09:50','PP1 Jacaranda','Fixture Teacher','Edit lesson on Monday, period 1'])assert.ok(html.includes(value));
 assert.doesNotMatch(html,/<table/);
 const readOnly=renderToStaticMarkup(<TimetableDayAgenda days={days} periods={periods} slots={[lesson]} includeEmpty canEditGrid={false} canEditPersonalLessons={false} onEdit={noop}/>);
 assert.doesNotMatch(readOnly,/<button/);
 const unlinked=renderToStaticMarkup(<TimetableDayAgenda days={days} periods={periods} slots={[{...lesson,timetableId:undefined}]} includeEmpty={false} canEditGrid={false} canEditPersonalLessons onEdit={noop}/>);
 assert.doesNotMatch(unlinked,/<button/);
});
test('busy agenda does not offer editing stale lessons',()=>{
 const html=renderToStaticMarkup(<TimetableDayAgenda days={days} periods={periods} slots={[lesson]} includeEmpty canEditGrid canEditPersonalLessons busy onEdit={noop}/>);
 assert.match(html,/Loading timetable/);assert.doesNotMatch(html,/<button/);
});
