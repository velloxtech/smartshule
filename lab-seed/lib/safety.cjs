'use strict';
const fs=require('node:fs');
const path=require('node:path');
const net=require('node:net');
const loopback=new Set(['localhost','127.0.0.1','[::1]','::1']);
const connectionKey=key=>/^(?:.*(?:DATABASE|DIRECT|POSTGRES|SUPABASE|NEON|MONGO|REDIS).*URL(?:_UNPOOLED)?|PGHOST|PGHOSTADDR|MONGODB_URI)$/i.test(key);
function validateUrl(value,name,expected){
  let url;try{url=new URL(value);}catch{throw new Error(`${name}: invalid PostgreSQL URL (credentials withheld).`);}
  if(!['postgres:','postgresql:'].includes(url.protocol)||!loopback.has(url.hostname.toLowerCase()))throw new Error(`${name}: only literal local loopback PostgreSQL connections are authorized.`);
  if(url.hash)throw new Error(`${name}: URL fragments are not supported.`);
  const database=decodeURIComponent(url.pathname.slice(1));
  if(database!==expected||!/^smartshule_lab(?:_[a-z0-9_]+)?$/.test(database))throw new Error(`${name}: expected the explicitly named smartshule_lab database.`);
  const allowed=new Set(['schema','host']);
  for(const [key,v] of url.searchParams){
    if(!allowed.has(key))throw new Error(`${name}: unsupported connection option ${key}.`);
    if(key==='schema'&&v!=='public')throw new Error(`${name}: only the public lab schema is supported.`);
    if(key==='host'&&(!path.isAbsolute(v)||process.platform==='win32'||!v.startsWith('/tmp/smartshule-lab-')))throw new Error(`${name}: unauthorized socket directory.`);
  }
  if(!url.username||!url.password||url.password==='CHANGE_ME')throw new Error(`${name}: configure a dedicated lab database login first.`);
  return {url,database,host:url.hostname,port:Number(url.port||5432)};
}
function validateConfig(config,ambient={}){
  if(config.LAB_ACKNOWLEDGEMENT!=='FICTIONAL_LOCAL_DATA_ONLY')throw new Error('Explicit lab acknowledgement is required.');
  const expected=config.LAB_DATABASE_NAME||'smartshule_lab';
  if(!config.LAB_DATABASE_URL)throw new Error('LAB_DATABASE_URL is required; root .env is never used.');
  for(const env of [ambient,config])if(['production','prod','online','cloud','remote'].includes(String(env.NODE_ENV||'').toLowerCase())||['DB_TARGET','DATABASE_TARGET','DB_ENV'].some(k=>/^(online|cloud|remote|prod|production)$/i.test(env[k]||'')))throw new Error('Production/remote execution environment rejected.');
  for(const env of [ambient,config])for(const [key,value] of Object.entries(env))if(value&&connectionKey(key)){
    if(key==='PGHOST'||key==='PGHOSTADDR'){if(!loopback.has(value))throw new Error('Remote PGHOST rejected.');continue;}
    validateUrl(value,key,expected);
  }
  if(ambient.PGDATABASE&&ambient.PGDATABASE!==expected)throw new Error('Inherited PGDATABASE does not match the lab.');
  if(ambient.PGSERVICE||ambient.PGSERVICEFILE)throw new Error('Inherited PostgreSQL service profiles are not allowed.');
  const connection=validateUrl(config.LAB_DATABASE_URL,'LAB_DATABASE_URL',expected);
  const dataset=config.LAB_DATASET||'cyberlab';if(!/^[a-z][a-z0-9]{2,15}$/.test(dataset))throw new Error('LAB_DATASET must be 3–16 lowercase letters/digits, beginning with a letter.');
  const integer=(key,fallback,min,max)=>{const v=Number(config[key]??fallback);if(!Number.isSafeInteger(v)||v<min||v>max)throw new Error(`${key} must be an integer between ${min} and ${max}.`);return v;};
  return {...connection,dataset,seed:config.LAB_SEED||'grace-seeds-fictional-v1',year:integer('LAB_YEAR',2026,2020,2100),learners:integer('LAB_LEARNERS',300,20,100000),guardians:integer('LAB_GUARDIANS',250,10,100000),teachers:integer('LAB_TEACHERS',20,17,1000),staff:integer('LAB_STAFF',10,2,1000),attendanceDays:integer('LAB_ATTENDANCE_DAYS',10,1,40),apiPort:integer('LAB_PORT',3000,1024,65535)};
}
function readConfig(folder){
  const dotenv=require('dotenv');
  const config=dotenv.parse(fs.readFileSync(path.join(folder,'.env')));
  return {config,settings:validateConfig(config,process.env)};
}
function safeEnvironment(config,settings,folder){
  const env={};
  // No inherited production credentials, URL fallbacks or dotenv auto-load.
  for(const k of ['PATH','Path','SystemRoot','SYSTEMROOT','WINDIR','TEMP','TMP','TMPDIR','HOME','USERPROFILE','COMSPEC','PATHEXT','APPDATA','LOCALAPPDATA'])if(process.env[k])env[k]=process.env[k];
  return {...env,LAB_DATABASE_URL:config.LAB_DATABASE_URL,DATABASE_URL:config.LAB_DATABASE_URL,DIRECT_URL:config.LAB_DATABASE_URL,LOCAL_DATABASE_URL:config.LAB_DATABASE_URL,LOCAL_DIRECT_URL:config.LAB_DATABASE_URL,DB_TYPE:'postgres',DB_TARGET:'local',ACTIVE_DB_TARGET:'local',NODE_ENV:'test',EMAIL_TEST_MODE:'true',SMS_PROVIDER:'simulator',WHATSAPP_DISABLED:'true',MPESA_DISABLED:'true',MPESA_ENV:'sandbox',MPESA_CALLBACK_URL:'http://127.0.0.1:9/disabled',KCB_BUNI_DISABLED:'true',KCB_BUNI_BASE_URL:'http://127.0.0.1:9/disabled',WHATSAPP_API_BASE_URL:'http://127.0.0.1:9/disabled',WHATSAPP_SESSION_PATH:path.join(folder,'.local','whatsapp-disabled'),WHATSAPP_CONFIG_PATH:path.join(folder,'.local','whatsapp-disabled.json'),UPLOAD_DIR:path.join(folder,'.local','uploads'),PORT:String(settings.apiPort),CORS_ORIGIN:'http://localhost:5173',JWT_SECRET:config.LAB_JWT_SECRET||'',JWT_REFRESH_SECRET:config.LAB_JWT_REFRESH_SECRET||''};
}
function installNetworkFence(settings){
  // pg/Prisma may reach only the authorized local DB. Service calls cannot egress.
  const original=net.Socket.prototype.connect;
  net.Socket.prototype.connect=function(...args){
    let a=args[0];if(Array.isArray(a))a=a[0];
    const host=typeof a==='object'?a.host:typeof args[1]==='string'?args[1]:undefined;
    const port=typeof a==='object'?a.port:a;
    const socketPath=typeof a==='object'?a.path:typeof a==='string'&&a.startsWith('/')?a:undefined;
    const allowedPath=settings.url.searchParams.get('host');
    if(socketPath){if(!allowedPath||socketPath!==path.join(allowedPath,`.s.PGSQL.${settings.port}`))throw new Error('Lab network fence blocked a Unix socket.');}
    else if(!loopback.has(String(host||'localhost'))||Number(port)!==settings.port)throw new Error('Lab network fence blocked outbound TCP.');
    return original.apply(this,args);
  };
  global.fetch=async()=>{throw new Error('External HTTP disabled in the SmartShule lab.');};
}
async function attestDatabase(db,settings,{empty=false}={}){
  // inet::text includes a /32 or /128 prefix; host(inet) yields the exact IP.
  const rows=await db.$queryRawUnsafe('SELECT current_database() AS name, host(inet_server_addr()) AS address, current_user AS login, pg_is_in_recovery() AS recovery');
  const server=rows[0];
  if(!server)throw new Error('Connected server is not the authorized writable local lab database: server identity was not returned.');
  if(server.name!==settings.database)throw new Error('Connected server is not the authorized writable local lab database: database name does not match LAB_DATABASE_NAME.');
  if(server.recovery)throw new Error('Connected server is not the authorized writable local lab database: PostgreSQL is in recovery/read-only standby mode.');
  if(server.address&&!['127.0.0.1','::1'].includes(server.address))throw new Error('Connected server is not the authorized writable local lab database: server address is not loopback.');
  const tables=await db.$queryRawUnsafe("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'");
  if(empty&&tables.length)throw new Error('Initialization requires an empty lab database. Existing tables were not changed.');
  if(!empty){
    const schools=await db.$queryRawUnsafe('SELECT id, code FROM schools');
    if(schools.some(s=>!s.id.startsWith(`lab-${settings.dataset}-`)||!s.code.startsWith(`LAB-${settings.dataset}-`)))throw new Error('Non-lab school metadata found. Seeding aborted; no school records were accessed.');
  }
}
module.exports={validateUrl,validateConfig,readConfig,safeEnvironment,installNetworkFence,attestDatabase};
