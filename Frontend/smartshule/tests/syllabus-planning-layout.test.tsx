import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {AuthProvider} from '../src/context/AuthContext.tsx';
import {WebSyllabusCoveragePlanView} from '../src/components/views/WebSyllabusCoveragePlanView.tsx';
import {TermCoveragePlanner} from '../src/components/curriculum/TermCoveragePlanner.tsx';
import {syllabusAllocationSummary} from '../src/utils/syllabusPlanning.ts';
import {CoverageAllocationCard} from '../src/components/curriculum/CoverageAllocationCard.tsx';

test('the syllabus overview presents planning context without a general teaching action card',()=>{
 const html=renderToStaticMarkup(<AuthProvider><WebSyllabusCoveragePlanView /></AuthProvider>);
 assert.match(html,/Syllabus Coverage Plan/);
 assert.match(html,/Term and class/);
 assert.doesNotMatch(html,/Your next step|Record Work|Responsible:|confirmed after approval|Earlier pending records/);
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
 // This also guards the populated page: the asynchronous roadmap must not be
 // mounted on the overview when a learning area becomes available.
 const source=fs.readFileSync(new URL('../src/components/views/WebSyllabusCoveragePlanView.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(source,/<PlanningRoadmap\b/);
});
test('the plan editor keeps teaching and recording controls on their own pages',()=>{
 const html=renderToStaticMarkup(<AuthProvider><TermCoveragePlanner
  scope={{academicYearId:'year',termId:'term',classRoomId:'class',learningAreaId:'math'}}
  area={{name:'Mathematical Activities'}} className="PP1" streamName="Jacaranda"
  termName="Term 3" yearName="2026" presentation="web" onRefresh={async()=>{}}
 /></AuthProvider>);
 assert.match(html,/Mathematical Activities/);
 assert.match(html,/Strands &amp; lesson allocations/);
 assert.match(html,/Not saved yet/);
 assert.doesNotMatch(html,/Teaching progress &amp; reflection|Record taught|Record Work|Open Records of Work/);
 // Saved plans must not mount a hidden recorder that appears after API loading.
 const source=fs.readFileSync(new URL('../src/components/curriculum/TermCoveragePlanner.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(source,/SyllabusTeachingProgress|RecordTeachingSessionModal/);
});
test('allocation feedback distinguishes missing timetables, saved plans and flexible estimates',()=>{
 assert.equal(syllabusAllocationSummary(0,0,false,false),'0 lessons allocated · Timetable not set');
 assert.equal(syllabusAllocationSummary(3,10,false,false),'3 of 10 lessons allocated');
 assert.equal(syllabusAllocationSummary(12,10,false,false),'12 lessons planned · 10 timetable slots');
 assert.equal(syllabusAllocationSummary(10,10,false,false),'All 10 lessons allocated');
 assert.equal(syllabusAllocationSummary(10,10,true,false),'10 lessons allocated · Plan saved');
 for(const text of [syllabusAllocationSummary(0,0,false,false),syllabusAllocationSummary(10,10,false,false)]) assert.doesNotMatch(text,/completed|taught|approved/i);
});

test('a populated allocation card exposes its learning focus and planned lessons without implying completion',()=>{
 const html=renderToStaticMarkup(<CoverageAllocationCard sub={{id:'counting',title:'Sorting and counting'}} outcomes={['Sort objects by colour','Count five objects']} lessons={14} included allocated sequenceNumber={1} disabled={false} onLessonsChange={()=>{}} onAdd={()=>{}} onOutcomesChange={()=>{}}/>);
 assert.match(html,/Sorting and counting/);assert.match(html,/Learning focus/);
 assert.match(html,/Sort objects by colour/);assert.match(html,/Count five objects/);
 assert.match(html,/Lessons for Sorting and counting/);assert.match(html,/value="14"/);
 assert.match(html,/#1 in plan/);assert.match(html,/Coverage outcomes/);
 assert.doesNotMatch(html,/Add to sequence|completed|verified|Record Work/i);
});

test('shared allocations show shared status without a misleading sequence number and keep lesson counts read only',()=>{
 const html=renderToStaticMarkup(<CoverageAllocationCard sub={{id:'sorting',title:'Sorting'}} outcomes={['Group similar objects']} lessons={4} included allocated={false} disabled={false} sharedWith="Counting" onLessonsChange={()=>{}} onAdd={()=>{}} onOutcomesChange={()=>{}}/>);
 assert.match(html,/Shared allocation/);assert.match(html,/Shared with Counting/);
 assert.match(html,/These lessons count once/);assert.match(html,/<input[^>]*disabled/);
 assert.doesNotMatch(html,/#0 in plan/);
});
