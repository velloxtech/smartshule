import React from 'react';
import { formatSchoolStampDate, SCHOOL_STAMP_SRC, SCHOOL_STAMP_SCALE, SCHOOL_STAMP_ROTATION, SCHOOL_STAMP_OPACITY } from '../../utils/schoolStamp';

export function SchoolStamp({ date, width = 100 }: { date?: string | Date; width?: number }) {
  const label = date ? formatSchoolStampDate(date) : '';
  return (
    <div style={{ position: 'relative', display: 'inline-block', width, aspectRatio: '1 / 1', flexShrink: 0, lineHeight: 'normal', pointerEvents: 'none', mixBlendMode: 'multiply', opacity: SCHOOL_STAMP_OPACITY, transform: `rotate(${SCHOOL_STAMP_ROTATION}deg) scale(${SCHOOL_STAMP_SCALE})`, transformOrigin: 'center' }}>
      <img src={SCHOOL_STAMP_SRC} alt="Grace Seeds School official stamp" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} />
      {label && <span style={{ position: 'absolute', left: '25%', top: '44.5%', width: '50%', height: '7.8%', background: 'transparent', color: '#dc1717', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `bold ${width * 0.064}px Arial, sans-serif`, whiteSpace: 'nowrap' }}>{label}</span>}
    </div>
  );
}
