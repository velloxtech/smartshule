import React from 'react';
import { formatSchoolStampDate, SCHOOL_STAMP_SRC, SCHOOL_STAMP_OPACITY, SCHOOL_STAMP_DATE_FONT_RATIO, schoolStampDimensions } from '../../utils/schoolStamp';

export function SchoolStamp({ date, width = 100 }: { date?: string | Date; width?: number }) {
  const label = date ? formatSchoolStampDate(date) : '';
  const size = schoolStampDimensions(width);
  return (
    <div style={{ position: 'relative', display: 'inline-block', width: size.width, height: size.height, flexShrink: 0, lineHeight: 'normal', pointerEvents: 'none', mixBlendMode: 'multiply', opacity: SCHOOL_STAMP_OPACITY }}>
      <img src={SCHOOL_STAMP_SRC} alt="Grace Seeds School official stamp" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} />
      {label && <span style={{ position: 'absolute', left: '24%', top: '48.5%', width: '52%', height: '16%', background: 'transparent', color: '#c7322b', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `bold ${size.width * SCHOOL_STAMP_DATE_FONT_RATIO}px Arial, sans-serif`, whiteSpace: 'nowrap' }}>{label}</span>}
    </div>
  );
}
