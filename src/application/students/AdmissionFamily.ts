import { PhoneUtils } from '../../infrastructure/utils/PhoneUtils';
import { ValidationError } from '../../core/domain/shared/Errors';
import { GuardianRelationship } from '../../core/domain/user/Guardian';
import { ParentDetails } from '../../core/domain/user/Student';
import type { RegisterStudentDTO } from './StudentUseCases';

/** Keep the parent identity and the portal/contact link consistent at admission. */
export function normalizeAdmissionFamily(dto: Pick<RegisterStudentDTO, 'parentDetails' | 'guardian' | 'primaryContact'>) {
  const parentDetails = {} as ParentDetails;
  for (const role of ['father', 'mother'] as const) {
    const parent = dto.parentDetails?.[role];
    const fullName = typeof parent?.fullName === 'string' ? parent.fullName.trim() : '';
    const nationalId = typeof parent?.nationalId === 'string' ? parent.nationalId.trim() : '';
    const phone = parent?.phone?.trim() || '';
    const selected = dto.primaryContact === role.toUpperCase();
    if (selected || fullName || nationalId || phone) {
      if (!fullName) throw new ValidationError(`${role === 'father' ? 'Father' : 'Mother'}'s full name is required.`);
      if (!/^[A-Z0-9]{6,10}$/i.test(nationalId)) {
        throw new ValidationError(`${role === 'father' ? 'Father' : 'Mother'}'s valid national ID or passport number is required.`);
      }
    }
    if (phone && !/^(?:\+254|254|0)[71]\d{8}$/.test(phone.replace(/[\s-]/g, ''))) {
      throw new ValidationError(`${role === 'father' ? 'Father' : 'Mother'}'s valid phone number is required.`);
    }
    if (dto.primaryContact && !selected && fullName && !phone) {
      throw new ValidationError(`${role === 'father' ? 'Father' : 'Mother'}'s phone number is required for emergency contact.`);
    }
    parentDetails[role] = { fullName, nationalId, ...(phone ? { phone: PhoneUtils.toInternational(phone) } : {}) };
  }

  let guardian = dto.guardian;
  if (guardian) {
    if (!guardian.firstName?.trim()) throw new ValidationError('Primary contact full name is required.');
    if (!guardian.phone?.trim() || guardian.phone.trim().length < 8) throw new ValidationError('Primary contact phone is required.');
    if (!Object.values(GuardianRelationship).includes(guardian.relationship)) throw new ValidationError('Select a valid contact relationship.');
  }
  if (dto.primaryContact) {
    if (!['MOTHER', 'FATHER', 'OTHER'].includes(dto.primaryContact)) throw new ValidationError('Select a valid primary contact.');
    if (!guardian?.phone?.trim() || guardian.phone.trim().length < 8) throw new ValidationError('Primary contact phone is required.');
    if (dto.primaryContact !== 'OTHER') {
      const parent = parentDetails[dto.primaryContact === 'MOTHER' ? 'mother' : 'father'];
      const [firstName, ...rest] = parent.fullName.split(/\s+/);
      guardian = { ...guardian, firstName, lastName: rest.join(' '), nationalId: parent.nationalId,
        relationship: dto.primaryContact === 'MOTHER' ? GuardianRelationship.MOTHER : GuardianRelationship.FATHER };
    } else if ([GuardianRelationship.MOTHER, GuardianRelationship.FATHER].includes(guardian.relationship)) {
      throw new ValidationError('Choose Mother or Father to use a parent as the primary contact.');
    }
  }
  if (!parentDetails.father.fullName && !parentDetails.mother.fullName && !guardian) {
    throw new ValidationError('At least one parent or guardian is required.');
  }
  if (dto.primaryContact) {
    parentDetails.primaryContact = dto.primaryContact;
    if (dto.primaryContact !== 'OTHER' && guardian) {
      parentDetails[dto.primaryContact === 'MOTHER' ? 'mother' : 'father'].phone = guardian.phone;
    }
  }
  const additional = dto.parentDetails?.additionalEmergencyContact;
  if (additional && (additional.fullName.trim() || additional.relationship.trim() || additional.phone.trim())) {
    if (!additional.fullName.trim() || !additional.relationship.trim() || !/^(?:\+254|254|0)[71]\d{8}$/.test(additional.phone.replace(/[\s-]/g, ''))) {
      throw new ValidationError('Additional emergency contact name, relationship and valid phone number are required.');
    }
    const phone = PhoneUtils.toInternational(additional.phone);
    const existingPhones = [guardian?.phone, parentDetails.father.phone, parentDetails.mother.phone];
    if (existingPhones.some(existing => PhoneUtils.areMatches(existing, phone))) {
      throw new ValidationError('The additional emergency contact must have a different phone number from the parents and primary contact.');
    }
    parentDetails.additionalEmergencyContact = { fullName: additional.fullName.trim(), relationship: additional.relationship.trim(), phone };
  }
  return { parentDetails, guardian };
}
