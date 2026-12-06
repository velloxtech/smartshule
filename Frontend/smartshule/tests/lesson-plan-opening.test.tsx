import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {renderToStaticMarkup} from 'react-dom/server';
import {AuthProvider} from '../src/context/AuthContext';
import {CreateLessonPlanModal} from '../src/components/modals/CreateLessonPlanModal';
import type {LessonPlanSourceEntry} from '../src/types';

const noop=()=>{};
const source:LessonPlanSourceEntry={academicYearId:'year',termId:'term',schemeOfWorkEntryId:'approved-entry',classRoomId:'class',learningAreaId:'area',lessonDate:'2026-12-07',lessonTime:'09:00-09:30',weekNumber:1,lessonNumber:1,strandTitle:'Numbers',subStrandTitle:'Counting',specificLearningOutcomes:['Count five objects']};
const render=(open:boolean,entry?:LessonPlanSourceEntry)=>renderToStaticMarkup(<AuthProvider><CreateLessonPlanModal isOpen={open} sourceEntry={entry} onClose={noop} onPlanCreated={noop}/></AuthProvider>);

test('lesson editor calls all top-level hooks before any closed-state return',()=>{
 const file=new URL('../src/components/modals/CreateLessonPlanModal.tsx',import.meta.url);
 const parsed=ts.createSourceFile(file.pathname,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 let body:ts.Block|undefined;
 function find(node:ts.Node){if(ts.isVariableDeclaration(node)&&node.name.getText(parsed)==='CreateLessonPlanModal'&&node.initializer&&ts.isArrowFunction(node.initializer)&&ts.isBlock(node.initializer.body))body=node.initializer.body;ts.forEachChild(node,find);}
 find(parsed);assert.ok(body);
 let canHaveReturned=false;let hooks=0;
 for(const statement of body.statements){
  // Nested handler/effect returns do not exit the component itself.
  function visit(node:ts.Node){
   if(node!==statement&&ts.isFunctionLike(node))return;
   if(ts.isCallExpression(node)&&/^(?:React\.)?use[A-Z]/.test(node.expression.getText(parsed))){hooks++;assert.equal(canHaveReturned,false,`${node.expression.getText(parsed)} is skipped by an earlier component return`);}
   if(ts.isReturnStatement(node))canHaveReturned=true;
   ts.forEachChild(node,visit);
  }
  visit(statement);
 }
 assert.ok(hooks>0);
});
test('new lesson opens the approved scheme picker and stays empty when closed',()=>{
 assert.equal(render(false),'');
 const html=render(true);
 assert.match(html,/role="dialog"/);assert.match(html,/Approved scheme picker/);
 assert.match(html,/Choose an approved scheme/);
});
test('a selected approved lesson opens its editor instead of the picker',()=>{
 const html=render(true,source);
 assert.match(html,/Lesson date/);assert.match(html,/Lesson duration/);
 assert.doesNotMatch(html,/aria-label="Approved scheme picker"/);
});
