import React from 'react';
import { isValidKenyanNationalId, isValidKenyanPhone, formatKenyanPhone } from '../../utils/kenyanConstitution';

export interface ParentDetails {
  father: { fullName: string; nationalId: string; phone?: string };
  mother: { fullName: string; nationalId: string; phone?: string };
}

export const emptyParentDetails = (): ParentDetails => ({
  father: { fullName: '', nationalId: '' },
  mother: { fullName: '', nationalId: '' },
});

export function validateParentDetails(details: ParentDetails, primaryParent?: 'father' | 'mother'): string | null {
  for (const role of ['father', 'mother'] as const) {
    const label = role === 'father' ? 'Father' : 'Mother';
    if (role !== primaryParent && !details[role].fullName.trim() && !details[role].nationalId.trim() && !details[role].phone?.trim()) continue;
    if (!details[role].fullName.trim()) return `${label}'s full name is required.`;
    if (!isValidKenyanNationalId(details[role].nationalId)) return `${label}'s valid national ID or passport number is required.`;
    if (role !== primaryParent && !isValidKenyanPhone(details[role].phone || '')) return `${label}'s valid phone number is required for emergency contact.`;
  }
  return null;
}

export const ParentDetailsFields: React.FC<{
  value: ParentDetails;
  onChange: (value: ParentDetails) => void;
  primaryParent?: 'father' | 'mother';
}> = ({ value, onChange, primaryParent }) => (
  <fieldset className="space-y-3">
    <legend className="text-sm font-bold text-on-surface mb-2">Parent details — add the other parent if available</legend>
    <p className="text-xs text-on-surface-variant">Leave unavailable parents blank. For each parent you add, include their name and national ID or passport number. The other parent is automatically an emergency contact; add their phone number below.</p>
    {(['father', 'mother'] as const).map(role => (
      <div key={role} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-bold text-on-surface-variant">
          {role === 'father' ? "Father's" : "Mother's"} full name {role === primaryParent && <span className="text-rose-600">* · Primary contact</span>}
          <input required={role === primaryParent || Boolean(value[role].fullName || value[role].nationalId)} type="text" autoComplete="off" value={value[role].fullName}
            onChange={e => onChange({ ...value, [role]: { ...value[role], fullName: e.target.value } })}
            className="mt-1 w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface" />
        </label>
        <label className="block text-xs font-bold text-on-surface-variant">
          {role === 'father' ? "Father's" : "Mother's"} national ID / passport number {role === primaryParent && <span className="text-rose-600">* · Primary contact</span>}
          <input required={role === primaryParent || Boolean(value[role].fullName || value[role].nationalId)} type="text" autoComplete="off" value={value[role].nationalId}
            onChange={e => onChange({ ...value, [role]: { ...value[role], nationalId: e.target.value } })}
            className="mt-1 w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface font-mono" />
        </label>
        {role !== primaryParent && (
          <label className="block text-xs font-bold text-on-surface-variant sm:col-span-2">
            {role === 'father' ? "Father's" : "Mother's"} emergency phone number
            <input type="tel" value={value[role].phone || ''} placeholder="+2547XXXXXXXX"
              required={Boolean(value[role].fullName || value[role].nationalId || value[role].phone)}
              onChange={e => onChange({ ...value, [role]: { ...value[role], phone: e.target.value } })}
              className="mt-1 w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface" />
          </label>
        )}
      </div>
    ))}
  </fieldset>
);

export function getParentEmergencyContacts(details: ParentDetails, primaryParent?: 'father' | 'mother') {
  return (['mother', 'father'] as const).filter(role => role !== primaryParent && details[role].fullName.trim() && details[role].phone?.trim())
    .map(role => ({ fullName: details[role].fullName.trim(), relationship: role === 'mother' ? 'Mother' : 'Father', phone: formatKenyanPhone(details[role].phone!) }));
}
