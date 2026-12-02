'use strict';
// Running node:test files directly also works in restricted environments where
// Node's worker-isolated test reporter cannot relay individual test results.
const {spawnSync}=require('node:child_process');const path=require('node:path');
for(const file of ['safety.test.cjs','dataset.test.cjs','architecture.test.cjs']){
 const result=spawnSync(process.execPath,[path.join(__dirname,file)],{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);
}
