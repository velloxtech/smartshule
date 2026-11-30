import React from 'react';
import { isValidKenyanNationalId } from '../../utils/kenyanConstitution';

export interface ParentDetails {
  father: { fullName: string; nationalId: string };
  mother: { fullName: string; nationalId: string };
}

export const emptyParentDetails = (): ParentDetails => ({
  father: { fullName: '', nationalId: '' },
  mother: { fullName: '', nationalId: '' },
});

export function validateParentDetails(details: ParentDetails): string | null {
  for (const role of ['father', 'mother'] as const) {
    const label = role === 'father' ? 'Father' : 'Mother';
    if (!details[role].fullName.trim()) return `${label}'s full name is required.`;
    if (!isValidKenyanNationalId(details[role].nationalId)) return `${label}'s valid national ID or passport number is required.`;
  }
  return null;
}

export const ParentDetailsFields: React.FC<{
  value: ParentDetails;
  onChange: (value: ParentDetails) => void;
}> = ({ value, onChange }) => (
  <fieldset className="space-y-3">
    <legend className="text-sm font-bold text-on-surface mb-2">Both parents' details</legend>
    {(['father', 'mother'] as const).map(role => (
      <div key={role} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-bold text-on-surface-variant">
          {role === 'father' ? "Father's" : "Mother's"} full name <span className="text-rose-600">*</span>
          <input required type="text" autoComplete="off" value={value[role].fullName}
            onChange={e => onChange({ ...value, [role]: { ...value[role], fullName: e.target.value } })}
            className="mt-1 w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface" />
        </label>
        <label className="block text-xs font-bold text-on-surface-variant">
          {role === 'father' ? "Father's" : "Mother's"} national ID / passport number <span className="text-rose-600">*</span>
          <input required type="text" autoComplete="off" value={value[role].nationalId}
            onChange={e => onChange({ ...value, [role]: { ...value[role], nationalId: e.target.value } })}
            className="mt-1 w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface font-mono" />
        </label>
      </div>
    ))}
  </fieldset>
);
