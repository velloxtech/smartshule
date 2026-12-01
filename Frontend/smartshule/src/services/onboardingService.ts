import { apiService } from './api';
import { generateNextSequentialNumber } from '../utils/sequenceGenerator';

export interface OnboardingEmailLog {
  id: string;
  type: 'ONBOARDING_RECEIVED' | 'ADMISSION_APPROVED' | 'STEP_SCHEDULED';
  to: string;
  from?: string;
  recipientName: string;
  subject: string;
  sentAt: string;
  body: string;
}

export interface AdmittedLearnerOnboarding {
  id: string;
  trackingCode: string;
  submittedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string;
  reviewedAt?: string;
  reviewerRole?: string;
  reviewNotes?: string;
  assignedAdmNo?: string;

  targetGrade: string;
  entryTerm: string;

  firstName: string;
  middleName?: string;
  lastName: string;
  gender: 'Boy' | 'Girl';
  dob: string;
  birthCertNo?: string;
  nemisUpi?: string;
  county?: string;
  subCounty?: string;
  previousSchool?: string;

  specialNeeds?: string;
  emergencyClinic?: string;
  medicalConditions?: string;
  dietaryRequirements?: string;

  parentName: string;
  parentRelationship: string;
  parentNationalId?: string;
  parentPhone: string;
  parentEmail: string;
  parentOccupation?: string;
  residentialAddress?: string;

  emergencyContactName?: string;
  emergencyContactRelationship?: string;
  emergencyContactPhone?: string;

  clubPreferences?: string[];
  emailsSent: OnboardingEmailLog[];


  applicationType?: 'SLOT_APPLICATION' | 'ONBOARDING_DOSSIER';

  admissionRefNo?: string;
  bloodGroup?: string;
  transportNeeded?: boolean;
  transportRoute?: string;
  lunchProgrammeNeeded?: boolean;
}

const LEGACY_STORAGE_KEY = 'smartshule_admitted_onboardings_v3';
let schoolScope: string | undefined;
const storageKey = () => `${LEGACY_STORAGE_KEY}:${schoolScope || 'no-school'}`;

export const notifyOnboardingUpdated = () => {
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new Event('smartshule_onboarding_updated'));
    } catch {}
  }
};

const getEnvSenderEmail = (): string => {
  try {
    const raw = localStorage.getItem('smartshule_email_sender_cache');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.bareEmail) return parsed.bareEmail;
    }
  } catch {}
  return (import.meta as any).env?.VITE_EMAIL_FROM || 'admissions@graceseeds.sc.ke';
};

const getEnvSenderName = (): string => {
  try {
    const raw = localStorage.getItem('smartshule_email_sender_cache');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.senderName) return parsed.senderName;
    }
  } catch {}
  return (import.meta as any).env?.VITE_EMAIL_SENDER_NAME || 'Grace Seeds School Admissions';
};


export const onboardingService = {
  setSchoolScope: (schoolId?: string) => { schoolScope = schoolId; },

  getOnboardings: (): AdmittedLearnerOnboarding[] => {
    try {
      if (!schoolScope) return [];
      const raw = localStorage.getItem(storageKey()) || (schoolScope === 'school-001' ? localStorage.getItem(LEGACY_STORAGE_KEY) : null);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(item => item.id !== 'onb-001' && item.trackingCode !== 'TRK-2027-482190');
      }
      return [];
    } catch {
      return [];
    }
  },

  approveOnboarding: (
    id: string,
    reviewerName: string,
    reviewerRole: string,
    assignedAdmNo?: string,
    streamName?: string,
    notes?: string
  ): { record: AdmittedLearnerOnboarding; emailSent: OnboardingEmailLog } | null => {
    const all = onboardingService.getOnboardings();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) return null;

    const current = all[index];
    const adm =
      (assignedAdmNo && assignedAdmNo.trim()) ||
      generateNextSequentialNumber(all.map((item) => item.assignedAdmNo));

    const stream = streamName || 'East';
    const senderEmail = getEnvSenderEmail();
    const senderFull = `${getEnvSenderName()} <${senderEmail}>`;

    const approvalEmail: OnboardingEmailLog = {
      id: `eml-${Date.now()}-appr`,
      type: 'ADMISSION_APPROVED',
      to: current.parentEmail,
      from: senderFull,
      recipientName: current.parentName,
      subject: `Official Admission & Enrolment Ratification — Grace Seeds School [Adm No: ${adm}]`,
      sentAt: new Date().toISOString(),
      body: `Dear ${current.parentName},

CONGRATULATIONS!

We are delighted to formally advise you that the onboarding profile for ${current.firstName} ${current.middleName ? current.middleName + ' ' : ''}${current.lastName} has been officially APPROVED and RATIFIED for enrolment into Grace Seeds School.

==============================================
OFFICIAL ADMISSION PARTICULARS
==============================================
Learner Name:       ${current.firstName} ${current.middleName ? current.middleName + ' ' : ''}${current.lastName}
Admission Number:   ${adm}
Admitted Level:     ${current.targetGrade} (Stream: ${stream})
Academic Cycle:     2027 Academic Year
Entry Term:         ${current.entryTerm}
Tracking Reference: ${current.trackingCode}
NEMIS / UPI:        ${current.nemisUpi || 'Institutional NEMIS registration enqueued'}
Ratified By:        ${reviewerName} (${reviewerRole})

REPORTING & ORIENTATION DETAILS:
- School Re-opening Date: Wednesday, 6th January 2027 at 07:45 AM
- Venue: Grace Seeds School, Kisumu
- Documentation: Please present this Admission Notification along with the learner's original birth certificate on reporting day.

The learner has been matriculated into the active institutional registry. Welcome to the Grace Seeds School family!

Yours faithfully,

${reviewerName}
${reviewerRole}
Grace Seeds School
Admissions Directorate: ${senderEmail}`,
    };

    apiService
      .sendOnboardingEmail({
        to: current.parentEmail,
        subject: approvalEmail.subject,
        body: approvalEmail.body,
      })
      .catch((err) => {
        console.warn('[Approval Email SMTP Dispatch Notice]:', err?.message || err);
      });

    const emails = Array.isArray(current.emailsSent) ? current.emailsSent : [];
    const updatedRecord: AdmittedLearnerOnboarding = {
      ...current,
      status: 'APPROVED',
      reviewedBy: reviewerName,
      reviewedAt: new Date().toISOString(),
      reviewerRole,
      assignedAdmNo: adm,
      reviewNotes: notes || 'Learner documents verified and officially approved for enrolment.',
      emailsSent: [approvalEmail, ...emails],
    };

    all[index] = updatedRecord;
    try {
      localStorage.setItem(storageKey(), JSON.stringify(all));
      notifyOnboardingUpdated();
    } catch (e) {
      console.error('Failed to update onboarding record', e);
    }
    return { record: updatedRecord, emailSent: approvalEmail };
  },

  rejectOnboarding: (
    id: string,
    reviewerName: string,
    reviewerRole: string,
    reason: string
  ): AdmittedLearnerOnboarding | null => {
    const all = onboardingService.getOnboardings();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) return null;

    const current = all[index];
    const emails = Array.isArray(current.emailsSent) ? current.emailsSent : [];
    const senderEmail = getEnvSenderEmail();
    const senderFull = `${getEnvSenderName()} <${senderEmail}>`;

    const revisionEmail: OnboardingEmailLog = {
      id: `eml-${Date.now()}-rev`,
      type: 'ONBOARDING_RECEIVED',
      to: current.parentEmail,
      from: senderFull,
      recipientName: current.parentName,
      subject: `Grace Seeds School — Onboarding Information Revision Required [${current.trackingCode}]`,
      sentAt: new Date().toISOString(),
      body: `Dear ${current.parentName},

Your onboarding dossier for ${current.firstName} ${current.lastName} (Tracking Code: ${current.trackingCode}) has been reviewed by ${reviewerName} (${reviewerRole}).

The following revision or clarification is required before formal admission can be completed:

"${reason}"

Please contact the Admissions Office or re-submit the updated information using your Tracking Code.

Grace Seeds School Admissions Office
Email: ${senderEmail}`,
    };

    apiService
      .sendOnboardingEmail({
        to: current.parentEmail,
        subject: revisionEmail.subject,
        body: revisionEmail.body,
      })
      .catch((err) => {
        console.warn('[Revision Email SMTP Dispatch Notice]:', err?.message || err);
      });

    const updatedRecord: AdmittedLearnerOnboarding = {
      ...current,
      status: 'REJECTED',
      reviewedBy: reviewerName,
      reviewedAt: new Date().toISOString(),
      reviewerRole,
      reviewNotes: reason || 'Application declined or required revision.',
      emailsSent: [revisionEmail, ...emails],
    };

    all[index] = updatedRecord;
    try {
      localStorage.setItem(storageKey(), JSON.stringify(all));
      notifyOnboardingUpdated();
    } catch (e) {
      console.error('Failed to update onboarding record', e);
    }
    return updatedRecord;
  },

};
