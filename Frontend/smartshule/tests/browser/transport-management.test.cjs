// Synthetic local records only. Exercises real React forms and API payloads in Chrome.
const {spawn} = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), assert = require('assert/strict');
process.chdir(path.resolve(__dirname, '../../../..'));
const frontend = path.join(process.cwd(), 'Frontend/smartshule');
const WebSocket = require(frontend + '/node_modules/ws');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'smartshule-transport-browser-'));
require(frontend + '/node_modules/esbuild').buildSync({entryPoints: [frontend + '/tests/browser/transport-management.fixture.tsx'], bundle: true, format: 'esm', platform: 'browser', outfile: path.join(scratch, 'fixture.js'), define: {'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}'}, logLevel: 'warning'});
const css = fs.readdirSync(frontend + '/dist/assets').find(f => /^index-.*\.css$/.test(f));
let role = 'BURSAR', failure = false, rows, expenses, savedPayments;
const initial = () => {
  failure = false; expenses = []; savedPayments = [];
  rows = [
    {id: 'enrollment-1', studentId: 'learner-1', studentName: 'Amina Otieno', admissionNumber: '0123', gradeLevel: 'GRADE_4', planName: 'Westlands route', pickupPoint: 'Junction', amount: 5000, amountPaid: 1000, balance: 4000, status: 'ACTIVE', paymentStatus: 'PARTIAL'},
    {id: 'enrollment-2', studentId: 'learner-2', studentName: 'Brian Kamau', admissionNumber: '0124', gradeLevel: 'GRADE_5', planName: 'Parklands route', pickupPoint: 'Market', amount: 3000, amountPaid: 0, balance: 3000, status: 'ACTIVE', paymentStatus: 'UNPAID'},
  ];
};
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  if (url.pathname === '/') {res.setHeader('Content-Type', 'text/html'); return res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>');}
  if (url.pathname === '/fixture.js' || url.pathname === '/style.css') {res.setHeader('Content-Type', url.pathname.endsWith('.js') ? 'application/javascript' : 'text/css'); return res.end(fs.readFileSync(url.pathname.endsWith('.js') ? path.join(scratch, 'fixture.js') : frontend + '/dist/assets/' + css));}
  if (url.pathname.startsWith('/api/')) {
    res.setHeader('Content-Type', 'application/json');
    if (failure && url.pathname.includes('/transport/')) {res.statusCode = 503; return res.end(JSON.stringify({success: false, message: 'Synthetic service outage'}));}
    let data = [], body = '';
    for await (const chunk of req) body += chunk;
    const payload = body ? JSON.parse(body) : {};
    if (url.pathname.endsWith('/auth/profile')) data = {id: 'bursar', userId: 'bursar', schoolId: 'school', role, firstName: 'School', lastName: 'Bursar', fullName: 'School Bursar'};
    else if (url.pathname.endsWith('/academics/school')) data = {id: 'school', name: 'Fixture School'};
    else if (url.pathname.endsWith('/students')) data = ['Amina Otieno', 'Brian Kamau', 'Cynthia Achieng'].map((name, i) => ({id: `learner-${i+1}`, firstName: name.split(' ')[0], lastName: name.split(' ')[1], admissionNumber: `012${i+3}`, status: 'ACTIVE'}));
    else if (url.pathname.endsWith('/transport/enrollments') && req.method === 'GET') data = rows;
    else if (url.pathname.endsWith('/transport/enrollments') && req.method === 'POST') {
      const row = {...payload, id: 'enrollment-3', studentName: 'Cynthia Achieng', admissionNumber: '0125', gradeLevel: 'GRADE_3', status: 'ACTIVE', amountPaid: 0, balance: payload.amount, paymentStatus: 'UNPAID'}; rows.push(row); data = {enrollment: row};
    } else if (/\/transport\/enrollments\/[^/]+\/payments$/.test(url.pathname)) {
      const id = url.pathname.split('/').at(-2), row = rows.find(r => r.id === id);
      savedPayments.push(payload); row.amountPaid += payload.amount; row.balance -= payload.amount; row.paymentStatus = row.balance ? 'PARTIAL' : 'PAID';
      row.payments = [...(row.payments || []), {...payload, id: 'payment-1', receiptNumber: 'TRNS-REC-UI-001'}]; data = {receiptNumber: 'TRNS-REC-UI-001'};
    } else if (/\/transport\/enrollments\/[^/]+$/.test(url.pathname)) {
      const row = rows.find(r => r.id === url.pathname.split('/').at(-1));
      if (req.method === 'PUT') {Object.assign(row, payload); row.balance = row.amount - row.amountPaid;}
      if (req.method === 'DELETE') row.status = 'CANCELLED';
      data = row;
    } else if (url.pathname.endsWith('/transport/expenses')) {
      if (req.method === 'POST') {data = {...payload, id: 'expense-1'}; expenses.push(data);} else data = expenses;
    }
    return res.end(JSON.stringify({success: true, data}));
  }
  res.statusCode = 404; res.end('Not found');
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
    for (const width of [1440, 375, 768]) {
      initial(); role = width === 1440 ? 'ADMIN' : 'BURSAR'; errors.length = 0;
      const {browserContextId} = await send('Target.createBrowserContext'); const {targetId} = await send('Target.createTarget', {url: 'about:blank', browserContextId}); const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
      await send('Page.enable', {}, sessionId); await send('Runtime.enable', {}, sessionId);
      await send('Emulation.setDeviceMetricsOverride', {width, height: 1050, deviceScaleFactor: 1, mobile: width < 600}, sessionId);
      await send('Page.addScriptToEvaluateOnNewDocument', {source: "localStorage.setItem('smartshule_token','synthetic-token');"}, sessionId);
      const evaluate = async expression => {const result = await send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true}, sessionId); if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text); return result.result.value;};
      const until = async (expression, title) => {for (let i=0; i<100; i++) {if (await evaluate(expression)) return; await delay(100);} throw Error('Timed out: ' + title + '\n' + await evaluate("document.body?.innerText || ''"));};
      const click = async text => {assert(await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getClientRects().length&&(b.innerText.trim()===${JSON.stringify(text)}||b.getAttribute('aria-label')===${JSON.stringify(text)}));if(!b)return false;b.click();return true;})()`), 'Missing button: ' + text); await delay(70);};
      const fill = async (title, value) => {await evaluate(`(()=>{const label=[...document.querySelectorAll('[role=dialog] label')].find(l=>l.firstChild.textContent===${JSON.stringify(title)});if(!label)throw Error('Missing field '+${JSON.stringify(title)});const el=label.querySelector('input,select,textarea');Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`); await delay(50);};
      const submit = async () => {await evaluate("document.querySelector('[role=dialog] form').requestSubmit()"); await until("!document.querySelector('[role=dialog]')", 'save completes');};
      await send('Page.navigate', {url: `http://localhost:${server.address().port}/`}, sessionId);
      await until("(document.body?.innerText || '').includes('Amina Otieno')&&!(document.body?.innerText || '').includes('Loading transport records')", 'roster loaded');
      assert(await evaluate("(document.body?.innerText || '').includes('KES 7,000.00')"), 'Actual balance rendered');
      assert(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'), `No page overflow at ${width}`);
      const screenshot = await send('Page.captureScreenshot', {format: 'png'}, sessionId); fs.writeFileSync(`/tmp/smartshule-transport-${width}.png`, Buffer.from(screenshot.data, 'base64'));
      await evaluate("(()=>{const el=document.querySelector('[aria-label=\"Search transport roster\"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Brian');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
      await until("!(document.body?.innerText || '').includes('Amina Otieno')&&(document.body?.innerText || '').includes('Brian Kamau')", 'search filters roster');
      await evaluate("(()=>{const el=document.querySelector('[aria-label=\"Search transport roster\"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
      await click('Enroll learner');
      await fill('Learner *', 'learner-3'); await fill('Route name *', 'Westlands route'); await fill('Pickup point', 'School gate'); await fill('Transport charge (KES) *', '2500'); await submit();
      await until("(document.body?.innerText || '').includes('Cynthia Achieng')", 'enrollment saved'); assert.equal(rows.length, 3);
      await click('Payment'); await fill('Amount received (KES) *', '500'); await fill('Payment method *', 'MPESA'); await fill('Transaction / cheque reference *', 'MANUAL-UI-REF'); await fill('Notes', 'Confirmed manually');
      assert(await evaluate("(()=>{const d=document.querySelector('[role=dialog]');return d.scrollWidth<=d.clientWidth+1;})()"), 'Dialog fits screen');
      await submit(); await until("(document.body?.innerText || '').includes('TRNS-REC-UI-001')", 'receipt confirmation');
      assert.equal(savedPayments.length, 1); assert.equal(savedPayments[0].paymentMethod, 'MPESA'); assert.equal(savedPayments[0].transactionReference, 'MANUAL-UI-REF'); assert(savedPayments[0].idempotencyKey); assert.equal(rows[0].balance, 3500);
      await evaluate("[...document.querySelectorAll('[aria-label=\"View history for Amina Otieno\"]')].find(b=>b.getClientRects().length).click()");
      await until("document.querySelector('[role=dialog]')?.innerText.includes('TRNS-REC-UI-001')", 'history includes saved receipt'); await click('Close');
      await evaluate("[...document.querySelectorAll('[aria-label=\"Edit enrollment for Amina Otieno\"]')].find(b=>b.getClientRects().length).click()"); await fill('Pickup point', 'Main gate'); await submit(); assert.equal(rows[0].pickupPoint, 'Main gate');
      await click('Route overview'); await until("(document.body?.innerText || '').includes('Routes at a glance')", 'routes open'); await click('View route roster'); await until("(document.body?.innerText || '').includes('Brian Kamau')&&!(document.body?.innerText || '').includes('Amina Otieno')", 'route roster opens');
      await click('Expenses'); await click('Record expense'); await fill('Expense description *', 'Bus diesel'); await fill('Amount paid (KES) *', '800'); await fill('Supplier / payee *', 'Local fuel station'); await submit();
      await until("(document.body?.innerText || '').includes('Bus diesel')", 'expense ledger updated'); assert.equal(expenses[0].category, 'FUEL'); assert.equal(expenses[0].amount, 800);
      failure = true; await click('Refresh'); await until("!!document.querySelector('[role=alert]')", 'load failure visible'); failure = false; await click('Retry'); await until("!document.querySelector('[role=alert]')", 'retry recovers');
      assert.equal(errors.length, 0, errors.join('\n'));
      console.log(JSON.stringify({width, role, passed: true, workflows: ['search', 'enroll', 'manual payment', 'history', 'route overview', 'expenses', 'error recovery'], screenshot: `/tmp/smartshule-transport-${width}.png`}));
      await send('Target.disposeBrowserContext', {browserContextId});
    }
  } finally {if (ws) ws.close(); chrome.kill('SIGTERM'); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));}
})().catch(error => {console.error(error.stack); process.exitCode = 1; server.close();});
