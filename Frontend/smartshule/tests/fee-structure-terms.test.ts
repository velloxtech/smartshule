import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {AcademicTerm,FeeStructure} from '../src/types';
import {resolveTermNumber,getStructureTermClassification,getItemTermAmount,getStructureTermTotal,buildFeeTiers,filterFeeStructures,filterFeeTiers,selectFeeTerm} from '../src/utils/feeStructureTerms';
const terms:AcademicTerm[]=[1,2,3].map(n=>({id:`calendar-${['aa','bb','cc'][n-1]}`,academicYearId:'year-2026',termNumber:n,name:`Session ${n}`,isCurrent:n===2,startDate:'',endDate:''}));
const fee=(changes:Partial<FeeStructure>={}):FeeStructure=>({id:'fee',schoolId:'school',academicYearId:'year-2026',termId:terms[1].id,gradeLevel:'GRADE_1',title:'School fees',items:[{id:'item',name:'Tuition',amount:900,isOptional:false,category:'TUITION'}],totalAmount:900,mandatoryAmount:900,dueDate:'2026-01-01',...changes});
test('saved term numbers resolve opaque IDs and take precedence over titles',()=>{
 assert.equal(getStructureTermClassification(fee({title:'Term 1 fees'}),terms),2);
 for(const termId of ['ALL','ANNUAL'])assert.equal(getStructureTermClassification(fee({termId,title:'Term 1 fees'}),terms),'ALL');
});
test('legacy tokens work but years and arbitrary IDs do not become annual',()=>{
 for(const [id,n] of [['TERM_1',1],['term-2026-t2',2],['Term 3',3]] as const)assert.equal(resolveTermNumber(id),n);
 for(const id of ['2026','550e8400-e29b-41d4-a716-446655440001','record-2','term-2026'])assert.equal(resolveTermNumber(id),'UNKNOWN');
 assert.equal(getStructureTermClassification(fee({termId:'unknown'}),terms),'UNKNOWN');
 assert.equal(getStructureTermClassification(fee({termId:'old-id',title:'Term 3 Fee Schedule'}),terms),3);
});
test('cards filter exact terms plus annual schedules and omit unresolved terms',()=>{
 const rows=[fee({id:'t1',termId:terms[0].id}),fee({id:'t2'}),fee({id:'annual',termId:'ALL'}),fee({id:'unknown',termId:'missing'})];
 assert.deepEqual(filterFeeStructures(rows,'TERM_2','',terms).map(s=>s.id),['t2','annual']);
 assert.equal(filterFeeStructures(rows,'ALL','',terms).length,4);
 assert.equal(filterFeeStructures(rows,'TERM_1','Grade 1',terms).length,2);
});
test('term-specific amounts ignore misleading breakdowns for other terms',()=>{
 const specific=fee({term1Total:300,term2Total:300,term3Total:300,termBreakdown:{term1:300,term2:300,term3:300}});
 assert.equal(getStructureTermTotal(specific,1,terms),0);assert.equal(getStructureTermTotal(specific,2,terms),900);
 assert.equal(getItemTermAmount({...specific.items[0],termBreakdown:{term2:300}},2,false),900);
});
test('annual zero allocations stay zero and rounding preserves the annual total',()=>{
 const annual=fee({termId:'ALL',term1Total:900,term2Total:0,term3Total:0});
 assert.equal(getStructureTermTotal(annual,2,terms),0);
 const legacy=fee({termId:'ALL',totalAmount:100,items:[]});
 assert.deepEqual([1,2,3].map(n=>getStructureTermTotal(legacy,n as 1|2|3,terms)),[33,33,34]);
 assert.equal(getItemTermAmount({...fee().items[0],termBreakdown:{term1:900,term2:0,term3:0}},2,true),0);
});
test('matrix overrides annual rates per term regardless of order and separates years',()=>{
 const annual=fee({id:'annual',termId:'ALL',term1Total:300,term2Total:300,term3Total:300}),specific=fee({id:'specific',totalAmount:450}),older=fee({id:'older',academicYearId:'year-2025',termId:'TERM_2',totalAmount:123});
 for(const rows of [[annual,specific,older],[specific,annual,older]]){
  const tiers=buildFeeTiers(rows,terms),tier=tiers.find(t=>t.academicYearId==='year-2026')!;
  assert.equal(tiers.length,2);assert.equal(tier.totalT2,450);assert.equal(tier.annualTotal,1050);assert.equal(tier.term2?.id,'specific');
 }
});
test('matrix search only matches schedules in the selected term',()=>{
 const tiers=buildFeeTiers([fee({id:'t1',termId:terms[0].id,title:'Swimming'}),fee({id:'t2',title:'Music'})],terms);
 assert.equal(filterFeeTiers(tiers,'TERM_2','Swimming').length,0);assert.equal(filterFeeTiers(tiers,'TERM_2','Music').length,1);
});
test('edit uses exact saved IDs and create resolves filters using calendar termNumber',()=>{
 assert.equal(selectFeeTerm(terms,terms[1].id),terms[1].id);assert.equal(selectFeeTerm(terms,'TERM_3'),terms[2].id);
 assert.equal(selectFeeTerm(terms,'ALL'),'ALL');assert.equal(selectFeeTerm(terms,'unknown-id'),'unknown-id');
});
