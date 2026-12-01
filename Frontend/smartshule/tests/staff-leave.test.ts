import assert from 'node:assert/strict';
import {test} from 'node:test';
import {filterStaffLeave} from '../src/utils/staffLeave';
import type {StaffLeave} from '../src/types';
const row=(id:string,changes:Partial<StaffLeave>={}):StaffLeave=>({id,schoolId:'school',teacherId:'staff',teacherName:'Alex Staff',leaveType:'ANNUAL',startDate:'2026-11-30',endDate:'2026-12-02',daysCount:3,reason:'Personal',status:'APPROVED',createdAt:'',updatedAt:'',...changes});
const date='2026-11-30';
test('current absence includes both date boundaries and excludes unapproved requests',()=>{
 const rows=[row('today'),row('ends-today',{startDate:'2026-11-28',endDate:date}),row('pending',{status:'PENDING'}),row('withdrawn',{status:'WITHDRAWN'}),row('past',{endDate:'2026-11-29'})];
 assert.deepEqual(filterStaffLeave(rows,'current',date).map(item=>item.id),['today','ends-today']);
});
test('upcoming means future approved leave',()=>{
 assert.deepEqual(filterStaffLeave([row('future',{startDate:'2026-12-01'}),row('pending',{status:'PENDING',startDate:'2026-12-01'}),row('today')],'upcoming',date).map(item=>item.id),['future']);
});
test('personal history uses server ownership and retains withdrawn applications',()=>{
 assert.deepEqual(filterStaffLeave([row('own',{isOwn:true,status:'WITHDRAWN'}),row('same-name'),row('other')],'mine',date).map(item=>item.id),['own']);
});
test('register and exports share status and staff or cover search filters',()=>{
 const rows=[row('approved'),row('pending',{status:'PENDING'}),row('cover',{teacherName:'Other Staff',substituteTeacherName:'Alex Cover',status:'PENDING'})];
 assert.deepEqual(filterStaffLeave(rows,'all',date,'PENDING',' aLeX ').map(item=>item.id),['pending','cover']);
});
