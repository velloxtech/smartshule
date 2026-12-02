'use strict';
// Creates local-only configuration/accounts. It does not connect to a database.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {validateConfig}=require('./lib/safety.cjs'),{buildDataset}=require('./lib/dataset.cjs'),{addExtras}=require('./lib/extras.cjs'),{applyCredentials}=require('./lib/credentials.cjs');
async function setup(){
 const file=path.join(__dirname,'.env');
 const text=fs.existsSync(file)?fs.readFileSync(file,'utf8'):fs.readFileSync(path.join(__dirname,'.env.example'),'utf8').replace('CHANGE_ME',crypto.randomBytes(24).toString('base64url'));
 const config=require('dotenv').parse(text),settings=validateConfig(config,process.env);
 if(!fs.existsSync(file))fs.writeFileSync(file,text,{flag:'wx',mode:0o600});
 const ds=addExtras(buildDataset(settings));
 require('ts-node').register({transpileOnly:true,project:path.resolve(__dirname,'../tsconfig.json')});
 const {BcryptPasswordHasher}=require('../src/infrastructure/services/BcryptPasswordHasher.ts');
 await applyCredentials(ds,__dirname,BcryptPasswordHasher);
 console.log(`Prepared ${ds.accounts.length} private fictional account credentials. They become usable after successful local lab seeding.`);
 console.log('Files: lab-seed/.env, lab-seed/.local/credentials.json, lab-seed/.local/secrets.json. No database connection was made.');
}
setup().catch(error=>{console.error('Lab setup aborted: '+String(error.message).replace(/postgres(?:ql)?:\/\/[^\s"']+/gi,'[database URL withheld]'));process.exitCode=1;});
