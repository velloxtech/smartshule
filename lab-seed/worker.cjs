'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const folder=__dirname,root=path.resolve(folder,'..');
const {validateConfig,attestDatabase,installNetworkFence}=require('./lib/safety.cjs');
const {buildDataset,digest}=require('./lib/dataset.cjs'),{addExtras}=require('./lib/extras.cjs');
const {build}=require('./build-schema.cjs'),{sourceCatalog,normalizeRows,insertStatement,orderedTables,splitSql,ident}=require('./lib/sql.cjs');
const {verifyDataset,verifyDatabase}=require('./lib/verify.cjs'),{applyCredentials}=require('./lib/credentials.cjs');
async function main(){
 if(!process.env.SMARTSHULE_LAB_CONFIG)throw Error('Start through cli.cjs so the safety guard can isolate configuration.');
 const config=JSON.parse(process.env.SMARTSHULE_LAB_CONFIG),settings=validateConfig(config,process.env),command=process.argv[2];
 if(command==='frontend'){await require('./lib/frontend.cjs').startFrontend(settings);return;}
 installNetworkFence(settings);
 require('ts-node').register({transpileOnly:true,project:path.join(root,'tsconfig.json')});
 const ds=addExtras(buildDataset(settings));verifyDataset(ds);
 let PrismaClient;try{({PrismaClient}=require('./generated/client'));}catch{throw Error('Install lab-seed dependencies and run npm run generate inside lab-seed first.');}
 const db=new PrismaClient({datasources:{db:{url:config.LAB_DATABASE_URL}}});
 try{
  if(command==='init'){
   if(fs.readFileSync(path.join(folder,'schema.sql'),'utf8')!==build().sql)throw Error('Schema snapshot differs from current sources. Run schema:check and regenerate/review.');
   await db.$transaction(async tx=>{await tx.$queryRawUnsafe("SELECT pg_advisory_xact_lock(193723, 2026)::text AS lock");await attestDatabase(tx,settings,{empty:true});for(const sql of splitSql(build().sql))await tx.$executeRawUnsafe(sql);},{timeout:120000});
   console.log('Initialized existing application tables in an empty, attested local lab database. No production migration data was imported.');return;
  }
  if(command==='restore'){
   await attestDatabase(db,settings,{empty:true});
   const backupDir=path.join(folder,'.local','backups'),input=process.argv[3];if(!input)throw Error('Pass a .local/backups lab dump filename.');
   const file=fs.realpathSync(path.resolve(folder,input));if(!file.startsWith(fs.realpathSync(backupDir)+path.sep)||!file.endsWith('.dump'))throw Error('Only verified backups inside this lab folder can be restored.');
   const metadata=JSON.parse(fs.readFileSync(file+'.json'));if(!/^smartshule_lab(?:_[a-z0-9_]+)?$/.test(metadata.database)||metadata.dataset!==settings.dataset||metadata.sha256!==digest(fs.readFileSync(file)))throw Error('The local lab backup manifest or checksum is invalid.');
   const parsed=settings.url,env={...process.env,PGHOST:parsed.searchParams.get('host')||parsed.hostname,PGPORT:String(settings.port),PGDATABASE:settings.database,PGUSER:decodeURIComponent(parsed.username),PGPASSWORD:decodeURIComponent(parsed.password),PGSSLMODE:'disable',PGSERVICE:'',PGOPTIONS:''};
   await db.$disconnect();
   await new Promise((resolve,reject)=>{const child=spawn('pg_restore',['--no-owner','--no-acl','--exit-on-error','--single-transaction','--dbname',settings.database,file],{env,stdio:'inherit'});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error('Local lab restore failed. No cleanup or reset was attempted.')));});
   console.log('Restored a checksum-verified lab backup into an empty local lab database. Run verify next.');return;
  }
  await attestDatabase(db,settings);
  const catalog=sourceCatalog(fs.readFileSync(path.join(folder,'schema.sql'),'utf8'));
  const actual=await db.$queryRawUnsafe("SELECT table_name,column_name,is_nullable,column_default FROM information_schema.columns WHERE table_schema='public'");
  const existing=new Set(actual.map(c=>`${c.table_name}.${c.column_name}`));
  const normalized=normalizeRows(ds,catalog);
  for(const [table,rows] of Object.entries(normalized))for(const row of rows)for(const column of Object.keys(row))if(!existing.has(`${table}.${column}`))throw Error(`Database lacks ${table}.${column}; initialize a fresh lab database using the checked-in schema.`);
  if(command==='seed'){
   const {BcryptPasswordHasher}=require(path.join(root,'src/infrastructure/services/BcryptPasswordHasher.ts'));
   await applyCredentials(ds,folder,BcryptPasswordHasher);
   const rows=normalizeRows(ds,catalog);
   await db.$transaction(async tx=>{
    await tx.$queryRawUnsafe('SELECT pg_advisory_xact_lock(193723, 2026)::text AS lock');await attestDatabase(tx,settings);
    const previous=await tx.$queryRawUnsafe('SELECT metadata FROM system_logs WHERE id=$1',`${ds.prefix}manifest-00001`);
    if(previous[0]&&previous[0].metadata.fingerprint!==digest(JSON.stringify(ds.config)))throw Error('Dataset parameters differ from the existing lab. Use a fresh lab database for another shape. Existing rows were not changed.');
    for(const table of orderedTables(rows,catalog)){
     // Table definitions, values and object keys are controlled by the fixture manifest.
     const groups=new Map();for(const row of rows[table]){const key=Object.keys(row).sort().join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
     for(const group of groups.values())for(let offset=0;offset<group.length;offset+=250){const batch=group.slice(offset,offset+250),stmt=insertStatement(table,batch[0],catalog);await tx.$executeRawUnsafe(stmt.sql.replace('jsonb_populate_record(','jsonb_populate_recordset('),JSON.stringify(batch));}
    }
    // Validate relationships and accounting before committing any inserted records.
    await verifyDatabase(tx,ds,catalog);
   },{timeout:300000,maxWait:10000});
   fs.writeFileSync(path.join(folder,'.local','runtime.json'),JSON.stringify(ds.runtime,null,2),{mode:0o600});
   fs.writeFileSync(path.join(folder,'.local','targets.json'),JSON.stringify(ds.targets,null,2),{mode:0o600});
   console.log('Fictional lab dataset seeded atomically. Reruns insert missing rows and preserve existing records. Credentials: lab-seed/.local/credentials.json');
  }
  if(command==='seed'||command==='verify'){
   const result=await verifyDatabase(db,ds,catalog);
   fs.writeFileSync(path.join(folder,'.local','verification.json'),JSON.stringify({verifiedAt:new Date().toISOString(),database:settings.database,...result},null,2),{mode:0o600});console.log(JSON.stringify(result,null,2));
  }else if(command==='start'){
   const marker=await db.$queryRawUnsafe('SELECT metadata FROM system_logs WHERE id=$1',`${ds.prefix}manifest-00001`);
   if(!marker[0]||marker[0].metadata.fingerprint!==digest(JSON.stringify(ds.config)))throw Error('Seed this fictional lab dataset before starting its server.');
   await db.$disconnect();await require('./lib/runtime.cjs').startRuntime(config,settings,ds);return;
  }else if(command==='backup'){
   const parsed=settings.url,dir=path.join(folder,'.local','backups');fs.mkdirSync(dir,{recursive:true,mode:0o700});
   const output=path.join(dir,`${settings.database}-${new Date().toISOString().replace(/[:.]/g,'-')}.dump`);
   const env={...process.env,PGHOST:parsed.searchParams.get('host')||parsed.hostname,PGPORT:String(settings.port),PGDATABASE:settings.database,PGUSER:decodeURIComponent(parsed.username),PGPASSWORD:decodeURIComponent(parsed.password),PGSSLMODE:'disable',PGSERVICE:'',PGOPTIONS:''};
   await new Promise((resolve,reject)=>{const child=spawn('pg_dump',['--format=custom','--no-owner','--no-acl','--file',output],{env,stdio:'inherit'});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error('Lab backup failed.')));});
   fs.writeFileSync(output+'.json',JSON.stringify({database:settings.database,dataset:settings.dataset,sha256:digest(fs.readFileSync(output)),config:ds.config},null,2),{mode:0o600});console.log('Local lab backup saved under lab-seed/.local/backups.');
  }
 }finally{await db.$disconnect();}
}
main().catch(error=>{const message=String(error.message).replace(/postgres(?:ql)?:\/\/[^\s"']+/gi,'[database URL withheld]');console.error('Lab aborted: '+message);process.exitCode=1;});
