// Local synthetic CBC records exercise the real assessment suite without writing to production.
const {spawn} = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), assert = require('assert/strict');
process.chdir(path.resolve(__dirname, '../../../..'));
const frontend = path.join(process.cwd(), 'Frontend/smartshule');
const WebSocket = require(frontend + '/node_modules/ws');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'smartshule-assessment-browser-'));
require(frontend + '/node_modules/esbuild').buildSync({entryPoints: [frontend + '/tests/browser/assessment-reporting.fixture.tsx'], bundle: true, format: 'esm', platform: 'browser', outfile: path.join(scratch, 'fixture.js'), define: {'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}'}, logLevel: 'warning'});
const css = fs.readdirSync(frontend + '/dist/assets').find(f => /^index-.*\.css$/.test(f));
let failure = '', slowFuture = false;
const entry = (id, level) => ({studentId:id,studentName:id==='own'?'Amina Otieno':'Brian Kamau',admissionNumber:id==='own'?'0123':'0124',indicatorRatings:{},overallLevel:level});
const base = {schoolId:'school',teacherId:'teacher',toolType:'SUMMATIVE',title:'Saved Mathematics',academicYearId:'2026',termId:'term-2026-3',classRoomId:'class',className:'Grade 4',learningAreaId:'math',learningAreaName:'Mathematics',assessmentDate:'2026-12-10',status:'RECORDED',parentVisible:false,indicators:[],createdAt:'2026-12-10',updatedAt:'2026-12-10'};
const records = [{...base,id:'record-1',sourceRecordId:'result-1',source:'CBC_SUMMATIVE',scorePercentage:0,entries:[entry('own','BE')]},{...base,id:'record-2',sourceRecordId:'result-2',source:'CBC_SUMMATIVE',scorePercentage:80,entries:[entry('peer','EE')]},{...base,id:'record-3',sourceRecordId:'result-3',source:'CBC_FORMATIVE',toolType:'FORMATIVE',scorePercentage:null,entries:[entry('own','ME')]}];
const summary = year => ({academicYearId:year,academicYearName:year,termId:year==='2026'?'term-2026-3':'term-2027-1',termName:year==='2026'?'Term 3':'Term 1',totalLearners:3,assessedLearners:year==='2026'?2:0,assessmentsConducted:year==='2026'?3:0,toolSessionsConducted:0,formativeRecords:year==='2026'?1:0,summativeRecords:year==='2026'?2:0,assessmentsPending:0,completionPercentage:year==='2026'?67:0,competencyProgressPercentage:year==='2026'?67:null,distribution:{EE:1,ME:1,AE:0,BE:1},classMonitoring:[{classRoomId:'class',className:'Grade 4',totalLearners:3,assessedLearners:year==='2026'?2:0,completionPercentage:year==='2026'?67:0}],teacherActivity:[],pendingApprovalSessions:[]});
const server = http.createServer(async (req,res) => {
 const url = new URL(req.url,'http://local');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>');}
 if(url.pathname==='/fixture.js'||url.pathname==='/style.css'){res.setHeader('Content-Type',url.pathname.endsWith('.js')?'application/javascript':'text/css');return res.end(fs.readFileSync(url.pathname.endsWith('.js')?path.join(scratch,'fixture.js'):frontend+'/dist/assets/'+css));}
 if(url.pathname.startsWith('/api/')){
  res.setHeader('Content-Type','application/json');
  if((failure==='years'&&url.pathname.endsWith('/academics/years'))||(failure==='summary'&&url.pathname.endsWith('/tools/summary'))){res.statusCode=503;return res.end(JSON.stringify({success:false,message:'Synthetic assessment loading outage'}));}
  const year=url.searchParams.get('academicYearId')||'2026'; let data=[];
  if(url.pathname.endsWith('/auth/profile'))data={id:'admin',userId:'admin',schoolId:'school',role:'ADMIN',firstName:'School',lastName:'Admin',fullName:'School Admin'};
  else if(url.pathname.endsWith('/academics/years'))data=[{id:'2026',name:'2026',isCurrent:true},{id:'2027',name:'2027',isCurrent:false}];
  else if(url.pathname.endsWith('/academics/context'))data={currentYear:{id:'2026'},currentTerm:{id:'term-2026-3'}};
  else if(url.pathname.includes('/academics/terms/by-year/')){const y=url.pathname.split('/').at(-1);data=[{id:y==='2026'?'term-2026-3':'term-2027-1',academicYearId:y,name:y==='2026'?'Term 3':'Term 1',isCurrent:y==='2026'}];}
  else if(url.pathname.endsWith('/tools/summary'))data=summary(year);
  else if(url.pathname.endsWith('/tools/reports'))data=year==='2026'?records:[];
  else if(url.pathname.endsWith('/academics/school'))data={id:'school',name:'Fixture School'};
  if(slowFuture&&year==='2027'&&/\/tools\/(reports|summary)/.test(url.pathname))await new Promise(resolve=>setTimeout(resolve,700));
  return res.end(JSON.stringify({success:true,data}));
 }
 res.statusCode=404;res.end('Not found');
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const chrome = spawn(process.env.CHROME_BINARY || '/usr/bin/google-chrome', ['--headless', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + path.join(scratch, 'chrome')]);
  let ws;
  try {
    const endpoint = await new Promise((resolve, reject) => {let output = ''; const timer = setTimeout(() => reject(Error('Chrome startup timeout')), 15000); chrome.stderr.on('data', chunk => {output += chunk; const match = output.match(/DevTools listening on (ws:\/\/\S+)/); if (match) {clearTimeout(timer); resolve(match[1]);}}); chrome.on('error', reject);});
    ws = new WebSocket(endpoint); await new Promise(resolve => ws.on('open', resolve));
    let seq = 0; const pending = new Map(), errors = [];
    ws.on('message', raw => {const msg = JSON.parse(raw); if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text); if (pending.has(msg.id)) {const {resolve, reject} = pending.get(msg.id); pending.delete(msg.id); msg.error ? reject(Error(msg.error.message)) : resolve(msg.result);}});
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {const id = ++seq; pending.set(id, {resolve, reject}); ws.send(JSON.stringify({id, method, params, sessionId}));});
    const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    for(const scenario of [{width:1440,failure:''},{width:375,failure:'summary'},{width:768,failure:'years'}]){
      failure=scenario.failure;slowFuture=false;errors.length=0;
      const {browserContextId}=await send('Target.createBrowserContext');const {targetId}=await send('Target.createTarget',{url:'about:blank',browserContextId});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
      await send('Page.enable',{},sessionId);await send('Runtime.enable',{},sessionId);await send('Emulation.setDeviceMetricsOverride',{width:scenario.width,height:1000,deviceScaleFactor:1,mobile:scenario.width<600},sessionId);
      await send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.setItem('smartshule_token','synthetic-token');"},sessionId);
      const evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;};
      const until=async(expression,title)=>{for(let i=0;i<150;i++){if(await evaluate(expression))return;await delay(100);}throw Error('Timed out: '+title+'\n'+await evaluate("document.body?.innerText||''"));};
      const click=async text=>{assert(await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getClientRects().length&&b.textContent.includes(${JSON.stringify(text)}));if(!b)return false;b.click();return true;})()`),'Missing button '+text);await delay(60);};
      const setYear=async year=>{await evaluate(`(()=>{const el=document.querySelector('[aria-label="Academic year"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(el,${JSON.stringify(year)});el.dispatchEvent(new Event('change',{bubbles:true}));})()`);};
      await send('Page.navigate',{url:`http://localhost:${server.address().port}/`},sessionId);
      if(failure){await until("!!document.querySelector('[role=alert]')",'loading error visible');assert(await evaluate("document.querySelector('[aria-label=\"Assessment summary metrics\"]').innerText.includes('—')"),'Failure must not render invented zero metrics');failure='';await click('Retry');}
      await until("document.querySelector('[aria-label=\"Assessment summary metrics\"]')?.innerText.includes('2 assessed this term')",'saved results counted without tool sessions');
      await click('Performance Analysis');await until("document.body.innerText.includes('40% · 2 scored results')",'mean uses recorded zero and 80 percent marks');
      assert(await evaluate("document.body.innerText.includes('3 unique learners recorded')||document.body.innerText.includes('2 unique learners recorded')"));
      assert(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'No page overflow');
      const shot=await send('Page.captureScreenshot',{format:'png'},sessionId);fs.writeFileSync(`/tmp/smartshule-assessment-analysis-${scenario.width}.png`,Buffer.from(shot.data,'base64'));
      await click('Assessment Records');await until("document.body.innerText.toLowerCase().includes('recorded assessment results (3)')",'CBC rows included in reports');
      assert(await evaluate("document.body.innerText.includes('Recorded CBC result')&&!document.body.innerText.includes('DRAFT')"),'CBC results are not invented draft tool sessions');
      await click('View result');await until("document.body.innerText.includes('Recorded mark: 0%')",'genuine zero preserved in learner report');
      slowFuture=true;await setYear('2027');await until("document.querySelector('[aria-label=\"Academic term\"]')?.value==='term-2027-1'",'future period selected');await delay(100);await setYear('2026');await delay(1000);
      await until("document.querySelector('[aria-label=\"Assessment summary metrics\"]')?.innerText.includes('2 assessed this term')",'stale future-period response ignored');
      slowFuture=false;await setYear('2027');await until("document.querySelector('[aria-label=\"Assessment summary metrics\"]')?.innerText.includes('Not assessed')",'empty period reported honestly');
      await click('Performance Analysis');await until("document.body.innerText.includes('No numeric marks were recorded')",'missing marks not fabricated as zero');
      assert.equal(errors.length,0,errors.join('\n'));console.log(JSON.stringify({scenario,passed:true,checks:['saved CBC results','real mark means','genuine zero','source labels','loading error recovery','period race','unassessed period']}));
      await send('Target.disposeBrowserContext',{browserContextId});
    }
  }finally{if(ws)ws.close();chrome.kill('SIGTERM');server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error.stack);process.exitCode=1;server.close();});
