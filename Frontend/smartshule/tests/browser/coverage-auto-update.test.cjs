// Tests local synthetic data only. Run from the repository root.
process.chdir(require('path').resolve(__dirname,'../../../..'));
const {spawn}=require('child_process'),fs=require('fs'),http=require('http');
const WebSocket=require(process.cwd()+'/Frontend/smartshule/node_modules/ws');
require(process.cwd()+'/Frontend/smartshule/node_modules/esbuild').buildSync({entryPoints:['Frontend/smartshule/tests/browser/coverage-auto-update.fixture.tsx'],bundle:true,format:'esm',platform:'browser',outfile:'/tmp/smartshule-coverage-update.fixture.js',define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'},logLevel:'warning'});
let stage=0;
function data(){
 const entry={id:'entry',weekNumber:1,lessonNumber:1,strandTitle:'Numbers',subStrandTitle:'Counting',subStrandId:'counting',specificLearningOutcomes:['Count objects']};
 const recorded=[1,2].includes(stage)?1:0,confirmed=stage===2?1:0;
 const record={id:'record',status:stage===1?'DRAFT':stage===2?'APPROVED':'RETURNED',reflectionData:{teachingStatus:'PARTIAL',outcomesCovered:['Count objects']},learningActivities:'Count with counters',lessonDate:'2026-11-09'};
 return {scheme:{id:'scheme',status:'APPROVED',academicYearId:'year',termId:'term',classRoomId:'class',learningAreaId:'math',planningState:{allocations:[{subStrandId:'counting',lessons:3}],approvedEntryIds:['entry']}},className:'Grade 1',learningAreaName:'Mathematics',termName:'Term 3',academicYearName:'2026',timetableSlots:[],weeks:[{weekNumber:1,lessons:[{entry,weekNumber:1,lessonNumber:1,date:'2026-11-09',recordsOfWork:stage>0&&stage<4?[record]:[],statuses:{planned:true,reported:stage===2,taught:false}}]}],monitoringRegister:[{weekNumber:1,startDate:'2026-11-09',endDate:'2026-11-13',plannedLessons:3,reportedLessons:stage===2?1:0,taughtLessons:0}],coverageSummary:{totalOutcomes:3,recordedOutcomes:recorded,reportedOutcomes:confirmed,confirmedOutcomes:confirmed,subStrands:[{subStrandId:'counting',title:'Counting',strandTitle:'Numbers',totalOutcomes:3,recordedOutcomes:recorded,confirmedOutcomes:confirmed,plannedLessons:3,postponedLessons:0,remainingOutcomes:['Compare groups','Write numbers']}]}};
}
const server=http.createServer((req,res)=>{
 if(req.url==='/styles.css'){res.setHeader('content-type','text/css');const dir=process.cwd()+'/Frontend/smartshule/dist/assets';return res.end(fs.readFileSync(dir+'/'+fs.readdirSync(dir).find(name=>/^index-.*[.]css$/.test(name))));}
 if(req.url==='/fixture.js'){res.setHeader('content-type','application/javascript');return res.end(fs.readFileSync('/tmp/smartshule-coverage-update.fixture.js'));}
 if(req.url.startsWith('/api/')){
  res.setHeader('content-type','application/json');
  if(req.method==='POST'){let body='';req.on('data',chunk=>body+=chunk);req.on('end',()=>{stage=JSON.parse(body).stage;res.end(JSON.stringify({success:true,data:{}}));});return;}
  return res.end(JSON.stringify({success:true,data:data()}));
 }
 res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><div id="root"></div><script type="module" src="/fixture.js"></script>');
});
(async()=>{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const chrome=spawn('/usr/bin/google-chrome',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+fs.mkdtempSync('/tmp/smartshule-auto-browser-')]);let ws;
 try{const address=await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>reject(Error('startup timeout')),15000);chrome.stderr.on('data',chunk=>{output+=chunk;const match=output.match(/DevTools listening on (ws:\/\/[^\s]+)/);if(match){clearTimeout(timer);resolve(match[1]);}});chrome.on('error',reject);});
 ws=new WebSocket(address);await new Promise(resolve=>ws.on('open',resolve));let seq=0;const pending=new Map(),errors=[];
 ws.on('message',raw=>{const msg=JSON.parse(raw);if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);}});
 const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params,sessionId}));});
 const {targetId}=await send('Target.createTarget',{url:'about:blank'}),{sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});await send('Runtime.enable',{},sessionId);await send('Page.enable',{},sessionId);await send('Network.enable',{},sessionId);await send('Network.setBlockedURLs',{urls:['*fonts.googleapis.com*','*fonts.gstatic.com*']},sessionId);
 const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true},sessionId)).result.value;
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`},sessionId);


 for(let i=0;i<60&&!await evaluate(`document.body.innerText.includes('Record taught / postponed')`);i++)await delay(100);
 const metric=label=>evaluate(`document.querySelector('[aria-label="${label}"]')?.getAttribute('aria-valuenow')`);
 if(await metric('Teacher-recorded syllabus coverage')!=='0')throw Error('Initial progress should be zero');
 await evaluate(`[...document.querySelectorAll('button')].find(button=>button.textContent==='Record taught / postponed').click()`);
 await evaluate(`(()=>{const input=[...document.querySelectorAll('textarea')].find(input=>input.closest('label').textContent.includes('What happened'));Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,'Keep my unsaved classroom notes');input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await evaluate('window.changeProgress(1)');await delay(650);
 if(!await evaluate(`Boolean(document.querySelector('[role="dialog"]'))&&[...document.querySelectorAll('textarea')].some(input=>input.value==='Keep my unsaved classroom notes')`))throw Error('Background refresh discarded the open teaching draft');
 await evaluate(`document.querySelector('[role="dialog"] button').click()`);
 for(let i=0;i<30&&await metric('Teacher-recorded syllabus coverage')!=='33';i++)await delay(100);
 if(await metric('Teacher-recorded syllabus coverage')!=='33'||await metric('Verified syllabus coverage')!=='0')throw Error('Partial draft did not update teacher progress separately');
 await evaluate('window.changeProgress(2)');
 for(let i=0;i<30&&await metric('Verified syllabus coverage')!=='33';i++)await delay(100);
 if(await metric('Verified syllabus coverage')!=='33')throw Error('Approval did not update verified coverage');
 for(const next of [3,4]){await evaluate(`window.changeProgress(${next})`);await delay(400);if(await metric('Verified syllabus coverage')!=='0')throw Error('Returned/deleted evidence remained counted');}
 if(!await evaluate(`document.body.innerText.includes('0 verified complete')`))throw Error('Partial teaching completed the lesson');
 if(errors.length)throw Error(JSON.stringify(errors));
 console.log(JSON.stringify({pass:true,automaticUpdates:true,partialDraft:33,approvedOutcomes:33,returnedAndDeleted:0,unfinishedLessonPreserved:true,openDraftPreserved:true}));
 }finally{ws?.close();chrome.kill('SIGTERM');server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});
