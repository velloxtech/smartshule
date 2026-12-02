'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function secretFile(folder){
 const dir=path.join(folder,'.local');fs.mkdirSync(dir,{recursive:true,mode:0o700});const file=path.join(dir,'secrets.json');
 if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify({passwordKey:crypto.randomBytes(32).toString('hex'),jwt:crypto.randomBytes(48).toString('hex'),refresh:crypto.randomBytes(48).toString('hex')},null,2),{flag:'wx',mode:0o600});
 const secret=JSON.parse(fs.readFileSync(file));if(!secret.passwordKey||!secret.jwt||!secret.refresh)throw Error('Preserve the lab secrets file; it is incomplete.');return secret;
}
function passwordFor(secret,account){return 'Lab!'+crypto.createHmac('sha256',secret.passwordKey).update(account.id).digest('base64url').slice(0,24)+'9a';}
async function applyCredentials(ds,folder,Hasher){
 const secret=secretFile(folder),hasher=new Hasher(),hashPath=path.join(folder,'.local','password-hashes.json');
 const hashes=fs.existsSync(hashPath)?JSON.parse(fs.readFileSync(hashPath)):{};
 const credentials=[];for(const account of ds.accounts){const password=passwordFor(secret,account);if(!hashes[account.id]||!(await hasher.compare(password,hashes[account.id])))hashes[account.id]=await hasher.hash(password);ds.tables.users.find(u=>u.id===account.id).password_hash=hashes[account.id];credentials.push({...account,password});}
 fs.writeFileSync(hashPath,JSON.stringify(hashes,null,2),{mode:0o600});fs.writeFileSync(path.join(folder,'.local','credentials.json'),JSON.stringify({notice:'FICTIONAL LOCAL LAB ACCOUNTS ONLY. Valid after successful seeding. Never use against production.',accounts:credentials},null,2),{mode:0o600});
 return credentials;
}
module.exports={secretFile,passwordFor,applyCredentials};
