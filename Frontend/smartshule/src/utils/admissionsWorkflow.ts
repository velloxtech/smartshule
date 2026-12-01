import type { AdmittedLearnerOnboarding } from '../services/onboardingService';

export function uniqueAdmissionApplications(applications: AdmittedLearnerOnboarding[]) {
  return Array.from(new Map(applications.map(application => [application.id, application])).values());
}
