// Static JSX/Tailwind audit. Resolves literal class variants and shared button styles.
// Runtime styling, opacity, dark-mode overrides, inherited component props and actual focus
// visibility still require a browser check; unresolved states are included in --json output.
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const ts = require(path.resolve(root, '../../node_modules/typescript'));
const variables = {};
for (const filename of [path.join(root, 'node_modules/tailwindcss/theme.css'), path.join(root, 'src/index.css')]) {
  for (const match of fs.readFileSync(filename, 'utf8').matchAll(/--color-([\w-]+)\s*:\s*([^;]+);/g)) variables[match[1]] = match[2].trim();
}
function color(value) {
  if (value === 'white') return [1,1,1,1];
  if (value === 'black') return [0,0,0,1];
  if (value === 'transparent') return [0,0,0,0];
  if (value?.startsWith('var(')) return color(variables[value.slice(12, -1)]);
  if (value?.startsWith('#')) {
    let hex = value.slice(1); if ([3,4].includes(hex.length)) hex = [...hex].map(x=>x+x).join('');
    if (![6,8].includes(hex.length)) return null;
    return [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255).concat(hex.length===8?parseInt(hex.slice(6),16)/255:1);
  }
  if (value?.startsWith('oklch(')) {
    const values = value.slice(6,-1).split(/[\s/]+/).map(x => x.endsWith('%') ? Number(x.slice(0,-1))/100 : Number(x));
    const [L,C,h] = values, a=C*Math.cos(h*Math.PI/180), b=C*Math.sin(h*Math.PI/180);
    const l=(L+.3963377774*a+.2158037573*b)**3, m=(L-.1055613458*a-.0638541728*b)**3, s=(L-.0894841775*a-1.291485548*b)**3;
    return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(x=>Math.max(0,Math.min(1,x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055))).concat(values[3]??1);
  }
  if (value?.startsWith('rgb')) { const numbers = value.match(/[\d.]+/g)?.map(Number); return numbers?.length>=3 ? numbers.slice(0,3).map(x=>x/255).concat(numbers[3]??1) : null; }
  return null;
}
function tokenColor(token, prefix) {
  if (!token.startsWith(prefix)) return null;
  const raw = token.slice(prefix.length), match=raw.match(/^(\[[^\]]+\]|[\w-]+)(?:\/(\d+(?:\.\d+)?))?$/);
  if (!match) return null;
  const name=match[1], result=color(name.startsWith('[')?name.slice(1,-1):variables[name]||name);
  return result ? [result[0],result[1],result[2],result[3]*(match[2]?Number(match[2])/100:1)] : null;
}
const composite=(fg,bg)=>fg.slice(0,3).map((x,i)=>x*fg[3]+bg[i]*(1-fg[3])).concat(1);
const luminance=c=>c.slice(0,3).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
const contrast=(fg,bg)=>{const a=luminance(composite(fg,bg)),b=luminance(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
function splitVariant(token) { let depth=0,cut=-1; for(let i=0;i<token.length;i++){if(token[i]==='[')depth++;if(token[i]===']')depth--;if(token[i]===':'&&!depth)cut=i;} return cut<0?['',token]:[token.slice(0,cut),token.slice(cut+1)]; }
const componentStyles = [...fs.readFileSync(path.join(root,'src/index.css'),'utf8').matchAll(/\.(ui-button[\w-]*)\s*\{\s*@apply\s+([^;]+);/g)].map(match=>[match[1],match[2]]);
function classState(classes, state, parent) {
  const selected = classes.trim().split(/\s+/);
  classes = componentStyles.filter(([name])=>selected.includes(name)).map(([,style])=>style).join(' ')+' '+classes;
  let bg=classes.includes('__dynamic_class__')?null:parent.bg, fg=classes.includes('__dynamic_class__')?null:parent.fg, ownBg=false, ownFg=false;
  const gradient = classes.includes('bg-gradient') || classes.includes('bg-linear');
  const stops = [];
  if(gradient)bg=null;
  const modes=state==='disabled:hover'?['','hover','disabled','disabled:hover']:state==='focus-visible'?['','focus','focus-visible']:['',state];
  for(const mode of modes) {
    if(!mode&&state==='') { /* one base pass below */ }
    for(const token of classes.trim().split(/\s+/)) {
      const [variant,utility]=splitVariant(token); if(variant!==mode)continue;
      const background=tokenColor(utility,'bg-'),foreground=tokenColor(utility,'text-');
      if(gradient){for(const prefix of ['from-','via-','to-']){const stop=tokenColor(utility,prefix);if(stop)stops.push(stop);}}
      if(background){bg=background[3]===1?background:parent.bg?composite(background,parent.bg):null;ownBg=true;}
      if(foreground){fg=foreground;ownFg=true;}
    }
    if(state==='')break;
  }
  if(gradient&&stops.length)bg=fg?stops.reduce((a,b)=>contrast(fg,a)<contrast(fg,b)?a:b):stops[0];
  return {bg,fg,ownBg,ownFg};
}
function attr(node,name) { return node.attributes.properties.find(p=>ts.isJsxAttribute(p)&&p.name.getText()===name); }
function alternatives(node) {
  if(!node)return [''];
  if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))return [node.text];
  if(ts.isJsxExpression(node))return alternatives(node.expression);
  if(ts.isParenthesizedExpression(node))return alternatives(node.expression);
  if(ts.isConditionalExpression(node))return [...alternatives(node.whenTrue),...alternatives(node.whenFalse)];
  if(ts.isTemplateExpression(node)){
    let results=[node.head.text];
    for(const span of node.templateSpans)results=results.flatMap(prefix=>alternatives(span.expression).map(value=>prefix+value+span.literal.text)).slice(0,64);
    return results;
  }
  if(ts.isBinaryExpression(node)&&node.operatorToken.kind===ts.SyntaxKind.AmpersandAmpersandToken)return ['',...alternatives(node.right)];
  return ['__dynamic_class__'];
}
function iconInfo(element,source) {
  let label='',dynamic=false; const icons=[];
  function walk(node,inIcon=false) {
    if(ts.isParenthesizedExpression(node)){walk(node.expression,inIcon);return;}
    if(ts.isStringLiteral(node)||ts.isNumericLiteral(node)){if(!inIcon)label+=' '+node.text;else icons.push(node.text);return;}
    if(ts.isJsxFragment(node)){for(const child of node.children)walk(child,inIcon);return;}
    if(ts.isJsxText(node)){if(!inIcon)label+=' '+node.text.trim();else if(node.text.trim())icons.push(node.text.trim());return;}
    if(ts.isConditionalExpression(node)){walk(node.whenTrue,inIcon);walk(node.whenFalse,inIcon);return;}
    if(ts.isJsxElement(node)){
      const name=node.openingElement.tagName.getText(source),classes=alternatives(attr(node.openingElement,'className')?.initializer).join(' ');
      if(name!=='span'&&!/^[a-z]/.test(name)&&!inIcon)icons.push(name);
      for(const child of node.children)walk(child,inIcon||classes.includes('material-symbols'));
      return;
    }
    if(ts.isJsxSelfClosingElement(node)){const name=node.tagName.getText(source);if(!/^[a-z]/.test(name))icons.push(name);return;}
    if(ts.isJsxExpression(node)&&node.expression){
      const e=node.expression;
      if(ts.isStringLiteral(e)||ts.isNumericLiteral(e)){if(!inIcon)label+=' '+e.text;return;}
      if(ts.isConditionalExpression(e)){walk(e.whenTrue,inIcon);walk(e.whenFalse,inIcon);return;}
      if(ts.isJsxElement(e)||ts.isJsxSelfClosingElement(e)){walk(e,inIcon);return;}
      dynamic=true;
    }
  }
  if(ts.isJsxElement(element))for(const child of element.children)walk(child);
  return {label:label.trim().replace(/\s+/g,' '),dynamic,icons:[...new Set(icons)]};
}
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(path.join(dir,entry.name)):/\.tsx$/.test(entry.name)?[path.join(dir,entry.name)]:[]);}
function audit() {
const issues=[],unlabelled=[],generic=[],runtimeReview=[],unresolvedStates=[];let buttons=0,checked=0,ambiguous=0;
for(const filename of files(path.join(root,'src'))) {
  const content=fs.readFileSync(filename,'utf8'),source=ts.createSourceFile(filename,content,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  function visit(node,parent={bg:null,fg:null}) {
    if(ts.isJsxElement(node)||ts.isJsxSelfClosingElement(node)){
      const opening=ts.isJsxElement(node)?node.openingElement:node,classes=alternatives(attr(opening,'className')?.initializer),tag=opening.tagName.getText(source);
      const states=classes.map(value=>classState(value,'',parent));
      const context=states.length===1?states[0]:{bg:null,fg:null};
      if(tag==='button'||(tag==='a'&&classes.some(c=>/rounded|ui-button/.test(c)))){
        buttons++; const info=iconInfo(node,source),line=source.getLineAndCharacterOfPosition(opening.getStart(source)).line+1;
        const location={file:path.relative(root,filename),line,start:opening.getStart(source),label:info.label,icons:info.icons};
        if(!attr(opening,'aria-label')&&!attr(opening,'aria-labelledby')&&!attr(opening,'title')&&!info.label&&!info.dynamic)unlabelled.push(location);
        if(/^(?:save|submit|confirm|yes|proceed|continue|ok)$/i.test(info.label))generic.push(location);
        let evaluated=false;
        for(const variant of classes){
          for(const state of ['', 'hover', 'focus', 'focus-visible', 'active', ...(attr(opening,'disabled')?['disabled','disabled:hover']:[])]){
            const appearance=classState(variant,state,parent);if(!info.label&&!info.dynamic&&!info.icons.length)continue;
            if(!appearance.bg||!appearance.fg){unresolvedStates.push({...location,state:state||'normal',classes:variant});continue;}
            if(!appearance.ownFg&&ts.isJsxElement(node)&&node.children.some(child=>ts.isJsxElement(child)&&alternatives(attr(child.openingElement,'className')?.initializer).some(value=>value.split(/\s+/).some(token=>tokenColor(token,'text-')))))continue;
            evaluated=true;const ratio=contrast(appearance.fg,appearance.bg),minimum=info.label||info.dynamic?4.5:3;
            if(ratio<minimum-.02)issues.push({...location,state:state||'normal',ratio:Number(ratio.toFixed(2)),minimum,classes:variant,explicit:appearance.ownBg&&appearance.ownFg});
          }
        }
        if(evaluated)checked++;else { ambiguous++; runtimeReview.push({...location,classes}); }
      }
      if(ts.isJsxElement(node))for(const child of node.children)visit(child,context);
      return;
    }
    ts.forEachChild(node,child=>visit(child,parent));
  }
  visit(source);
}
return {buttons,checked,ambiguous,issues,unlabelled,generic,runtimeReview,unresolvedStates};
}
if (require.main === module) {
  const result = audit();
  if(process.argv.includes('--json')) process.stdout.write(JSON.stringify(result,null,2));
  else {
    console.log(JSON.stringify({buttons:result.buttons,checked:result.checked,runtimeDependent:result.ambiguous,contrastIssues:result.issues.length,unlabelled:result.unlabelled.length,genericLabels:result.generic.length}));
    for(const issue of result.issues) console.log(`${issue.file}:${issue.line} ${issue.state} ${issue.ratio}:1 ${issue.label||issue.icons.join(',')}`);
  }
  if(process.argv.includes('--check') && (result.issues.length || result.unlabelled.length)) process.exitCode=1;
}
module.exports={audit,contrast,color,tokenColor,classState};
