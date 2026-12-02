'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const {readConfig,safeEnvironment}=require('./lib/safety.cjs');
const {buildDataset}=require('./lib/dataset.cjs'),{addExtras}=require('./lib/extras.cjs'),{verifyDataset}=require('./lib/verify.cjs');
const {secretFile}=require('./lib/credentials.cjs');
const command=process.argv[2]||'plan';
try{
 if(!['plan','init','seed','verify','start','frontend','backup','restore'].includes(command))throw Error('Commands: plan, init, seed, verify, start, frontend, backup, restore.');
 const {config,settings}=readConfig(__dirname);
 const ds=addExtras(buildDataset(settings));
 if(command==='plan'){
  const result=verifyDataset(ds);fs.mkdirSync(path.join(__dirname,'.local'),{recursive:true,mode:0o700});fs.writeFileSync(path.join(__dirname,'.local','plan.json'),JSON.stringify({...result,config:ds.config,targets:ds.targets},null,2),{mode:0o600});
  console.log(JSON.stringify({target:{host:settings.host,port:settings.port,database:settings.database},...result},null,2));
 }else{
  const secrets=secretFile(__dirname);
  const env={...safeEnvironment(config,settings,__dirname),JWT_SECRET:secrets.jwt,JWT_REFRESH_SECRET:secrets.refresh,DATABASE_OPERATIONS_DIR:path.join(__dirname,'.local','database-control'),SMARTSHULE_LAB_SETTINGS:JSON.stringify({...ds.config,database:settings.database,host:settings.host,port:settings.port,apiPort:settings.apiPort}),SMARTSHULE_LAB_CONFIG:JSON.stringify(config)};
  const child=spawn(process.execPath,[path.join(__dirname,'worker.cjs'),command,...process.argv.slice(3)],{cwd:path.resolve(__dirname,'..'),env,stdio:'inherit'});
  child.on('error',()=>{console.error('Lab worker could not start.');process.exitCode=1;});child.on('exit',code=>{process.exitCode=code??1;});
 }
}catch(error){console.error(`Lab aborted: ${error.message}`);process.exitCode=1;}
