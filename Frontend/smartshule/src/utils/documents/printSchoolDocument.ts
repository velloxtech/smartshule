import {captureApiRequestScope} from '../../services/api';
import {loadDocumentSchool} from '../../components/curriculum/SchoolDocumentHeader';
import {printHTMLDocument,runDocumentOutput} from './reportOutput';
import {schoolLetterheadHTML} from './schoolLetterhead';
const visible=(element:Element)=>{const bounds=element.getBoundingClientRect();return bounds.width>0&&bounds.height>0&&getComputedStyle(element).visibility!=='hidden';};
/** Choose the open document or dialog instead of also printing the page behind it. */
export function selectPrintedDocument():HTMLElement {
  for(const selector of ['[data-print-document]','#smartshule-receipt-print','[aria-label="Selected report card"]','[role="dialog"]','.fixed.inset-0']){
    const candidates=[...document.querySelectorAll<HTMLElement>(selector)].filter(visible);
    if(candidates.length){const last=candidates[candidates.length-1];return selector==='.fixed.inset-0'?(last.firstElementChild as HTMLElement||last):last;}
  }
  return [...document.querySelectorAll<HTMLElement>('main')].filter(visible).at(-1)||document.body;
}
export function containsSchoolHeading(root:HTMLElement,schoolName:string){
  const printable=(element:Element)=>{
    for(let node:Element|null=element;node;node=node.parentElement){
      if(node.hasAttribute('hidden')||node.classList.contains('no-print')||node.classList.contains('print:hidden')||(node as HTMLElement).style.display==='none')return false;
      if(node.classList.contains('hidden')&&!['print:block','print:flex','print:grid'].some(name=>node!.classList.contains(name)))return false;
      if(node===root)break;
    }return true;
  };
  const name=schoolName.trim().toUpperCase().replace(/\s+/g,' ');
  return [root,...root.querySelectorAll('[data-school-letterhead],h1,h2,h3,p,div')].some(element=>{
    if(!printable(element))return false;
    if(element.hasAttribute('data-school-letterhead'))return true;
    return element.children.length===0&&element.textContent?.trim().toUpperCase().replace(/\s+/g,' ')===name&&(element.matches('h1,h2,h3')||Boolean(element.closest('header,.text-center')));
  });
}
export async function printSchoolDocument(target?:HTMLElement,title?:string){
  // Capture the selected document before waiting for school details so navigation cannot
  // replace a receipt or certificate with a different page midway through preparation.
  const currentScope=captureApiRequestScope();
  const source=target||selectPrintedDocument(),copy=source.cloneNode(true) as HTMLElement;
  const documentTitle=title||source.querySelector('h1,h2,h3')?.textContent?.trim()||'School Document';
    const originalControls=[...source.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>('input,select,textarea')];
    [...copy.querySelectorAll('input,select,textarea')].forEach((node,index)=>{
      const control=originalControls[index];if(!control)return;
      if(control instanceof HTMLInputElement&&['hidden','password','file'].includes(control.type)){node.remove();return;}
      const text=document.createElement('span');
      text.textContent=control instanceof HTMLInputElement&&['checkbox','radio'].includes(control.type)?(control.checked?'☑':'☐'):control instanceof HTMLSelectElement?[...control.selectedOptions].map(option=>option.text).join(', '):control.value;
      node.replaceWith(text);
    });
    const copiedCanvases=[...copy.querySelectorAll('canvas')];
    [...source.querySelectorAll('canvas')].forEach((canvas,index)=>{try{const image=document.createElement('img');image.src=canvas.toDataURL();image.style.cssText=canvas.style.cssText;image.width=canvas.width;image.height=canvas.height;copiedCanvases[index]?.replaceWith(image);}catch{}});
  try{return await runDocumentOutput(async()=>{
    const {apiService}=await import('../../services/api');
    const response=await apiService.getSchool();
    if(!response.success||!response.data?.name)throw new Error('School letterhead details could not be loaded. Please reload and try printing again.');
    if(!currentScope())return;
    const school=await loadDocumentSchool(response.data);
    if(!currentScope())return;
    if(!school)throw new Error('The school letterhead is unavailable.');
    copy.querySelectorAll('button,script,iframe,nav,aside,.no-print,.print-hidden,.print\\:hidden').forEach(node=>node.remove());
    copy.querySelectorAll('.school-print-letterhead').forEach(node=>node.remove());
    // Nested modal bodies and ledgers retain Tailwind height/overflow limits when cloned.
    // Release their scroll viewports so all rows and paragraphs can paginate.
    for(const element of [copy,...copy.querySelectorAll<HTMLElement>('*')]){
      if([...element.classList].some(name=>/^(?:[a-z0-9]+:)*(?:overflow(?:-[xy])?-(?:auto|scroll|hidden)|max-h-)/.test(name))||element.style.maxHeight||['auto','scroll','hidden'].includes(element.style.overflowY)||['auto','scroll','hidden'].includes(element.style.overflow)){
        element.style.setProperty('max-height','none','important');
        element.style.setProperty('height','auto','important');
        element.style.setProperty('overflow','visible','important');
      }
    }
    copy.setAttribute('data-print-document-root','true');
    const styles=[...document.querySelectorAll('style,link[rel="stylesheet"]')].map(node=>node.outerHTML).join('');
    const head=containsSchoolHeading(copy,school.name!)?'':schoolLetterheadHTML(school);
    const escape=(text:string)=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
    await printHTMLDocument(`<!doctype html><html><head><meta charset="utf-8"><title>${escape(school.name!+' - '+documentTitle)}</title>${styles}<style>@page{margin:12mm}html,body{margin:0!important;padding:0!important;background:#fff!important;color:#111!important;font-family:Arial,sans-serif}body{display:block!important}[data-print-document-root]{position:static!important;display:block!important;width:100%!important;max-width:none!important;max-height:none!important;height:auto!important;min-height:0!important;overflow:visible!important;margin:0!important;box-shadow:none!important}header{break-inside:avoid}.fixed,.sticky{position:static!important;max-height:none!important;overflow:visible!important}.school-print-letterhead{display:none!important}button,nav,aside,.no-print,.print-hidden{display:none!important}table{max-width:100%;border-collapse:collapse}thead{display:table-header-group}tr{break-inside:avoid}</style></head><body>${head}${copy.outerHTML}</body></html>`);
  });}catch(error:any){window.alert(error.message||'The school document could not be prepared for printing.');return false;}
}
