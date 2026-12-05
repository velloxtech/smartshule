'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateConfig,validateUrl,safeEnvironment,attestDatabase}=require('../lib/safety.cjs');
const config=()=>({LAB_ACKNOWLEDGEMENT:'FICTIONAL_LOCAL_DATA_ONLY',LAB_DATABASE_NAME:'smartshule_lab',LAB_DATABASE_URL:'postgresql://smartshule_lab:lab-password@127.0.0.1:5432/smartshule_lab'});
test('literal loopback lab databases are the only authorized targets',()=>{
 for(const host of ['localhost','127.0.0.1','[::1]'])assert.equal(validateConfig({...config(),LAB_DATABASE_URL:`postgresql://lab:password@${host}:5432/smartshule_lab`}).database,'smartshule_lab');
 for(const value of ['postgresql://lab:password@aws.pooler.supabase.com/postgres','postgresql://lab:password@localhost.example.test/smartshule_lab','postgresql://lab:password@192.168.56.2/smartshule_lab','postgresql://lab:password@127.0.0.1/smartshule','postgresql://lab:password@127.0.0.1/postgres','mongodb://localhost/smartshule_lab'])assert.throws(()=>validateConfig({...config(),LAB_DATABASE_URL:value}));
});
test('secondary and inherited database URLs cannot silently point at production',()=>{
 for(const key of ['DATABASE_URL','DIRECT_URL','ONLINE_DATABASE_URL','SUPABASE_DATABASE_URL','SUPABASE_URL','NEON_DATABASE_URL','PGHOST'])assert.throws(()=>validateConfig(config(),{[key]:key==='PGHOST'?'production.example.test':'postgresql://user:secret@supabase.example.test/postgres'}));
 assert.throws(()=>validateConfig(config(),{NODE_ENV:'production'}));assert.throws(()=>validateConfig(config(),{DB_TARGET:'online'}));
 assert.throws(()=>validateConfig({...config(),DIRECT_URL:'postgresql://user:secret@remote.example.test/smartshule_lab'}));
});
test('libpq/Prisma URL overrides and database-name tricks are rejected',()=>{
 for(const suffix of ['?host=remote.example.test','?sslmode=require','?options=-csearch_path%3Dproduction','?schema=private','?host=%2Fvar%2Frun%2Fpostgresql','#prod'])assert.throws(()=>validateUrl(config().LAB_DATABASE_URL+suffix,'target','smartshule_lab'));
 assert.throws(()=>validateConfig({...config(),LAB_DATABASE_NAME:'postgres',LAB_DATABASE_URL:'postgresql://u:p@127.0.0.1/postgres'}));
 assert.throws(()=>validateConfig({...config(),LAB_ACKNOWLEDGEMENT:''}));
});
test('worker environment excludes all inherited integration secrets and cloud profiles',()=>{
 const env=safeEnvironment(config(),validateConfig(config()),'/tmp/fictional-lab');
 assert.equal(env.NODE_ENV,'test');assert.equal(env.DB_TARGET,'local');assert.equal(env.EMAIL_TEST_MODE,'true');assert.equal(env.SMS_PROVIDER,'simulator');assert.equal(env.MPESA_DISABLED,'true');
 for(const key of ['SUPABASE_DATABASE_URL','ONLINE_DATABASE_URL','MPESA_CONSUMER_KEY','WHATSAPP_ACCESS_TOKEN','AFRICASTALKING_API_KEY','SMTP_PASSWORD','NODE_OPTIONS'])assert.equal(env[key],undefined);
});
test('connected-server attestation rejects remote servers and nonempty initialization',async()=>{
 const settings=validateConfig(config());const fake={async $queryRawUnsafe(sql){if(sql.includes('current_database'))return[{name:'smartshule_lab',address:'203.0.113.1',recovery:false}];return[];}};
 await assert.rejects(attestDatabase(fake,settings),/authorized/);
 const nonempty={async $queryRawUnsafe(sql){if(sql.includes('current_database'))return[{name:'smartshule_lab',address:'127.0.0.1',recovery:false}];return[{table_name:'users'}];}};
 await assert.rejects(attestDatabase(nonempty,settings,{empty:true}),/empty lab/);
});
test('foreign school metadata aborts seeding before any business row is read',async()=>{
 const seen=[];const fake={async $queryRawUnsafe(sql){seen.push(sql);if(sql.includes('current_database'))return[{name:'smartshule_lab',address:'127.0.0.1',recovery:false}];if(sql.includes('information_schema'))return[];return[{id:'real-school',code:'REAL'}];}};
 await assert.rejects(attestDatabase(fake,validateConfig(config())),/Non-lab/);assert.ok(seen.every(sql=>!sql.includes('students')&&!sql.includes('payments')));
});
test('a browser launcher refuses a normal backend or the wrong lab dataset',async()=>{
 const {assertLabBackend}=require('../lib/frontend.cjs'),settings=validateConfig(config());
 await assert.rejects(assertLabBackend(settings,async()=>({ok:true,headers:{get:()=>null}})),/guarded fictional/);
 await assert.rejects(assertLabBackend(settings,async()=>({ok:true,headers:{get:()=> 'different'}})),/guarded fictional/);
 await assertLabBackend(settings,async()=>({ok:true,headers:{get:()=>settings.dataset}}));
});

test('server attestation strips PostgreSQL inet network suffixes for local TCP connections',async()=>{
 for(const address of ['127.0.0.1','::1']){
  const seen=[];
  const db={async $queryRawUnsafe(sql){
   seen.push(sql);
   // PostgreSQL inet::text includes /32 or /128; host(inet) returns only the IP.
   if(sql.includes('current_database'))return[{name:'smartshule_lab',address:sql.includes('host(inet_server_addr())')?address:address+(address==='::1'?'/128':'/32'),recovery:false}];
   return[];
  }};
  await attestDatabase(db,validateConfig(config()),{empty:true});
  assert.equal(seen.length,2);
 }
});
test('server attestation reports identity mismatches and standby mode without reading business tables',async()=>{
 for(const [identity,reason] of [
  [{name:'smartshule',address:'127.0.0.1',recovery:false},/database name/],
  [{name:'smartshule_lab',address:'127.0.0.1',recovery:true},/standby/],
  [{name:'smartshule_lab',address:'192.168.56.2',recovery:false},/not loopback/],
 ]){
  let calls=0;
  const db={async $queryRawUnsafe(){calls++;return[identity];}};
  await assert.rejects(attestDatabase(db,validateConfig(config()),{empty:true}),reason);
  assert.equal(calls,1);
 }
});
