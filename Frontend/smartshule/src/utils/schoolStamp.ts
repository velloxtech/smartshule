import type jsPDF from 'jspdf';

export const SCHOOL_STAMP_SRC = '/assets/grace-seeds-school-stamp-transparent.png';
export const SCHOOL_STAMP_ASPECT = 1;
export const SCHOOL_STAMP_SCALE = 1.7;
export const SCHOOL_STAMP_ROTATION = -10;
export const SCHOOL_STAMP_OPACITY = 0.62;

export function formatSchoolStampDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+03:00` : value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi'
  }).format(date).toUpperCase();
}

export function schoolStampHTML(date?: string | Date, width = 100): string {
  const label = date ? formatSchoolStampDate(date) : '';
  const src = new URL(SCHOOL_STAMP_SRC, window.location.href).href;
  return `<div style="position:relative;display:inline-block;width:${width}px;aspect-ratio:1/1;flex-shrink:0;line-height:normal;pointer-events:none;mix-blend-mode:multiply;opacity:${SCHOOL_STAMP_OPACITY};transform:rotate(${SCHOOL_STAMP_ROTATION}deg) scale(${SCHOOL_STAMP_SCALE});transform-origin:center"><img src="${src}" alt="Grace Seeds School official stamp" style="display:block;width:100%;height:100%;object-fit:contain"/>${label ? `<span style="position:absolute;left:25%;top:44.5%;width:50%;height:7.8%;background:transparent;color:#dc1717;display:flex;align-items:center;justify-content:center;font:bold ${width * 0.064}px Arial,sans-serif;white-space:nowrap">${label}</span>` : ''}</div>`;
}

let stampImage: Promise<string> | undefined;
export async function loadSchoolStamp(): Promise<string> {
  if (!stampImage) {
    stampImage = fetch(SCHOOL_STAMP_SRC).then(response => {
      if (!response.ok) throw new Error('School stamp image could not be loaded.');
      return response.blob();
    }).then(blob => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('School stamp image could not be read.'));
      reader.readAsDataURL(blob);
    })).catch(error => { stampImage = undefined; throw error; });
  }
  return stampImage;
}

export async function drawSchoolStamp(doc: jsPDF, x: number, y: number, width: number, date?: string | Date): Promise<void> {
  const image = await loadSchoolStamp();
  drawSchoolStampImage(doc,image,x,y,width,date);
}

export function drawSchoolStampImage(doc:jsPDF,image:string,x:number,y:number,width:number,date?:string|Date):void {
  const height = width * SCHOOL_STAMP_ASPECT;
  const radians = SCHOOL_STAMP_ROTATION * Math.PI / 180;
  const a = SCHOOL_STAMP_SCALE * Math.cos(radians);
  const b = SCHOOL_STAMP_SCALE * Math.sin(radians);
  const cx = x + width / 2, cy = y + height / 2;
  doc.advancedAPI(() => {
    doc.saveGraphicsState();
    doc.setGState(doc.GState({opacity:SCHOOL_STAMP_OPACITY,'stroke-opacity':SCHOOL_STAMP_OPACITY}));
    doc.setCurrentTransformationMatrix(doc.Matrix(a, b, -b, a, cx - a * cx + b * cy, cy - b * cx - a * cy));
    doc.addImage(image, 'PNG', x, y, width, height);
    const label = date ? formatSchoolStampDate(date) : '';
    if (label) {
      doc.setTextColor(220, 23, 23);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(width * 0.064 * 72 / 25.4);
      doc.text(label, x + width * 0.5, y + height * 0.5, { align: 'center' });
    }
    doc.restoreGraphicsState();
  });
}
