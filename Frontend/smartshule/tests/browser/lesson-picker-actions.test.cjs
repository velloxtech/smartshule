// Tests local synthetic data only. Run from the repository root.
process.chdir(require('path').resolve(__dirname,'../../../..'));
const {spawn}=require('child_process'),fs=require('fs'),http=require('http');
const WebSocket=require(process.cwd()+'/Frontend/smartshule/node_modules/ws');
require(process.cwd()+'/Frontend/smartshule/node_modules/esbuild').buildSync({entryPoints:['Frontend/smartshule/tests/browser/lesson-picker-actions.fixture.tsx'],bundle:true,format:'esm',platform:'browser',outfile:'/tmp/smartshule-picker-actions.fixture.js',define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'},logLevel:'warning'});
const server=http.createServer((req,res)=>{if(req.url==='/styles.css'){res.setHeader('content-type','text/css');const dir=process.cwd()+'/Frontend/smartshule/dist/assets';return res.end(fs.readFileSync(dir+'/'+fs.readdirSync(dir).find(name=>/^index-.*[.]css$/.test(name))));}if(req.url==='/fixture.js'){res.setHeader('content-type','application/javascript');return res.end(fs.readFileSync('/tmp/smartshule-picker-actions.fixture.js'));}if(req.url.startsWith('/api/')){res.setHeader('content-type','application/json');return res.end(JSON.stringify({success:true,data:{hasAdmin:true,totalUsers:1}}));}res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><div id="root"></div><script type="module" src="/fixture.js"></script>');});
(async()=>{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const chrome=spawn('/usr/bin/google-chrome',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+fs.mkdtempSync('/tmp/smartshule-auto-browser-')]);let ws;
 try{const address=await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>reject(Error('startup timeout')),15000);chrome.stderr.on('data',chunk=>{output+=chunk;const match=output.match(/DevTools listening on (ws:\/\/[^\s]+)/);if(match){clearTimeout(timer);resolve(match[1]);}});chrome.on('error',reject);});
 ws=new WebSocket(address);await new Promise(resolve=>ws.on('open',resolve));let seq=0;const pending=new Map(),errors=[];
 ws.on('message',raw=>{const msg=JSON.parse(raw);if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);}});
 const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params,sessionId}));});
 const {targetId}=await send('Target.createTarget',{url:'about:blank'}),{sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});await send('Runtime.enable',{},sessionId);await send('Page.enable',{},sessionId);await send('Network.enable',{},sessionId);await send('Network.setBlockedURLs',{urls:['*fonts.googleapis.com*','*fonts.gstatic.com*']},sessionId);
 const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true},sessionId)).result.value;
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`},sessionId);

 for(let i=0;i<50&&!await evaluate(`document.body.innerText.includes('Approved English scheme')`);i++)await delay(100);
 await evaluate(`[...document.querySelectorAll('button')].find(button=>button.textContent.includes('Approved English scheme')).click()`);
 for(let i=0;i<50&&!await evaluate(`document.body.innerText.includes('Sub-strand lesson 31 of 31')`);i++)await delay(100);
 for(const viewport of [{width:1366,height:768},{width:390,height:844}]){
  await send('Emulation.setDeviceMetricsOverride',{...viewport,deviceScaleFactor:1,mobile:viewport.width<600},sessionId);
  for(const index of [0,15,29]){
   await evaluate(`(()=>{const button=[...document.querySelectorAll('button')].find(button=>button.textContent.includes('Sub-strand lesson ${index+1} of 31'));button.scrollIntoView({block:'center'});button.click();})()`);
   await delay(150);
   const visible=await evaluate(`(()=>{const action=document.querySelector('[aria-label="Selected lesson actions"] button');if(!action)return false;const box=action.getBoundingClientRect();return box.top>=0&&box.bottom<=innerHeight&&box.left>=0&&box.right<=innerWidth;})()`);
   if(!visible)throw Error('Runtime errors: '+JSON.stringify(errors)+' Continue action not visible: '+JSON.stringify(await evaluate(`(()=>{const action=document.querySelector('[aria-label="Selected lesson actions"] button');return {action:action?.getBoundingClientRect().toJSON(),viewport:[innerWidth,innerHeight],html:document.body.innerText.slice(0,250),dialog:document.querySelector('.ui-dialog')?.getBoundingClientRect().toJSON(),body:document.querySelector('.ui-dialog-body')?.getBoundingClientRect().toJSON()};})()`)));
   await evaluate(`document.querySelector('[aria-label="Selected lesson actions"] button').click()`);
   const selected=await evaluate('window.selected');if(selected?.schemeOfWorkEntryId!==`entry-${index}`)throw Error('Wrong lesson selected');
  }
 }
 const disabled=await evaluate(`[...document.querySelectorAll('button')].find(button=>button.textContent.includes('Sub-strand lesson 31 of 31')).disabled`);if(!disabled)throw Error('Existing plan protection was lost');
 if(errors.length)throw Error(JSON.stringify(errors));
 console.log(JSON.stringify({pass:true,viewports:[1366,390],lessonsTested:[1,16,30],continueVisibleAtSelection:true,existingPlanProtected:true}));
 }finally{ws?.close();chrome.kill('SIGTERM');server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});
