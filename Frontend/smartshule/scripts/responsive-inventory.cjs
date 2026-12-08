// Source inventory, not evidence that a rendered layout passed.
const fs=require('node:fs'),path=require('node:path');
const ts=require('typescript'),esbuild=require('esbuild');
const root=path.resolve(__dirname,'..'),repo=path.resolve(root,'../..');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const bundle=esbuild.buildSync({entryPoints:[path.join(root,'src/utils/rbac.ts')],bundle:true,platform:'node',format:'cjs',write:false});
const mod={exports:{}};new Function('module','exports','require',bundle.outputFiles[0].text)(mod,mod.exports,require);
const roles=['SUPER_ADMIN','ADMIN','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER','ADMISSIONS','BURSAR','ACCOUNTANT','TEACHER','CURRICULUM_TEACHER','PARENT','GUARDIAN','STUDENT'];
const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');
const direct=[...app.matchAll(/currentTab\s*===\s*['"]([^'"]+)['"]/g)].map(m=>m[1]);
const appAst=ts.createSourceFile('App.tsx',app,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const routeArrays=node=>{if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&node.expression.name.text==='includes'&&node.arguments.some(a=>a.getText(appAst)==='currentTab')&&ts.isArrayLiteralExpression(node.expression.expression)){for(const e of node.expression.expression.elements)if(ts.isStringLiteral(e))direct.push(e.text);}ts.forEachChild(node,routeArrays);};routeArrays(appAst);
const nav=mod.exports.ALL_NAV_MODULES.flatMap(m=>m.items.map(item=>({...item,module:m.label||m.title||m.id})));
const tabs=[...new Set([...direct,...nav.map(n=>n.id)])].sort();
const files=walk(path.join(root,'src')).filter(f=>/\.(tsx|css)$/.test(f));
const components=files.map(file=>{
 const content=fs.readFileSync(file,'utf8'),source=ts.createSourceFile(file,content,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),tables=[];
 const visit=node=>{if(ts.isJsxElement(node)&&node.openingElement.tagName.getText(source)==='table'){
  let parent=node.parent,scroll=false;for(let i=0;i<6&&parent;i++,parent=parent.parent)if(/overflow-x-auto|ui-table-scroll|ResponsiveTable/.test(parent.getText(source).slice(0,600)))scroll=true;
  tables.push({line:source.getLineAndCharacterOfPosition(node.pos).line+1,scrollAncestor:scroll,minimumWidth:/min-w-|minWidth/.test(node.openingElement.getText(source))});
 }ts.forEachChild(node,visit);};if(file.endsWith('.tsx'))visit(source);
 return {file:path.relative(repo,file),tables,breakAll:(content.match(/break-all/g)||[]).length,fixedWidths:(content.match(/\bw-\[\d+px\]|\bmin-w-\[\d+px\]/g)||[])};
});
const result={roles,routes:tabs.map(tab=>({tab,module:nav.find(n=>n.id===tab)?.module||'App route / alias',label:nav.find(n=>n.id===tab)?.label||tab,inApp:direct.includes(tab),inNavigation:nav.some(n=>n.id===tab),roles:roles.filter(role=>mod.exports.isTabPermitted(tab,role))})),components,notes:['Non-teaching staff is a staff directory category, not a separate UserRole or portal.','Director maps to ADMIN; bursar and accountant and parent and guardian have explicit aliases.','Several documents linked in AI_CONTEXT/INDEX.md are absent; routing and source are authoritative.']};
const output=path.resolve(process.argv[2]||path.join(repo,'docs/audits/responsive-inventory.json'));
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log(`${result.routes.length} route IDs, ${roles.length} implemented roles, ${components.length} source files, ${components.reduce((n,c)=>n+c.tables.length,0)} tables: ${output}`);
