import {test} from 'node:test';
import assert from 'node:assert/strict';
import {academicPrintHtml} from '../src/utils/academicPrint.ts';
test('consultation print escapes all learner, school and feedback content and excludes unrelated/internal fields',()=>{
 const html=academicPrintHtml({academicAccess:{contact:{name:'School <script>bad()</script>'},rules:{DAILY:{internalRemarks:'Confidential billing note'}}},student:{name:'Learner <img onerror=bad()>',admissionNumber:'0001',gradeLevel:'GRADE_7'},overview:{totalAssessments:1,learningAreasAssessed:1},records:[{date:'2026-12-01',type:'formative',learningAreaName:'Science',performanceLevel:'ME',teacherRemarks:'Use <b>precise</b> labels',details:{assessmentActivity:'Microscope work',recommendations:'Practise regularly'},evidence:[{name:'Observed work.pdf',storageKey:'private-key'}]}]});
 assert(html.includes('School &lt;script&gt;bad()&lt;/script&gt;'));assert(!html.includes('<script>'));assert(!html.includes('<img'));assert(!html.includes('Confidential billing note'));assert(!html.includes('private-key'));assert(html.includes('Use &lt;b&gt;precise&lt;/b&gt; labels'));assert(html.includes('Observed work.pdf'));
});
test('empty published consultation does not fabricate performance or observations',()=>{
 const html=academicPrintHtml({student:{name:'Learner'},overview:{totalAssessments:0,learningAreasAssessed:0},records:[]});assert(html.includes('No published records match'));assert(!html.includes('Meeting Expectations'));assert(!html.includes('Shows admirable'));
});
