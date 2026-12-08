// Run after npm run build. Only a loopback fixture server is used.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const frontend=path.resolve(__dirname,'../..');
const WebSocket=require(path.join(frontend,'node_modules/ws'));
const work=fs.mkdtempSync(path.join(os.tmpdir(),'smartshule-responsive-'));
require(path.join(frontend,'node_modules/esbuild')).buildSync({entryPoints:[path.join(__dirname,'responsive-portal.fixture.tsx')],bundle:true,format:'esm',platform:'browser',outfile:path.join(work,'fixture.js'),define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'},logLevel:'warning'});
const css=fs.readdirSync(path.join(frontend,'dist/assets')).filter(f=>f.endsWith('.css'));
const user={id:'fixture-user',schoolId:'fixture-school',role:'TEACHER',fullName:'Fixture Teacher',email:'fixture@example.test'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html');return res.end(`<meta name="viewport" content="width=device-width, initial-scale=1">${css.map(f=>`<link rel="stylesheet" href="/assets/${f}">`).join('')}<div id="root"></div><script type="module" src="/fixture.js"></script>`);}
 if(url.pathname==='/fixture.js'){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync(path.join(work,'fixture.js')));}
 if(url.pathname.startsWith('/assets/')&&css.includes(path.basename(url.pathname))){res.setHeader('Content-Type','text/css');return res.end(fs.readFileSync(path.join(frontend,'dist/assets',path.basename(url.pathname))));}
 res.setHeader('Content-Type','application/json');
 let data=[];
 if(url.pathname.endsWith('/auth/profile'))data=user;
 if(url.pathname.endsWith('/auth/setup-status'))data={hasAdmin:true,totalUsers:1};
 if(url.pathname==='/health')return res.end('{"status":"UP"}');
 return res.end(JSON.stringify({success:true,data}));
});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 let chrome,ws;
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  chrome=spawn(process.env.CHROME_BINARY||'/usr/bin/google-chrome',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--remote-debugging-port=0',`--user-data-dir=${path.join(work,'chrome')}`]);
  const address=await new Promise((resolve,reject)=>{
   let output='';const timer=setTimeout(()=>reject(Error(`Chrome startup timeout: ${output.slice(-500)}`)),15000);
   chrome.stderr.on('data',chunk=>{output+=chunk;const match=output.match(/DevTools listening on (ws:\/\/\S+)/);if(match){clearTimeout(timer);resolve(match[1]);}});
   chrome.once('error',error=>{clearTimeout(timer);reject(error);});
   chrome.once('exit',code=>{clearTimeout(timer);reject(Error(`Chrome exited (${code}): ${output.slice(-500)}`));});
  });
  ws=new WebSocket(address);await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject);});
  let next=0;const pending=new Map(),errors=[];
  ws.on('message',raw=>{const message=JSON.parse(raw);if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.text);if(pending.has(message.id)){const p=pending.get(message.id);pending.delete(message.id);message.error?p.reject(Error(message.error.message)):p.resolve(message.result);}});
  const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++next;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params,sessionId}));});
  const {targetId}=await send('Target.createTarget',{url:'about:blank'}),{sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
  await send('Runtime.enable',{},sessionId);await send('Page.enable',{},sessionId);await send('Network.enable',{},sessionId);
  await send('Network.setBlockedURLs',{urls:['*onrender.com*','*supabase*','*fonts.googleapis.com*','*fonts.gstatic.com*']},sessionId);
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('smartshule_token','fixture-token');`},sessionId);
  const evaluate=async expression=>{const response=await send('Runtime.evaluate',{expression,returnByValue:true},sessionId);if(response.exceptionDetails)throw Error(response.exceptionDetails.text);return response.result.value;};
  const widths=[320,360,375,390,412,480,600,768,1024,1280,1440,1920];
  for(const [width,height] of widths.flatMap(width=>[[width,Math.max(640,Math.round(width*1.6))],[width,Math.max(240,Math.round(width*.6))]])){
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768},sessionId);
   await send('Emulation.setTouchEmulationEnabled',{enabled:width<768},sessionId);
   await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`},sessionId);
   for(let attempt=0;attempt<100;attempt++){await delay(100);if(await evaluate(`Boolean(document.querySelector('[data-test="editor"]'))`))break;}
   await delay(150);
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true,`Page overflow at ${width}`);
   if(width<768)assert.equal(await evaluate(`matchMedia('(pointer: coarse)').matches`),true,`Touch device emulation at ${width}`);
   assert.equal(await evaluate(`(()=>{const calendar=document.querySelector('[aria-label="Teaching calendar"]'),r=calendar.getBoundingClientRect();return Array.from(calendar.querySelectorAll('.teaching-calendar-day')).every(day=>{const d=day.getBoundingClientRect(),number=day.firstElementChild.getBoundingClientRect();return d.left>=r.left&&d.right<=r.right&&d.width>=24&&d.height>=44&&number.left>=d.left&&number.right<=d.right;});})()`),true,`All calendar days and date numbers fit at ${width}`);
   await evaluate(`document.querySelector('.teaching-calendar-day[aria-label^="2026-09-06"]').click()`);
   await delay(50);
   assert.equal(await evaluate(`document.querySelector('.teaching-calendar-day[aria-label^="2026-09-06"]').getAttribute('aria-pressed')`),'true',`Last calendar column is selectable at ${width}`);
   if(width<768)assert.equal(await evaluate(`document.querySelector('[aria-label="Class learners"] h4').getBoundingClientRect().width>=140`),true,`Readable mobile learner name at ${width}`);
   assert.equal(await evaluate(`Array.from(document.querySelectorAll('header button')).filter(b=>b.getClientRects().length).every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1;})`),true,`Header controls at ${width}`);
   if(width<1280){
    assert.equal(await evaluate(`document.querySelector('#main-sidebar').inert`),true);
    await evaluate(`document.querySelector('.portal-nav-toggle').click()`);await delay(250);
    assert.equal(await evaluate(`document.querySelector('#main-sidebar').contains(document.activeElement)&&document.body.style.overflow==='hidden'`),true,'Drawer focus and scroll lock');
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27},sessionId);await delay(100);
    assert.equal(await evaluate(`document.querySelector('#main-sidebar').inert&&document.activeElement===document.querySelector('.portal-nav-toggle')`),true,'Drawer closes and restores focus');
   }
   await evaluate(`document.querySelector('[data-test="editor"]').click()`);await delay(250);
   assert.equal(await evaluate(`(()=>{const d=document.querySelector('.ui-dialog'),r=d.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;})()`),true,`Editor fits at ${width}`);
   assert.equal(await evaluate(`Array.from(document.querySelectorAll('.ui-dialog-footer button')).every(button=>{const r=button.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;})`),true,`Editor footer controls accessible at ${width}×${height}`);
   assert.deepEqual(errors,[]);
   if(process.env.RESPONSIVE_SCREENSHOT_DIR){fs.mkdirSync(process.env.RESPONSIVE_SCREENSHOT_DIR,{recursive:true});const shot=await send('Page.captureScreenshot',{format:'png'},sessionId);fs.writeFileSync(path.join(process.env.RESPONSIVE_SCREENSHOT_DIR,`timetable-${width}x${height}.png`),Buffer.from(shot.data,'base64'));}
   console.log(`PASS responsive portal ${width}×${height}`);
  }
 }finally{
  if(ws)ws.close();if(chrome)chrome.kill('SIGTERM');server.closeAllConnections();server.close();
  // Chrome owns its temporary profile until it exits; keep cleanup best-effort.
  if(chrome&&chrome.exitCode===null)await new Promise(resolve=>{chrome.once('exit',resolve);setTimeout(resolve,1000);});
  fs.rmSync(work,{recursive:true,force:true,maxRetries:3});
 }
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
