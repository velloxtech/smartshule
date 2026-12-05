import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dashboardHeadlineMetrics} from '../src/utils/dashboardMetrics.ts';

test('dashboard uses the nested analytics API contract instead of showing false zeros',()=>{
 const response={counts:{totalStudents:301,totalTeachers:35},finance:{totalCollected:120000}} as any;
 assert.deepEqual(dashboardHeadlineMetrics(response),{learners:301,teachers:35,collected:120000});
});
test('zero, absent and legacy totals have distinct meanings',()=>{
 assert.deepEqual(dashboardHeadlineMetrics(null),{learners:null,teachers:null,collected:null});
 assert.deepEqual(dashboardHeadlineMetrics({counts:{totalStudents:0,totalTeachers:0},finance:{totalCollected:0},totalStudents:301} as any),{learners:0,teachers:0,collected:0});
 assert.deepEqual(dashboardHeadlineMetrics({totalStudents:20,totalTeachers:4,totalCollectedFees:500} as any),{learners:20,teachers:4,collected:500});
});
