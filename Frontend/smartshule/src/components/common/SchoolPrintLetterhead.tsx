import React,{useEffect,useRef,useState} from 'react';
import {apiService} from '../../services/api';
import {SchoolDocumentHeader,DocumentSchool} from '../curriculum/SchoolDocumentHeader';
/** Supply the school letterhead to older page-print flows without duplicating existing document headers. */
export function SchoolPrintLetterhead({scope}:{scope?:string}){
  const [school,setSchool]=useState<DocumentSchool|null>(null);
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    let active=true;setSchool(null);
    apiService.getSchool().then(result=>{if(active&&result.success&&result.data)setSchool(result.data);}).catch(()=>{});
    return()=>{active=false;};
  },[scope]);
  useEffect(()=>{
    if(!school?.name)return;
    const printable=(element:Element)=>{
      for(let node:Element|null=element;node&&node!==document.body;node=node.parentElement){
        if(node.matches('aside,nav,.no-print,.print\\:hidden,[hidden]'))return false;
        if((node as HTMLElement).style.display==='none')return false;
        if(node.classList.contains('hidden')&&!['print:block','print:flex','print:grid'].some(name=>node!.classList.contains(name)))return false;
      }return true;
    };
    const before=()=>{
      if(!root.current)return;
      const name=school.name!.trim().toUpperCase().replace(/\s+/g,' ');
      const existing=[...document.querySelectorAll('[data-school-letterhead],h1,h2,h3,p,div')].some(element=>{
        if(root.current!.contains(element)||!printable(element))return false;
        if(element.hasAttribute('data-school-letterhead'))return true;
        return element.children.length===0&&element.textContent?.trim().toUpperCase().replace(/\s+/g,' ')===name&&(element.matches('h1,h2,h3')||Boolean(element.closest('header,.text-center')));
      });
      root.current.dataset.required=existing?'false':'true';
    };
    const after=()=>{if(root.current)root.current.dataset.required='false';};
    window.addEventListener('beforeprint',before);window.addEventListener('afterprint',after);
    return()=>{window.removeEventListener('beforeprint',before);window.removeEventListener('afterprint',after);};
  },[school]);
  return school?<div ref={root} className="school-print-letterhead" data-required="false"><SchoolDocumentHeader school={school} title=""/></div>:null;
}
