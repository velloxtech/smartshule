'use strict';
const path=require('node:path'),{spawnSync}=require('node:child_process');
try{
 const {readConfig,safeEnvironment}=require('./lib/safety.cjs');const {config,settings}=readConfig(__dirname);
 let cli;try{cli=require.resolve('prisma/build/index.js');}catch{throw Error('Run npm install in lab-seed first.');}
 const result=spawnSync(process.execPath,[cli,'generate','--schema',path.join(__dirname,'prisma/schema.prisma')],{cwd:__dirname,env:safeEnvironment(config,settings,__dirname),stdio:'inherit'});process.exitCode=result.status??1;
}catch(error){console.error('Lab client generation aborted: '+error.message);process.exitCode=1;}
