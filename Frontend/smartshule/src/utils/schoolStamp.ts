import type jsPDF from 'jspdf';

export const SCHOOL_STAMP_SRC = '/assets/grace-seeds-school-stamp-rectangular.png';
export const SCHOOL_STAMP_ASPECT = 590 / 1420;
export const SCHOOL_STAMP_SCALE = 1.7;
export const SCHOOL_STAMP_ROTATION = 0;
export const SCHOOL_STAMP_OPACITY = 0.62;
export const SCHOOL_STAMP_DATE_FONT_RATIO = 0.052;

export function schoolStampDimensions(width: number) {
  const renderedWidth = width * SCHOOL_STAMP_SCALE;
  return { width: renderedWidth, height: renderedWidth * SCHOOL_STAMP_ASPECT };
}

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
  const size = schoolStampDimensions(width);
  return `<div style="position:relative;display:inline-block;width:${size.width}px;height:${size.height}px;flex-shrink:0;line-height:normal;pointer-events:none;mix-blend-mode:multiply;opacity:${SCHOOL_STAMP_OPACITY}"><img src="${src}" alt="Grace Seeds School official stamp" style="display:block;width:100%;height:100%;object-fit:contain"/>${label ? `<span style="position:absolute;left:24%;top:48.5%;width:52%;height:16%;background:transparent;color:#c7322b;display:flex;align-items:center;justify-content:center;font:bold ${size.width * SCHOOL_STAMP_DATE_FONT_RATIO}px Arial,sans-serif;white-space:nowrap">${label}</span>` : ''}</div>`;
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
  const size = schoolStampDimensions(width);
  const left = x + (width - size.width) / 2;
  doc.saveGraphicsState();
  try {
    doc.setGState(doc.GState({opacity:SCHOOL_STAMP_OPACITY,'stroke-opacity':SCHOOL_STAMP_OPACITY}));
    // Draw upright at its actual size, using the same coordinates as the date.
    doc.addImage(image, 'PNG', left, y, size.width, size.height);
    const label = date ? formatSchoolStampDate(date) : '';
    if (label) {
      doc.setTextColor(199, 50, 43);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(size.width * SCHOOL_STAMP_DATE_FONT_RATIO * 72 / 25.4);
      doc.text(label, left + size.width * 0.5, y + size.height * 0.565, { align: 'center', baseline: 'middle' });
    }
  } finally {
    doc.restoreGraphicsState();
  }
}
