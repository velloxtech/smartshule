'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {build}=require('../build-schema.cjs'),{buildDataset}=require('../lib/dataset.cjs'),{addExtras}=require('../lib/extras.cjs'),{verifyDataset}=require('../lib/verify.cjs');
const {sourceCatalog,normalizeRows,orderedTables,insertStatement,splitSql,ident}=require('../lib/sql.cjs');

test('real isolated PostgreSQL accepts all schema/fixture rows, enforces immutable history and remains idempotent',{skip:process.env.LAB_RUN_POSTGRES_OFFLINE!=='true',timeout:300000},async()=>{
 const bin=process.env.LAB_POSTGRES_BIN||'/usr/lib/postgresql/17/bin';
 const executable=name=>path.join(bin,name+(process.platform==='win32'?'.exe':''));
 if(!fs.existsSync(executable('initdb')))throw Error('Set LAB_POSTGRES_BIN to your local PostgreSQL bin directory.');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'smartshule-lab-offline-')),data=path.join(dir,'pgdata'),pwfile=path.join(dir,'pg-password');
 fs.writeFileSync(pwfile,crypto.randomBytes(32).toString('hex'),{mode:0o600});
 let step=0;
 const run=(file,args,input)=>{
  console.log('Offline validation step: '+path.basename(file));let fd;
  if(input!==undefined){const inputFile=path.join(dir,`step-${++step}.sql`);fs.writeFileSync(inputFile,input,{mode:0o600});fd=fs.openSync(inputFile,'r');}
  const result=spawnSync(file,args,{stdio:[fd??'ignore','pipe','pipe'],encoding:'utf8',maxBuffer:32*1024*1024,timeout:120000,env:{...process.env,PGDATA:'',PGOPTIONS:'',PGSERVICE:'',LC_ALL:'C'}});
  if(fd!==undefined)fs.closeSync(fd);
  const output=(result.stdout||'')+(result.stderr||'');assert.equal(result.status,0,output);assert.doesNotMatch(output,/\b(?:ERROR|FATAL|PANIC):/,output);return output;
 };
 run(executable('initdb'),['-D',data,'--auth-local=scram-sha-256','--auth-host=scram-sha-256','--username=smartshule_lab','--pwfile='+pwfile,'--no-sync','--no-locale','-E','UTF8']);
 run(executable('postgres'),['--single','-D',data,'postgres'],'CREATE DATABASE smartshule_lab_validation;\n');
 const config={dataset:'cyberlab',seed:'fixed',year:2026,learners:300,guardians:250,teachers:20,staff:10,attendanceDays:10};
 const ds=addExtras(buildDataset(config));
 require('ts-node').register({transpileOnly:true,project:path.resolve(__dirname,'../../tsconfig.json')});
 const {BcryptPasswordHasher}=require('../../src/infrastructure/services/BcryptPasswordHasher.ts');
 const passwordHash=await new BcryptPasswordHasher().hash('Temporary-offline-test-only!9');
 for(const row of ds.tables.users)row.password_hash=passwordHash;
 const schema=build().sql,catalog=sourceCatalog(schema),rows=normalizeRows(ds,catalog),tableOrder=orderedTables(rows,catalog);
 const literal=value=>"'"+value.replace(/'/g,"''")+"'";
 const dml=[];for(const table of tableOrder)for(const row of rows[table]){const stmt=insertStatement(table,row,catalog);dml.push(stmt.sql.replace('$1',literal(stmt.value))+';');}
 const oneLine=statement=>statement.replace(/^\s*--.*$/gm,'').replace(/\n/g,' ').trim();
 const sql=statements=>statements.map(oneLine).filter(Boolean).join('\n')+'\n';
 const dumps=()=>tableOrder.map(table=>`COPY (SELECT translate(encode(convert_to(COALESCE(jsonb_agg(t),'[]'::jsonb)::text,'UTF8'),'base64'),chr(10),'') FROM ${ident(table)} t) TO ${literal(path.join(dir,table+'.b64'))};`);
 run(executable('postgres'),['--single','-D',data,'smartshule_lab_validation'],sql(['BEGIN;',...splitSql(schema),...dml,...dumps(),'COMMIT;']));
 const stored=Object.fromEntries(tableOrder.map(table=>[table,JSON.parse(Buffer.from(fs.readFileSync(path.join(dir,table+'.b64'),'utf8').trim(),'base64').toString())]));
 const report=verifyDataset(ds,stored);
 assert.equal(report.tables.students,301);assert.equal(report.tables.guardians,251);assert.equal(report.tables.records_of_work,36);
 // Repeat exactly the same INSERTs: no UPDATE/DELETE/TRUNCATE and no growing balances.
 // Export to distinct files to avoid overwriting database exports during verification.
 const dumps2=tableOrder.map(table=>`COPY (SELECT translate(encode(convert_to(COALESCE(jsonb_agg(t),'[]'::jsonb)::text,'UTF8'),'base64'),chr(10),'') FROM ${ident(table)} t) TO ${literal(path.join(dir,table+'-second.b64'))};`);
 run(executable('postgres'),['--single','-D',data,'smartshule_lab_validation'],sql(['BEGIN;',...dml,...dumps2,'COMMIT;']));
 for(const table of tableOrder){const repeat=JSON.parse(Buffer.from(fs.readFileSync(path.join(dir,table+'-second.b64'),'utf8').trim(),'base64').toString());assert.equal(repeat.length,stored[table].length,`${table}: repeat count`);}
 const failFile=path.join(dir,'immutable-test.sql');fs.writeFileSync(failFile,"UPDATE document_serial_registry SET content_hash='tampered';\n");const failFd=fs.openSync(failFile,'r');
 const fail=spawnSync(executable('postgres'),['--single','-D',data,'smartshule_lab_validation'],{stdio:[failFd,'pipe','pipe'],encoding:'utf8'});fs.closeSync(failFd);
 assert.match((fail.stdout||'')+(fail.stderr||''),/Document serial records are permanent/);
 fs.mkdirSync(path.resolve(__dirname,'../.local'),{recursive:true,mode:0o700});
 fs.writeFileSync(path.resolve(__dirname,'../.local/offline-postgres-verification.json'),JSON.stringify({mode:'Isolated PostgreSQL single-user; Prisma connection not exercised',directory:dir,...report},null,2),{mode:0o600});
 console.log(`Real PostgreSQL fixture verification passed. Isolated validation files retained at ${dir}`);
});
