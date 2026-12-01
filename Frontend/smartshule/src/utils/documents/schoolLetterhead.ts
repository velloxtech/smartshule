import type {DocumentSchool} from '../../components/curriculum/SchoolDocumentHeader';
const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
export function schoolLetterheadHTML(school:DocumentSchool){
  if(!school.name?.trim())throw new Error('Configure the school name before generating documents.');
  const logo=school.logoDataUrl||school.logoUrl;
  const contact=[school.phone&&`Tel: ${school.phone}`,school.email&&`Email: ${school.email}`,school.website].filter(Boolean).join(' | ');
  return `<header data-school-letterhead style="display:flex;align-items:center;gap:18px;border-bottom:2px solid #791329;padding:0 0 14px;margin-bottom:18px;break-inside:avoid;page-break-inside:avoid">${logo?`<img src="${escape(logo)}" alt="School logo" style="width:76px;height:76px;object-fit:contain;flex-shrink:0"/>`:''}<div><h1 style="margin:0 0 5px;font:700 21px Arial,sans-serif;color:#791329;text-transform:uppercase">${escape(school.name)}</h1>${[school.address,contact,school.motto].filter(Boolean).map(line=>`<p style="margin:4px 0;font:11px Arial,sans-serif;color:#222">${escape(line)}</p>`).join('')}</div></header>`;
}
export function schoolCSVHeading(school:DocumentSchool){
  if(!school.name?.trim())throw new Error('Configure the school name before generating documents.');
  const cell=(value:string)=>'"'+(/^[=+@-]/.test(value.trimStart())?"'":'')+value.replace(/"/g,'""')+'"';
  return [['School',school.name],['Address',school.address],['Telephone',school.phone],['Email',school.email],['Motto',school.motto]].filter(([,value])=>Boolean(value)).map(row=>row.map(value=>cell(value!)).join(',')).join('\r\n')+'\r\n\r\n';
}
