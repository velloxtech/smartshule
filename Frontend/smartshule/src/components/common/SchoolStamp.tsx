import React from 'react';
import { formatSchoolStampDate, SCHOOL_STAMP_SRC, SCHOOL_STAMP_SCALE, SCHOOL_STAMP_ROTATION } from '../../utils/schoolStamp';

export function SchoolStamp({ date, width = 100 }: { date?: string | Date; width?: number }) {
  const label = date ? formatSchoolStampDate(date) : '';
  return (
    <div style={{ position: 'relative', display: 'inline-block', width, aspectRatio: '662 / 653', flexShrink: 0, lineHeight: 'normal', transform: `rotate(${SCHOOL_STAMP_ROTATION}deg) scale(${SCHOOL_STAMP_SCALE})`, transformOrigin: 'center' }}>
      <img src={SCHOOL_STAMP_SRC} alt="Grace Seeds School official stamp" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain', clipPath: 'inset(0 1.4% 0.4% 0)' }} />
      {label && <span style={{ position: 'absolute', left: '25%', top: '44.5%', width: '50%', height: '7.8%', background: 'white', color: '#dc1717', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `bold ${width * 0.052}px Arial, sans-serif`, whiteSpace: 'nowrap' }}>{label}</span>}
    </div>
  );
}
