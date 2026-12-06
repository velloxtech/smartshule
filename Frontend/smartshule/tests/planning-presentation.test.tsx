import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {PlanningDocumentCard,PlanningMoreActions} from '../src/components/curriculum/PlanningDocumentCard';
import {PlanningEditorNavigation} from '../src/components/curriculum/PlanningEditorNavigation';

test('plan cards retain full topics and context with a clear primary action and friendly status',()=>{
 const html=renderToStaticMarkup(<PlanningDocumentCard kind="scheme" title="Mathematical Activities" subtitle="Exploring quantities and sorting familiar objects" meta="PP1 Jacaranda · Term 3" status="SUBMITTED" actions={<button>Open scheme</button>}><p>14 lessons · 3 weeks</p></PlanningDocumentCard>);
 for(const value of ['Mathematical Activities','Exploring quantities and sorting familiar objects','PP1 Jacaranda','Pending review','Open scheme','14 lessons'])assert.ok(html.includes(value));
 assert.match(html,/<article/);assert.match(html,/<h2/);assert.match(html,/<footer/);
 assert.doesNotMatch(html,/truncate|SUBMITTED/);
});
test('secondary actions disclose inline and document statuses do not invent lesson approvals',()=>{
 const html=renderToStaticMarkup(<PlanningDocumentCard kind="lesson" title="Sorting and counting" meta="PP1 · 09:00" status="SAVED" actions={<PlanningMoreActions><button>Download PDF</button><button>Delete lesson plan</button></PlanningMoreActions>}/>);
 assert.match(html,/Saved/);assert.match(html,/<details[^>]*><summary/);assert.match(html,/More actions/);
 assert.doesNotMatch(html,/Awaiting approval|Submit for approval|role="menu"/);
});
test('section navigation scrolls inside the editor, respects reduced motion and does not alter application routes',t=>{
 const previousDocument=Object.getOwnPropertyDescriptor(globalThis,'document'),previousWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
 t.after(()=>{for(const [key,value] of [['document',previousDocument],['window',previousWindow]] as const){if(value)Object.defineProperty(globalThis,key,value);else delete (globalThis as any)[key];}});
 let behaviour='',focused=false,reduced=false,lookedUp='';
 Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:(id:string)=>{lookedUp=id;return {scrollIntoView:(options:any)=>{behaviour=options.behavior;},focus:()=>{focused=true;}};}}});
 Object.defineProperty(globalThis,'window',{configurable:true,value:{matchMedia:()=>({matches:reduced})}});
 const nav=PlanningEditorNavigation({items:[{id:'lesson-activities',label:'Activities'}]});
 const button=(nav.props as any).children[0];
 button.props.onClick();assert.equal(behaviour,'smooth');assert.equal(lookedUp,'lesson-activities');assert.equal(focused,true);
 reduced=true;button.props.onClick();assert.equal(behaviour,'auto');
 const html=renderToStaticMarkup(nav);assert.match(html,/aria-label="Editor sections"/);assert.match(html,/type="button"/);assert.doesNotMatch(html,/href=/);
});
