// Render the real built app against isolated synthetic HTTP responses only.
// AUDIT_PHASE=before captures evidence without failing on known layout defects.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process'),WebSocket=require('ws');
const {dataFor,students,faculty}=require('./responsive-fixtures.cjs');
const frontend=path.resolve(__dirname,'../..'),repo=path.resolve(frontend,'../..');
// Every run serves an immutable build snapshot, including when another check rebuilds Vite.
const dist=fs.mkdtempSync(path.join(os.tmpdir(),'smartshule-audit-build-'));
fs.cpSync(process.env.AUDIT_DIST||path.join(frontend,'dist'),dist,{recursive:true});
const buildFingerprint=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(dist,'index.html'))).update(fs.readdirSync(path.join(dist,'assets')).sort().join('\n')).digest('hex');
const phase=process.env.AUDIT_PHASE||'after',out=path.join(repo,'docs/audits/evidence',phase+(process.env.AUDIT_BROWSER?'-'+process.env.AUDIT_BROWSER:''));
const inventory=JSON.parse(fs.readFileSync(path.join(repo,'docs/audits/responsive-inventory.json')));
const widths=(process.env.AUDIT_WIDTHS||'320,360,375,390,412,480,600,768,1024,1280,1440,1920').split(',').map(Number);
const roles=(process.env.AUDIT_ROLES||inventory.roles.join(',')).split(',');
const focus=process.env.AUDIT_ROUTES?.split(',');
const runId=roles.join('_')+(focus?'--'+require('node:crypto').createHash('sha256').update(JSON.stringify({focus,widths})).digest('hex').slice(0,12):'');
let extraBundle;
if(process.env.AUDIT_EXTRA)extraBundle=require('esbuild').buildSync({entryPoints:[path.join(__dirname,'responsive-extra.fixture.tsx')],bundle:true,write:false,outfile:path.join(os.tmpdir(),'smartshule-extra.js'),loader:{'.png':'dataurl'},format:'esm',platform:'browser',define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'},logLevel:'warning'}).outputFiles.find(f=>f.path.endsWith('.js')).text;
let activeRole='SUPER_ADMIN',state={},requests=[];
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/responsive-extra'){
  const fonts=(fs.readFileSync(path.join(dist,'index.html'),'utf8').match(/<link[^>]+>/g)||[]).filter(tag=>tag.includes('fonts.googleapis.com')).join('');
  res.setHeader('Content-Type','text/html');return res.end(`<meta name="viewport" content="width=device-width, initial-scale=1">${fonts}${fs.readdirSync(path.join(dist,'assets')).filter(f=>f.endsWith('.css')).map(f=>`<link rel="stylesheet" href="/assets/${f}">`).join('')}<div id="root"></div><script type="module" src="/responsive-extra.js"></script>`);
 }
 if(url.pathname==='/responsive-extra.js'){res.setHeader('Content-Type','text/javascript');return res.end(extraBundle||'');}
 if(url.pathname==='/health'){res.setHeader('Content-Type','application/json');return res.end('{"status":"UP"}');}
 if(url.pathname.startsWith('/api/')){
  requests.push({path:url.pathname,query:Object.fromEntries(url.searchParams),method:req.method});
  let data=dataFor(url,activeRole,state);
  if(req.method==='POST'&&url.pathname.endsWith('/attendance')){
   let raw='';for await(const chunk of req)raw+=chunk;const payload=JSON.parse(raw);state.lastSubmission=payload;
   if(activeRole==='TEACHER'&&(payload.classRoomId!=='class'||payload.streamId!=='stream')){res.statusCode=403;data=null;}
   else{state.entries=payload.entries;data={id:'register',entries:state.entries};}
  }
  res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({success:res.statusCode<400,data,...(url.pathname.endsWith('/system-logs')?{pagination:{total:0,page:1,limit:20,totalPages:1}}:{})}));
 }
 const file=path.resolve(dist,url.pathname==='/'?'index.html':'.'+url.pathname);
 if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)){res.statusCode=404;return res.end('Fixture asset missing');}
 res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'image/png');res.end(fs.readFileSync(file));
});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const measurement=`(()=>{
 const main=document.querySelector('main')||document.getElementById('root');
 const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[inert]')&&(!e.closest('details:not([open])')||!!e.closest('summary'));
 const scrollCache=new WeakMap();
 const scrolling=e=>{if(scrollCache.has(e))return scrollCache.get(e);for(let p=e;p&&p!==document.body;p=p.parentElement)if(['auto','scroll'].includes(getComputedStyle(p).overflowX)){scrollCache.set(e,true);return true;}scrollCache.set(e,false);return false;};
 const targets=[...main.querySelectorAll('button,input,select,textarea,a[role="button"]')].filter(visible);
 const outside=targets.filter(e=>{const r=e.getBoundingClientRect();return (r.left<-.5||r.right>innerWidth+1)&&!scrolling(e);}).map(e=>({tag:e.tagName,text:(e.getAttribute('aria-label')||e.innerText||e.getAttribute('placeholder')||e.type).slice(0,90),width:Math.round(e.getBoundingClientRect().width)}));
 const clipped=targets.filter(e=>{if(scrolling(e))return false;const r=e.getBoundingClientRect();for(let p=e.parentElement;p&&p!==main;p=p.parentElement){const style=getComputedStyle(p);const box=p.getBoundingClientRect();if(['hidden','clip'].includes(style.overflowX)&&(r.left<box.left-1||r.right>box.right+1))return true;if(['hidden','clip'].includes(style.overflowY)&&(r.top<box.top-1||r.bottom>box.bottom+1))return true;}return false;}).map(e=>(e.getAttribute('aria-label')||e.innerText||e.type).slice(0,80));
 const boxes=targets.filter(e=>e.tagName!=='INPUT'||!['hidden','file'].includes(e.type)).map(e=>({e,r:e.getBoundingClientRect()})).filter(b=>b.r.bottom>0&&b.r.top<innerHeight&&b.r.left>=0&&b.r.right<=innerWidth&&getComputedStyle(b.e).opacity!=='0');
 const overlaps=[];for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];if(a.e.contains(b.e)||b.e.contains(a.e)||scrolling(a.e)||scrolling(b.e))continue;if(Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left)>4&&Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top)>4)overlaps.push([(a.e.getAttribute('aria-label')||a.e.innerText||a.e.type).slice(0,50),(b.e.getAttribute('aria-label')||b.e.innerText||b.e.type).slice(0,50)]);}
 const narrowWords=[];const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);let node;
 while(node=walker.nextNode()){
  const p=node.parentElement;if(!p||!visible(p)||p.closest('.material-symbols-outlined,script,style,.sr-only,svg'))continue;
  if((p.clientWidth||p.getBoundingClientRect().width)>=72)continue;
  const style=getComputedStyle(p);if(style.wordBreak==='break-all'||style.textOverflow==='ellipsis'||p.closest('[class*="line-clamp"]'))continue;
  const text=node.textContent;for(const word of text.matchAll(/[A-Za-z]{4,18}/g)){
   const range=document.createRange();range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
   const rects=[...range.getClientRects()];if(rects.length>1&&rects.every(r=>r.width<24))narrowWords.push(word[0]);
  }
 }
 return {pageWidth:document.documentElement.scrollWidth,viewport:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,outside,clipped,overlaps:overlaps.slice(0,10),narrowWords:[...new Set(narrowWords)].slice(0,20),buttons:targets.length,shortTargets:targets.filter(e=>e.tagName==='BUTTON'&&e.getBoundingClientRect().height<24).length,tables:main.querySelectorAll('table').length,rows:main.querySelectorAll('tbody tr').length,cards:main.querySelectorAll('.ui-attendance-row,.ui-mobile-data-list > li').length,error:document.body.innerText.includes('This page could not load'),text:main.innerText.trim().length};
})()`;
(async()=>{
 fs.mkdirSync(out,{recursive:true});let chrome,ws;
 const resumeFile=path.join(out,`results-${runId}.json`);
 const priorRun=process.env.AUDIT_RESUME&&fs.existsSync(resumeFile)?JSON.parse(fs.readFileSync(resumeFile)):null;
 const results=priorRun?.buildFingerprint===buildFingerprint?priorRun.results:[],errors=[];let failed=false;
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'smartshule-system-audit-'));
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  chrome=spawn(process.env.CHROME_BINARY||'/usr/bin/google-chrome',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--remote-debugging-port=0',`--user-data-dir=${profile}`]);
  const address=await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>reject(Error(output.slice(-700))),15000);chrome.stderr.on('data',c=>{output+=c;const m=output.match(/DevTools listening on (ws:\/\/\S+)/);if(m){clearTimeout(timer);resolve(m[1]);}});chrome.once('error',reject);chrome.once('exit',code=>{clearTimeout(timer);reject(Error(`Chrome exited ${code}: ${output.slice(-700)}`));});});
  ws=new WebSocket(address);await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject);});
  let sequence=0;const pending=new Map();ws.on('message',raw=>{const m=JSON.parse(raw);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error'&&m.params.args.some(a=>String(a.value).includes('Portal view failed')))errors.push(m.params.args.map(a=>a.description||a.value).join(' '));if(pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}});
  const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{pending.delete(id);reject(Error(`CDP timeout ${method}`));},30000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params,sessionId}));});
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({...(await send('Browser.getVersion')),binary:process.env.CHROME_BINARY||'/usr/bin/google-chrome',device:process.env.AUDIT_DEVICE||'viewport and touch emulation',note:'User-agent/device emulation uses the installed engine; it is not native iOS/WebKit.'},null,2));
  for(const role of roles){
   activeRole=role;state={};requests=[];errors.length=0;
   const {browserContextId}=await send('Target.createBrowserContext');const {targetId}=await send('Target.createTarget',{url:'about:blank',browserContextId});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
   const viewport=async(width,height)=>{await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768},sessionId);await send('Emulation.setTouchEmulationEnabled',{enabled:width<768},sessionId);await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');await evaluate('Promise.race([Promise.allSettled(document.getAnimations().filter(a=>a.playState==="running"&&Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished)),new Promise(resolve=>setTimeout(resolve,750))]).then(()=>true)');};
   const screenshot=async(name,selector)=>{const rect=selector?await evaluate(`(()=>{const e=${selector};if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:Math.min(r.height,2400),scale:1};})()`):null;const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:Boolean(rect),...(rect?{clip:rect}:{})},sessionId);fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(shot.data,'base64'));};
   await send('Page.enable',{},sessionId);await send('Runtime.enable',{},sessionId);await send('Network.enable',{},sessionId);
   if(process.env.AUDIT_DEVICE)await send('Emulation.setUserAgentOverride',{userAgent:process.env.AUDIT_DEVICE==='ios'?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1':'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',platform:process.env.AUDIT_DEVICE==='ios'?'iPhone':'Linux armv8l'},sessionId);
   // No API, storage or user data requests can reach a production host.
   await send('Network.setBlockedURLs',{urls:['*onrender.com*','*supabase*','*api.openai.com*','*generativelanguage*']},sessionId);
   await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.clear();localStorage.setItem('smartshule_token','fixture-token');window.__attendanceUpdates=0;addEventListener('smartshule:attendance-updated',()=>window.__attendanceUpdates++);`},sessionId);
   await viewport(1440,1000);await send('Page.navigate',{url:`http://localhost:${server.address().port}/`},sessionId);
   for(let i=0;i<100;i++){await delay(100);if(await evaluate(`Boolean(document.querySelector('#main-sidebar'))&&!document.querySelector('main > .animate-pulse')`))break;}
   await evaluate('Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,3000))]).then(()=>true)');await delay(250);
   await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.innerText.trim()==='Essential Only')?.click()`);await delay(50);
   const landing=await evaluate(`({role:${JSON.stringify(role)},text:document.querySelector('main')?.innerText.trim().length||0,activeTab:document.querySelector('#main-sidebar [aria-current="page"]')?.dataset.path,error:document.body.innerText.includes('This page could not load')})`);
   fs.writeFileSync(path.join(out,`landing-${role}.json`),JSON.stringify(landing,null,2));
   if(landing.text<20||landing.error)failed=true;
   if(role==='CURRICULUM_TEACHER'){await viewport(320,640);await screenshot(`${role}-landing-320`);await viewport(1440,1000);}
   const modules=await evaluate(`Array.from(document.querySelectorAll('#main-sidebar button[aria-expanded]')).map(b=>b.title)`);
   const homeTab=role==='CURRICULUM_TEACHER'?'schemes-lesson-plans':'dashboard';
   const routes=new Map([[homeTab,null]]);
   for(const module of modules){await evaluate(`(()=>{const b=[...document.querySelectorAll('#main-sidebar button[aria-expanded]')].find(b=>b.title===${JSON.stringify(module)});if(b&&b.getAttribute('aria-expanded')!=='true')b.click();})()`);await delay(25);for(const tab of await evaluate(`Array.from(document.querySelectorAll('#main-sidebar button[data-path]')).map(b=>b.dataset.path)`))routes.set(tab,module);}
   const visibleTabs=[...routes.keys()];fs.writeFileSync(path.join(out,`navigation-${role}.json`),JSON.stringify({role,tabs:visibleTabs},null,2));
   if(process.env.AUDIT_EXTRA){routes.clear();for(const view of ['cashflow-ledger','scheme-of-work-builder','home','programmes','admissions','enquiries','find-us','learning-lab','login','change-password'])routes.set(view,'__extra');}
   for(const [tab,module] of routes){
    errors.length=0;
    if(focus&&!focus.includes(tab))continue;
    const prior=results.filter(r=>r.role===role&&r.tab===tab),expected=(role==='SUPER_ADMIN'||tab===homeTab||['TEACHER','PARENT'].includes(role)?widths.length:2)*2;
    if(prior.length===expected&&prior.every(r=>r.pass)){console.log(JSON.stringify({role,tab,resumed:true,checks:prior.length}));continue;}
    for(let i=results.length-1;i>=0;i--)if(results[i].role===role&&results[i].tab===tab)results.splice(i,1);
    await viewport(1440,1000);
    if(module==='__extra'){await send('Page.navigate',{url:`http://localhost:${server.address().port}/responsive-extra?view=${tab}#${tab}`},sessionId);await delay(600);}
    if(module)await evaluate(`(()=>{const b=[...document.querySelectorAll('#main-sidebar button[aria-expanded]')].find(b=>b.title===${JSON.stringify(module)});if(b&&b.getAttribute('aria-expanded')!=='true')b.click();})()`);
    await delay(25);await evaluate(`document.querySelector('#main-sidebar button[data-path="${tab}"]')?.click()`);await delay(400);
    for(let i=0;i<50;i++){const ready=await evaluate(`Boolean(document.querySelector('main'))&&!document.querySelector('main [role="status"].animate-pulse')`);if(ready)break;await delay(50);}
    await delay(80);
    if(tab==='attendance-register'&&!['PARENT','GUARDIAN'].includes(role))for(let attempt=0;attempt<100;attempt++){if(await evaluate(`Boolean(document.querySelector('[aria-label="Jabali Kilonzo: Present"]'))`))break;await delay(50);}
    // Each unique module gets the entire requested width/orientation matrix.
    // All other role presentations are tested at both phone and desktop widths.
    const firstPresentation=role==='SUPER_ADMIN'||tab===homeTab||['TEACHER','PARENT'].includes(role);
    const sizes=firstPresentation?widths:[320,1440];
    for(const width of sizes){for(const landscape of [false,true]){
     const height=landscape?Math.max(240,Math.round(width*.6)):Math.max(640,Math.round(width*1.6));
     await viewport(width,height);await evaluate('scrollTo(0,0)');const measured=await evaluate(measurement);
     const pass=!measured.overflow&&!measured.outside.length&&!measured.clipped.length&&!measured.overlaps.length&&!measured.narrowWords.length&&!measured.error&&measured.text>20&&errors.length===0;
     results.push({role,tab,width,height,orientation:landscape?'landscape':'portrait',pass,...measured,errors:[...errors]});if(!pass)failed=true;
     if(!landscape&&[320,390,1440].includes(width)&&(role==='SUPER_ADMIN'||['attendance-register','dashboard'].includes(tab)))await screenshot(`${role}-${tab}-${width}`);
     if(!landscape&&width===320&&tab==='geofencing'&&role==='SUPER_ADMIN')await screenshot(`${role}-faculty-detail-${width}`,`document.querySelector('[aria-label="Faculty attendance"]')||Array.from(document.querySelectorAll('table')).find(t=>/educator/i.test(t.innerText))?.parentElement`);
     if(!landscape&&width===320&&tab==='attendance-register'&&!['PARENT','GUARDIAN'].includes(role))await screenshot(`${role}-roll-call-detail-${width}`,`Array.from(document.querySelectorAll('h3')).find(h=>h.innerText==='Daily Morning Roll-Call Register')?.parentElement.parentElement.parentElement`);
    }}
    if(role==='TEACHER'&&tab==='attendance-register'){
     await viewport(390,844);
     const restored=await evaluate(`document.querySelector('[aria-label="Jabali Kilonzo: Present"]')?.getAttribute('aria-pressed')==='true'`);
     await evaluate(`document.querySelector('[aria-label="Amani Wanjiru Njoroge: Absent"]')?.click()`);await delay(30);
     await evaluate(`(()=>{const i=document.querySelector('input[placeholder="Absence note (optional)"]');if(i){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Fixture family appointment');i.dispatchEvent(new Event('input',{bubbles:true}));}})()`);await delay(30);
     await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.innerText==='Mark remaining learners Present')?.click()`);await delay(30);
     await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.innerText.includes('Save marked attendance'))?.click()`);await delay(200);
     const saved=state.lastSubmission;const functional={role,tab,restored,saved:Boolean(saved?.entries.length===students.length&&saved.streamId==='stream'&&saved.classRoomId==='class'&&saved.entries.find(e=>e.studentId==='learner-1')?.status==='ABSENT'&&saved.entries.find(e=>e.studentId==='learner-1')?.remarks==='Fixture family appointment'),syncEvent:await evaluate('window.__attendanceUpdates'),requests};
     const feedback=await evaluate(`Boolean(Array.from(document.querySelectorAll('[role="status"]')).find(e=>e.innerText.includes('successfully saved')))`);
     const savedLayouts=[];for(const width of [320,390,1440]){await viewport(width,Math.max(640,Math.round(width*1.6)));const layout=await evaluate(measurement);savedLayouts.push({width,pass:!layout.overflow&&!layout.outside.length&&!layout.clipped.length&&!layout.overlaps.length});}
     functional.feedbackVisible=feedback;functional.savedLayouts=savedLayouts;
     if(!feedback||savedLayouts.some(r=>!r.pass))failed=true;
     await evaluate(`document.querySelector('[aria-label="Jabali Kilonzo: Late"]')?.click()`);await delay(30);
     await evaluate(`document.querySelector('[aria-label="Neema Achieng: Excused"]')?.click()`);await delay(30);
     if(students.length>3)await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===${JSON.stringify(students[3].fullName+': Sick')})?.click()`);
     await delay(30);await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.innerText.includes('Save marked attendance'))?.click()`);await delay(150);
     functional.correctionPreserved=Boolean(state.lastSubmission?.entries.find(e=>e.studentId==='learner-0')?.status==='LATE'&&state.lastSubmission.entries.find(e=>e.studentId==='learner-1')?.status==='ABSENT'&&state.lastSubmission.entries.find(e=>e.studentId==='learner-1')?.remarks==='Fixture family appointment'&&state.lastSubmission.entries.find(e=>e.studentId==='learner-2')?.status==='EXCUSED'&&(students.length<=3||state.lastSubmission.entries.find(e=>e.studentId==='learner-3')?.status==='SICK'));
     if(!functional.correctionPreserved)failed=true;
     fs.writeFileSync(path.join(out,'attendance-workflow.json'),JSON.stringify(functional,null,2));if(!functional.restored||!functional.saved||functional.syncEvent!==1)failed=true;
    }
    if(role==='SUPER_ADMIN'&&tab==='geofencing'){
     await viewport(390,844);state.faculty=faculty();state.faculty.roster[0]={...state.faculty.roster[0],status:'CLOCKED_OUT',clockOutTime:'05:00 PM'};state.faculty.summary.clockedIn=0;state.faculty.summary.clockedOut=2;
     const before=requests.filter(r=>r.path.endsWith('/geofence/roster')).length;
     await evaluate(`document.querySelector('button[title="Refresh faculty attendance roster"]')?.click()`);await delay(200);
     const synchronized=await evaluate(`document.querySelector('[aria-label="Staff attendance for Jabali Kilonzo"]')?.innerText.includes('05:00 PM')`);
     const fetched=requests.filter(r=>r.path.endsWith('/geofence/roster')).length>before;
     fs.writeFileSync(path.join(out,'staff-sync.json'),JSON.stringify({synchronized,fetched,scope:'Isolated existing getFacultyDailyRoster client and component refresh'},null,2));if(!synchronized||!fetched)failed=true;
    }
    if(tab==='students-guardians'&&role==='SUPER_ADMIN'&&process.env.AUDIT_LARGE_CLASS){
     await viewport(390,844);
     await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.innerText==='Next')?.click()`);await delay(80);
     const paginated=await evaluate(`document.querySelector('main').innerText.includes('21–25 of 25')`);
     await evaluate(`(()=>{const i=document.querySelector('input[placeholder="Name, admission number or phone"]');if(i){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Jabali');i.dispatchEvent(new Event('input',{bubbles:true}));}})()`);await delay(150);
     const searched=await evaluate(`document.querySelector('main').innerText.includes('of 1 learners')`);
     fs.writeFileSync(path.join(out,'directory-workflow.json'),JSON.stringify({learners:students.length,paginated,searched},null,2));if(!paginated||!searched)failed=true;
    }
    if(process.env.AUDIT_EXTRA&&['home','learning-lab'].includes(tab)){
     const modes=[];for(const label of ['Brain Quest','Age Simulator','Core Competencies']){await viewport(320,640);await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.innerText.trim()===${JSON.stringify(label)})?.click()`);await delay(50);const layout=await evaluate(measurement);modes.push({label,...layout});if(layout.overflow||layout.outside.length||layout.narrowWords.length)failed=true;}
     fs.writeFileSync(path.join(out,`lab-modes-${tab}.json`),JSON.stringify(modes,null,2));
    }
    console.log(JSON.stringify({phase,role,tab,checks:results.filter(r=>r.role===role&&r.tab===tab).length,failures:results.filter(r=>r.role===role&&r.tab===tab&&!r.pass).map(r=>({width:r.width,overflow:r.overflow,outside:r.outside.slice(0,2),narrow:r.narrowWords,error:r.error})).slice(0,3)}));
    fs.writeFileSync(path.join(out,`results-${runId}.json`),JSON.stringify({phase,widths,roles,buildFingerprint,complete:false,results},null,2));
    if(tab==='archived-records'){await evaluate(`document.querySelector('button[title="Return to Main Portal Dashboard"]')?.click()`);await delay(150);}
   }
   await send('Target.disposeBrowserContext',{browserContextId});
  }
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({phase,widths,roles,buildFingerprint,complete:true,results},null,2));
  fs.writeFileSync(path.join(out,`results-${runId}.json`),JSON.stringify({phase,widths,roles,buildFingerprint,complete:true,results},null,2));
  console.log(JSON.stringify({phase,total:results.length,failed:results.filter(r=>!r.pass).length}));
  if(failed&&phase!=='before')process.exitCode=1;
 }finally{if(ws)ws.close();if(chrome)chrome.kill('SIGTERM');server.closeAllConnections();server.close();if(chrome&&chrome.exitCode===null)await new Promise(r=>{chrome.once('exit',r);setTimeout(r,1500);});fs.rmSync(profile,{recursive:true,force:true,maxRetries:3});fs.rmSync(dist,{recursive:true,force:true});}
})().catch(error=>{console.error(error.stack);server.closeAllConnections();server.close();process.exitCode=1;});
