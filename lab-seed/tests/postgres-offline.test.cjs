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
 const addressOutput=run(executable('postgres'),['--single','-D',data,'postgres'],"SELECT '127.0.0.1'::inet::text AS raw_address, host('127.0.0.1'::inet) AS host_address, '::1'::inet::text AS raw_ipv6, host('::1'::inet) AS host_ipv6;\n");
 assert.match(addressOutput,/127\.0\.0\.1\/32/);
 assert.match(addressOutput,/::1\/128/);
 assert.match(addressOutput,/host_address = "127\.0\.0\.1"/);
 assert.match(addressOutput,/host_ipv6 = "::1"/);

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

 // Persist support history across independent PostgreSQL processes and reject a
 // stale compare-and-swap update. This uses only this disposable test cluster.
 const learner=ds.tables.students[0],area=ds.tables.learning_areas.find(a=>a.school_id===learner.school_id);
 const support={id:'offline-support-record',scope:{schoolId:learner.school_id,studentId:learner.id,academicYearId:ds.targets.year,termId:ds.targets.term,learningAreaId:area.id},revision:1,entries:[{id:'first',baselineEvidence:'Original evidence'}]};
 const later={...support,revision:2,entries:[...support.entries,{id:'second',progressEvidence:'Follow-up evidence'}]};
 run(executable('postgres'),['--single','-D',data,'smartshule_lab_validation'],sql([
  `INSERT INTO learner_support_cases(id,school_id,student_id,academic_year_id,term_id,learning_area_id,revision,body) VALUES('offline-support-record',${literal(learner.school_id)},${literal(learner.id)},${literal(ds.targets.year)},${literal(ds.targets.term)},${literal(area.id)},1,${literal(JSON.stringify(support))}::jsonb);`,
  `UPDATE learner_support_cases SET revision=2,body=${literal(JSON.stringify(later))}::jsonb WHERE id='offline-support-record' AND revision=1;`,
  `UPDATE learner_support_cases SET revision=99 WHERE id='offline-support-record' AND revision=1;`,
 ]));
 const supportOutput=run(executable('postgres'),['--single','-D',data,'smartshule_lab_validation'],"SELECT revision AS support_revision, jsonb_array_length(body->'entries') AS session_count, body->'entries'->0->>'baselineEvidence' AS baseline FROM learner_support_cases WHERE id='offline-support-record';\n");
 assert.match(supportOutput,/support_revision = "2"/);assert.match(supportOutput,/session_count = "2"/);assert.match(supportOutput,/baseline = "Original evidence"/);
 // Stand-alone PostgreSQL bypasses RLS, including after SET ROLE. Verify the
 // configuration here; enforcement must also be checked on a normal lab server.
 const privacyOutput=run(executable('postgres'),['--single','-D',data,'smartshule_lab_validation'],"SELECT relrowsecurity AS rls_enabled, (SELECT count(*) FROM pg_policy p WHERE p.polrelid=c.oid) AS policy_count FROM pg_class c WHERE relname='learner_support_cases';\n");
 assert.match(privacyOutput,/rls_enabled = "t"/);assert.match(privacyOutput,/policy_count = "0"/);

 const failFile=path.join(dir,'immutable-test.sql');fs.writeFileSync(failFile,"UPDATE document_serial_registry SET content_hash='tampered';\n");const failFd=fs.openSync(failFile,'r');
 const fail=spawnSync(executable('postgres'),['--single','-D',data,'smartshule_lab_validation'],{stdio:[failFd,'pipe','pipe'],encoding:'utf8'});fs.closeSync(failFd);
 assert.match((fail.stdout||'')+(fail.stderr||''),/Document serial records are permanent/);
 fs.mkdirSync(path.resolve(__dirname,'../.local'),{recursive:true,mode:0o700});
 fs.writeFileSync(path.resolve(__dirname,'../.local/offline-postgres-verification.json'),JSON.stringify({mode:'Isolated PostgreSQL single-user; Prisma connection not exercised',directory:dir,...report},null,2),{mode:0o600});
 console.log(`Real PostgreSQL fixture verification passed. Isolated validation files retained at ${dir}`);
});
