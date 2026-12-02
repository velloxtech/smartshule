'use strict';
const ident=value=>{if(!/^[a-z_][a-z0-9_]*$/.test(value))throw Error('Unsafe SQL identifier.');return `"${value}"`;};
function splitSql(source){
 const result=[];let start=0,quote='',dollar='',line=false,block=false;
 for(let i=0;i<source.length;i++){
  const c=source[i],next=source[i+1];
  if(line){if(c==='\n')line=false;continue;}
  if(block){if(c==='*'&&next==='/'){block=false;i++;}continue;}
  if(dollar){if(source.startsWith(dollar,i)){i+=dollar.length-1;dollar='';}continue;}
  if(quote){if(c===quote){if(next===quote)i++;else quote='';}continue;}
  if(c==='-'&&next==='-'){line=true;i++;continue;}if(c==='/'&&next==='*'){block=true;i++;continue;}
  if(c==="'"||c==='"'){quote=c;continue;}
  if(c==='$'){const match=source.slice(i).match(/^\$[A-Za-z_0-9]*\$/);if(match){dollar=match[0];i+=dollar.length-1;continue;}}
  if(c===';'){const sql=source.slice(start,i+1).trim();if(sql)result.push(sql);start=i+1;}
 }
 const tail=source.slice(start).trim();if(tail&&!/^--[^\n]*$/.test(tail))result.push(tail);return result;
}
function definitions(text){let depth=0,quote=false,start=0;const chunks=[];for(let i=0;i<text.length;i++){const c=text[i];if(c==="'"){if(quote&&text[i+1]==="'"){i++;continue;}quote=!quote;}if(quote)continue;if(c==='(')depth++;if(c===')')depth--;if(c===','&&depth===0){chunks.push(text.slice(start,i));start=i+1;}}chunks.push(text.slice(start));return chunks;}
function sourceCatalog(sql){
 const catalog={};
 for(const match of sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+(?:public\.)?(\w+)\s*\(([\s\S]*?)\);/gi)){
  const table=match[1].toLowerCase(),columns={};
  for(const def of definitions(match[2])){const m=def.trim().match(/^(\w+)\s+(.+)$/s);if(!m||/^(CONSTRAINT|UNIQUE|CHECK|FOREIGN|PRIMARY)$/i.test(m[1]))continue;columns[m[1].toLowerCase()]={definition:m[2],required:/NOT NULL|PRIMARY KEY/i.test(m[2])&&!/DEFAULT/i.test(m[2]),primary:/PRIMARY KEY/i.test(m[2])};}
  catalog[table]=columns;
 }
 for(const match of sql.matchAll(/ALTER TABLE\s+(?:public\.)?(\w+)\s+ADD COLUMN IF NOT EXISTS\s+(\w+)\s+([^;]+);/gi)){const table=match[1].toLowerCase();if(catalog[table]&&!catalog[table][match[2]])catalog[table][match[2]]={definition:match[3],required:/NOT NULL/i.test(match[3])&&!/DEFAULT/i.test(match[3])};}
 return catalog;
}
function normalizeRows(dataset,catalog){
 const result={};for(const [table,rows] of Object.entries(dataset.tables)){
  const columns=catalog[table];if(!columns)throw Error(`Implemented table ${table} is missing. Initialize an empty lab database with the checked-in schema.`);
  result[table]=rows.map(row=>{
   const copy={...row};if(!columns.created_at)delete copy.created_at;
   if(columns.updated_at&&!copy.updated_at)copy.updated_at=dataset.stamp;
   for(const key of Object.keys(copy))if(!columns[key])throw Error(`Fixture ${table}.${key} does not match the application schema.`);
   for(const [key,col] of Object.entries(columns))if(col.required&&(copy[key]===undefined||copy[key]===null))throw Error(`Fixture ${table}.${key} is required.`);
   return copy;
  });
 }return result;
}
function insertStatement(table,row,catalog){
 ident(table);
 const names=Object.keys(row),columns=names.map(ident).join(','),primary=Object.keys(catalog[table]).find(key=>catalog[table][key].primary)||'id';
 return {sql:`INSERT INTO ${ident(table)} (${columns}) SELECT ${columns} FROM jsonb_populate_record(NULL::${ident(table)}, $1::jsonb) ON CONFLICT (${ident(primary)}) DO NOTHING`,value:JSON.stringify(row)};
}
function orderedTables(rows,catalog){
 const result=[],pending=new Set(Object.keys(rows));
 while(pending.size){let changed=false;for(const table of pending){const references=Object.values(catalog[table]).flatMap(c=>[...c.definition.matchAll(/REFERENCES\s+(\w+)/gi)].map(m=>m[1].toLowerCase()));if(references.every(ref=>ref===table||!pending.has(ref))){result.push(table);pending.delete(table);changed=true;}}if(!changed)throw Error('Fixture table references contain a cycle.');}return result;
}
module.exports={ident,splitSql,sourceCatalog,normalizeRows,insertStatement,orderedTables};
