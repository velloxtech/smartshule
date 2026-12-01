import React, { useState, useEffect, useRef } from 'react';
import { ParentDetailsFields, emptyParentDetails, validateParentDetails, getParentEmergencyContacts } from '../common/ParentDetailsFields';
import { Student, ClassRoom, StreamItem, UserRole } from '../../types';
import { apiService, captureApiRequestScope } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { generateNextAdmissionNumber, formatAdmissionNumber } from '../../utils/sequenceGenerator';
import {
  KENYAN_COUNTIES,
  SNE_ACCOMMODATIONS,
  isValidKenyanPhone,
  formatKenyanPhone,
  isValidBirthCert,
  isValidKenyanNationalId,
} from '../../utils/kenyanConstitution';

export interface AdmitLearnerModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  onAdmit: (newLearner: any, rawBackendData?: any) => void | Promise<void>;
  existingStudents?: Student[];
  isPage?: boolean;
  onNavigateTab?: (tab: any) => void;
}

export const AdmitLearnerModal: React.FC<AdmitLearnerModalProps> = ({
  isOpen = false,
  onClose,
  onAdmit,
  existingStudents,
  isPage = false,
  onNavigateTab,
}) => {
  const isComponentActive = isPage ? true : isOpen;
  const { user } = useAuth();
  const isBillingAuthorized = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.BURSAR,
    UserRole.ACCOUNTANT,
  ].includes(user?.role as UserRole);

  const formTopRef = useRef<HTMLFormElement>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authorizeBillingImmediately, setAuthorizeBillingImmediately] = useState(false);

  // Section 1: Learner Identity & School Admission
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [nemisUpi, setNemisUpi] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>('MALE');
  const [dob, setDob] = useState('');
  const [birthCertNo, setBirthCertNo] = useState('');
  const [selectedCounty, setSelectedCounty] = useState('Kisumu');
  const [selectedSubCounty, setSelectedSubCounty] = useState('Kisumu West');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Section 2: CBC Academic Placement, Fee Structure & Special Needs
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [classesError, setClassesError] = useState<string | null>(null);
  const classRequest = useRef(0);
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [streamId, setStreamId] = useState('');
  const [feeStructures, setFeeStructures] = useState<any[]>([]);
  const [matchedFeeStructure, setMatchedFeeStructure] = useState<any | null>(null);
  const [sneCategory, setSneCategory] = useState('NONE');
  const [sneNotes, setSneNotes] = useState('');
  const [medicalConditions, setMedicalConditions] = useState('');
  const [emergencyClinic, setEmergencyClinic] = useState('');
  const [schoolProfile, setSchoolProfile] = useState<any>(null);
  const [currentContext, setCurrentContext] = useState<any>(null);

  // Section 3: Parents and primary contact
  const [parentDetails, setParentDetails] = useState(emptyParentDetails);
  const [otherGuardianName, setGuardianName] = useState('');
  const [primaryContact, setPrimaryContact] = useState<'MOTHER' | 'FATHER' | 'OTHER'>('MOTHER');
  const [guardianRelationship, setGuardianRelationship] = useState('LEGAL_GUARDIAN');
  const [otherGuardianNationalId, setGuardianNationalId] = useState('');
  const primaryParent = primaryContact === 'OTHER' ? undefined : primaryContact === 'MOTHER' ? 'mother' : 'father';
  const guardianName = primaryParent ? parentDetails[primaryParent].fullName : otherGuardianName;
  const guardianNationalId = primaryParent ? parentDetails[primaryParent].nationalId : otherGuardianNationalId;
  const [guardianPhone, setGuardianPhone] = useState('+2547');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [alternateContactName, setAlternateContactName] = useState('');
  const [alternateContactPhone, setAlternateContactPhone] = useState('');
  const [alternateContactRelationship, setAlternateContactRelationship] = useState('');
  const parentEmergencyContacts = getParentEmergencyContacts(parentDetails, primaryParent);
  const [createParentAccount, setCreateParentAccount] = useState(true);
  const [sendWelcomeSms, setSendWelcomeSms] = useState(true);

  // Section 4: Constitutional Declarations & Data Privacy (Article 31 & DPA 2019)
  const [consentDataProtection, setConsentDataProtection] = useState(false);
  const [consentChildProtection, setConsentChildProtection] = useState(false);
  const [consentSchoolDataUse, setConsentSchoolDataUse] = useState(false);
  const [totalFee, setTotalFee] = useState('0');

  // Update Sub-counties when County changes
  const countyObj =
    KENYAN_COUNTIES.find((c) => c.name === selectedCounty) ||
    KENYAN_COUNTIES.find((c) => c.name === 'Kisumu') ||
    KENYAN_COUNTIES[41];

  useEffect(() => {
    if (countyObj && countyObj.subCounties.length > 0) {
      if (!countyObj.subCounties.includes(selectedSubCounty)) {
        setSelectedSubCounty(countyObj.subCounties[0]);
      }
    }
  }, [selectedCounty]);

  const loadClassOptions = async () => {
    const request = ++classRequest.current;
    const currentScope = captureApiRequestScope();
    const active = () => request === classRequest.current && currentScope();
    setClassesLoading(true);
    setClassesError(null);
    setClasses([]);
    setSelectedClassId('');
    try {
      const result = await apiService.getClasses();
      if (!active()) return;
      if (!result.success || !Array.isArray(result.data)) throw new Error(result.message || 'The school grades could not be loaded.');
      setClasses(result.data);
      setSelectedClassId(result.data[0]?.id || '');
    } catch (error: any) {
      if (active()) setClassesError(error.message || 'The school grades could not be loaded.');
    } finally {
      if (active()) setClassesLoading(false);
    }
  };

  useEffect(() => {
    async function loadDbClasses() {
      try {
        const [schoolRes, ctxRes, feesRes] = await Promise.all([
          apiService.getSchool().catch(() => null),
          apiService.getCurrentContext().catch(() => null),
          apiService.getFeeStructures().catch(() => null),
        ]);
        if (schoolRes && schoolRes.success && schoolRes.data) {
          setSchoolProfile(schoolRes.data);
        }
        if (ctxRes && ctxRes.success && ctxRes.data) {
          setCurrentContext(ctxRes.data);
        }
        if (feesRes && feesRes.success && Array.isArray(feesRes.data)) {
          setFeeStructures(feesRes.data);
        }
      } catch (err) {
        console.error('Failed to load initial data for admission form:', err);
      }
    }
    if (isComponentActive) {
      void loadClassOptions();
      loadDbClasses();
      setValidationError(null);
      setIsSubmitting(false);

      // Auto-generate student admission number from 0001
      if (existingStudents && existingStudents.length > 0) {
        const nextAdm = generateNextAdmissionNumber(
          existingStudents.map((s) => s.admNo || s.admissionNumber)
        );
        setAdmissionNumber(nextAdm);
      } else {
        setAdmissionNumber('0001');
      }

      apiService
        .getStudents()
        .then((res) => {
          if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
            const nextAdm = generateNextAdmissionNumber(
              res.data.map((s: any) => s.admissionNumber || s.admNo)
            );
            setAdmissionNumber(nextAdm);
          }
        })
        .catch(() => {});

      setNemisUpi('');
      setFirstName('');
      setMiddleName('');
      setLastName('');
      setDob('');
      setBirthCertNo('');
      setGender('MALE');
      setSelectedCounty('Kisumu');
      setSelectedSubCounty('Kisumu West');
      setParentDetails(emptyParentDetails());
      setGuardianName('');
      setGuardianPhone('+2547');
      setGuardianEmail('');
      setGuardianNationalId('');
      setPrimaryContact('MOTHER');
      setGuardianRelationship('LEGAL_GUARDIAN');
      setAlternateContactName('');
      setAlternateContactPhone('');
      setAlternateContactRelationship('');
      setCreateParentAccount(true);
      setSendWelcomeSms(true);
      setSneCategory('NONE');
      setSneNotes('');
      setMedicalConditions('');
      setEmergencyClinic('');
      setConsentDataProtection(false);
      setConsentChildProtection(false);
      setConsentSchoolDataUse(false);
      setProfilePhotoUrl('');
    }
  }, [isComponentActive]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (JPEG, PNG, WEBP)');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      setIsUploadingPhoto(true);
      try {
        const uploadRes = await apiService.uploadPhoto({
          imageDataOrUrl: base64,
          filename: file.name,
        });
        if (uploadRes.success && uploadRes.data?.url) {
          setProfilePhotoUrl(uploadRes.data.url);
        } else {
          setProfilePhotoUrl(base64);
        }
      } catch {
        setProfilePhotoUrl(base64);
      } finally {
        setIsUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // Look for the class fee structure and compute full fee
  useEffect(() => {
    const currentCls = classes.find((c) => c.id === selectedClassId) || classes[0];
    if (!currentCls) return;

    const matched = feeStructures.find((fs) => fs.gradeLevel === currentCls.gradeLevel);
    setMatchedFeeStructure(matched || null);

    if (matched) {
      const total =
        matched.items && matched.items.length > 0
          ? matched.items.reduce((sum: number, item: any) => sum + (Number(item.amount) || 0), 0)
          : matched.totalAmount || 0;
      setTotalFee(String(total));
    } else {
      const isJSS = ['GRADE_7', 'GRADE_8', 'GRADE_9'].includes(currentCls.gradeLevel);
      const isUpper = ['GRADE_4', 'GRADE_5', 'GRADE_6'].includes(currentCls.gradeLevel);
      const defaultTotal = isJSS ? 42000 : isUpper ? 30000 : 26000;
      setTotalFee(String(defaultTotal));
    }
  }, [selectedClassId, classes, feeStructures]);

  useEffect(() => {
    async function loadStreamsForClass() {
      if (!selectedClassId) {
        setStreams([]);
        setStreamId('');
        return;
      }
      try {
        const res = await apiService.getStreamsByClass(selectedClassId);
        if (res.success && res.data?.length) {
          setStreams(res.data);
          setStreamId('');
        } else {
          setStreams([]);
          setStreamId('');
        }
      } catch {
        setStreams([]);
        setStreamId('');
      }
    }
    loadStreamsForClass();
  }, [selectedClassId]);

  if (!isComponentActive) return null;

  const currentClass = classes.find((c) => c.id === selectedClassId) || classes[0];
  const gradeLevel = currentClass?.gradeLevel || 'GRADE_1';

  const validateAll = (): boolean => {
    setValidationError(null);

    // Section 1 Validation
    const trimmedAdm = admissionNumber.trim();
    if (!trimmedAdm) {
      setValidationError(
        'Admission Number is required. Please enter the official school admission number.'
      );
      return false;
    }
    if (!/^\d+$/.test(trimmedAdm)) {
      setValidationError(
        'Admission number must contain digits only (e.g. 0001). Prefixes, letters, and symbols are not permitted.'
      );
      return false;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setValidationError('Learner first and last name are required under Article 53(1)(a).');
      return false;
    }
    if (birthCertNo.trim() && !isValidBirthCert(birthCertNo)) {
      setValidationError(
        'Please enter a valid Kenyan Birth Certificate Entry Number (e.g. 10482932).'
      );
      return false;
    }
    if (!dob) {
      setValidationError('Date of birth is required.');
      return false;
    }

    // Section 2 Validation
    if (!selectedClassId) {
      setValidationError('Please select a CBC Grade level.');
      return false;
    }

    // Section 3 Validation
    const parentError = validateParentDetails(parentDetails, primaryParent);
    if (parentError) {
      setValidationError(parentError);
      return false;
    }
    if (!guardianName.trim()) {
      setValidationError("Primary contact full name is required.");
      return false;
    }
    if (!guardianPhone.trim() || !isValidKenyanPhone(guardianPhone)) {
      setValidationError(
        'Please provide a valid Kenyan phone number (+2547XXXXXXXX or 07XXXXXXXX).'
      );
      return false;
    }
    if (guardianNationalId && !isValidKenyanNationalId(guardianNationalId)) {
      setValidationError(
        'Please enter a valid Kenyan National ID (6–9 digits) or Passport Number.'
      );
      return false;
    }

    if (alternateContactName.trim() || alternateContactPhone.trim() || alternateContactRelationship.trim()) {
      if (!alternateContactName.trim() || !alternateContactRelationship.trim() || !isValidKenyanPhone(alternateContactPhone)) {
        setValidationError('Add the additional emergency contact’s name, relationship and valid phone number, or leave all three blank.');
        return false;
      }
      const phone = formatKenyanPhone(alternateContactPhone);
      if ([guardianPhone, ...parentEmergencyContacts.map(contact => contact.phone)].some(existing => formatKenyanPhone(existing) === phone)) {
        setValidationError('The additional emergency contact must have a different phone number from the parents and primary contact.');
        return false;
      }
    }

    // Section 4 Validation
    if (!consentDataProtection) {
      setValidationError(
        'Parent/Guardian statutory consent is legally required under Article 31 and Section 33 of the Data Protection Act (2019).'
      );
      return false;
    }
    if (!consentChildProtection) {
      setValidationError('Please acknowledge adherence to the Article 53 Child Protection Charter.');
      return false;
    }
    if (!consentSchoolDataUse) {
      setValidationError(
        'Please consent to the school using the admission data collected in this form for learner enrolment and school administration.'
      );
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAll()) {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const admNo = formatAdmissionNumber(admissionNumber.trim());
    const upi = nemisUpi.trim() || undefined;
    const fullName = [firstName, middleName, lastName].filter(Boolean).join(' ').trim();

    const guardianParts = guardianName.trim().split(/\s+/);
    const gFirst = guardianParts[0] || 'Guardian';
    const gLast = guardianParts.slice(1).join(' ');

    const cleanPhone = formatKenyanPhone(guardianPhone);
    const safeGuardianEmail =
      guardianEmail.trim() && guardianEmail.includes('@') ? guardianEmail.trim() : undefined;

    const specialNeedsPayload =
      sneCategory !== 'NONE'
        ? `[Article 54 Inclusion: ${sneCategory}] ${sneNotes || 'Accommodations active'}`
        : 'Standard Inclusive CBC';

    const medicalPayload = [
      medicalConditions ? `Conditions: ${medicalConditions}` : '',
      emergencyClinic ? `Emergency Clinic: ${emergencyClinic}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const rawPayload = {
      parentDetails: {
        ...parentDetails,
        additionalEmergencyContact: alternateContactName.trim() ? {
          fullName: alternateContactName.trim(), relationship: alternateContactRelationship.trim(), phone: formatKenyanPhone(alternateContactPhone)
        } : undefined,
      },
      primaryContact,
      admissionNumber: admNo,
      upiNumber: upi,
      firstName: firstName.trim(),
      middleName: middleName.trim() || undefined,
      lastName: lastName.trim(),
      dateOfBirth: dob,
      gender,
      gradeLevel,
      classroomId: currentClass?.id,
      streamId: streamId || undefined,
      schoolId: schoolProfile?.id || currentClass?.schoolId || 'school-001',
      academicYearId: currentContext?.currentYear?.id || `year-${new Date().getFullYear()}`,
      termId:
        currentContext?.currentTerm?.id ||
        `term-${currentContext?.currentYear?.id || new Date().getFullYear()}-t1`,
      medicalConditions: medicalPayload || undefined,
      specialNeeds: specialNeedsPayload,
      birthCertificateNumber: birthCertNo.trim() || undefined,
      county: selectedCounty,
      subCounty: selectedSubCounty,
      profilePhotoUrl: profilePhotoUrl || undefined,
      dataProtectionConsent: true,
      createParentAccount,
      sendWelcomeSms,
      authorizeBilling: isBillingAuthorized ? authorizeBillingImmediately : false,
      admissionFee: 1500,
      guardian: {
        firstName: gFirst,
        lastName: gLast,
        email: safeGuardianEmail,
        phone: cleanPhone,
        nationalId: guardianNationalId.trim() || undefined,
        relationship: primaryContact === 'OTHER' ? guardianRelationship : primaryContact,
        emergencyContact: cleanPhone,
        occupation: 'Parent / Guardian',
      },
    };

    setIsSubmitting(true);
    setValidationError(null);

    try {
      const res = await apiService.registerStudent(rawPayload);
      if (res && res.success && res.data) {
        const admitted = res.data;
        const studentObj: any = {
          id: admitted.id,
          admNo: admitted.admissionNumber || admNo,
          upi: admitted.upiNumber || upi || '--',
          nemis: admitted.upiNumber || upi || '--',
          name: fullName,
          gender: gender === 'MALE' ? 'Boy' : 'Girl',
          grade: currentClass?.name || gradeLevel.replace('_', ' '),
          stream: streamId ? streams.find((s) => s.id === streamId)?.name || '' : '',
          guardianName: guardianName || `${gFirst} ${gLast}`,
          guardianPhone: cleanPhone,
          feeBalance: admitted.invoice ? admitted.invoice.balance : Number(totalFee),
          totalFee: admitted.invoice ? admitted.invoice.amountPayable : Number(totalFee),
          profilePhotoUrl: admitted.profilePhotoUrl || profilePhotoUrl || undefined,
          attendanceRate: 100,
          CBCRating: 'ME',
          status: 'Active',
          dateOfBirth: dob,
          specialNeeds: specialNeedsPayload,
          medicalConditions: medicalPayload || undefined,
        };

        await onAdmit(studentObj, rawPayload);
        if (isPage && onNavigateTab) {
          onNavigateTab('students-guardians');
        } else if (onClose) {
          onClose();
        }
      } else {
        setValidationError(
          (res as any)?.error?.message ||
            (res as any)?.message ||
            'Failed to admit learner. Please check admission details.'
        );
        formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (err: any) {
      console.error('Admission error:', err);
      setValidationError(err.message || 'An error occurred while saving the learner admission.');
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const innerFormCard = (
    <div
      className={`bg-surface-container-lowest ${
        isPage
          ? 'rounded-2xl shadow-xs border border-outline-variant/30 w-full'
          : 'rounded-3xl shadow-2xl max-w-3xl max-h-[92vh] sm:max-h-[90vh] my-auto border border-outline-variant/30 w-full'
      } flex flex-col overflow-hidden text-on-surface`}
    >
      {/* Top Kenyan Flag Accent Stripe */}
      <div className="h-1.5 flex shrink-0">
        <div className="flex-1 bg-black"></div>
        <div className="w-1 bg-surface-container-lowest"></div>
        <div className="flex-1 bg-[#c01823]"></div>
        <div className="w-1 bg-surface-container-lowest"></div>
        <div className="flex-1 bg-[#006600]"></div>
      </div>

      {/* Modal-only Header (when not full page) */}
      {!isPage && (
        <div className="bg-primary text-white p-4 sm:p-5 shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-xs text-white flex items-center justify-center font-bold shrink-0 shadow-inner border border-white/20">
              <span className="material-symbols-outlined text-[26px]">gavel</span>
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg leading-tight text-white">
                Admit New CBC Learner
              </h3>
              <p className="text-[11px] text-rose-100/90 mt-0.5">
                Complete all four sections below and submit at the bottom.
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-rose-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Close modal"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          )}
        </div>
      )}

      {/* Single-Page Continuous Form */}
      <form
        ref={formTopRef}
        onSubmit={handleSubmit}
        noValidate
        className={`p-5 sm:p-7 ${isPage ? '' : 'overflow-y-auto flex-1 overscroll-contain'} space-y-8`}
      >
        {validationError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] text-rose-600 shrink-0 mt-0.5">
              error
            </span>
            <div className="flex-1 font-medium">{validationError}</div>
          </div>
        )}

        {/* ================= SECTION 1: IDENTITY & NATIONALITY ================= */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <div>
                <h4 className="text-sm font-bold text-on-surface">
                  Learner Identity &amp; Nationality
                </h4>
                <p className="text-[11px] text-on-surface-variant">
                  Birth registration, admission number, and devolved county details
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
              Art. 53(1)(a)
            </span>
          </div>

          {/* Optional Learner Passport Photo */}
          <div className="flex items-center gap-3 p-3 bg-surface border border-outline-variant/30 rounded-xl">
            <div className="w-12 h-12 rounded-full bg-surface-container border border-outline-variant/30 flex items-center justify-center font-bold text-on-surface-variant shrink-0 overflow-hidden">
              {profilePhotoUrl ? (
                <img
                  src={profilePhotoUrl}
                  alt="Learner Preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="material-symbols-outlined text-2xl text-slate-400">person</span>
              )}
            </div>
            <div className="flex-1">
              <div className="text-xs font-bold text-on-surface">
                Learner Passport Photo (Optional)
              </div>
              <div className="text-[10px] text-on-surface-variant">
                Attach passport or ID photo for learner registration card
              </div>
            </div>
            <label className="inline-flex items-center gap-1 px-3 py-1.5 bg-surface-container-lowest hover:bg-surface-container-low border border-outline-variant/30 rounded-lg text-xs font-semibold text-on-surface-variant cursor-pointer shadow-xs transition-colors">
              <span className="material-symbols-outlined text-sm">photo_camera</span>
              <span>{isUploadingPhoto ? 'Uploading...' : profilePhotoUrl ? 'Change' : 'Upload'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </label>
          </div>

          {/* School Admission Number & Optional NEMIS UPI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  School Admission Number <span className="text-rose-600">*</span>
                </label>
                <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                  Standard 4-Digit Format
                </span>
              </div>
              <input
                type="text"
                required
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                placeholder="e.g. 0001"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
              />
              <span className="text-[10px] text-on-surface-variant">
                Auto-generated 4-digit number (e.g. 0001, digits only)
              </span>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                MoE NEMIS / UPI Number{' '}
                <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={nemisUpi}
                onChange={(e) => setNemisUpi(e.target.value)}
                placeholder="e.g. NEMIS-K9281A (leave blank if pending)"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
              />
              <span className="text-[10px] text-on-surface-variant">
                Ministry of Education UPI (not auto-generated)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                First Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Kiprono"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Middle Name
              </label>
              <input
                type="text"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                placeholder="e.g. David"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Last Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Omondi"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Gender (Article 27 Equality) <span className="text-rose-600">*</span>
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as any)}
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              >
                <option value="MALE">Boy (Male)</option>
                <option value="FEMALE">Girl (Female)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Date of Birth <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Birth Certificate Entry #
                </label>
                <span className="text-[10px] text-slate-400 font-normal">(Optional)</span>
              </div>
              <input
                type="text"
                value={birthCertNo}
                onChange={(e) => setBirthCertNo(e.target.value)}
                placeholder="e.g. 10482932"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
              />
            </div>
          </div>

          {/* Devolution: Kenyan County & Sub-county */}
          <div className="p-3.5 bg-surface rounded-xl border border-outline-variant/30">
            <span className="text-xs font-bold text-primary uppercase tracking-wider block mb-2">
              Devolved Location (Chapter 11 · 47 Counties)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  County of Residence
                </label>
                <select
                  value={selectedCounty}
                  onChange={(e) => setSelectedCounty(e.target.value)}
                  className="w-full bg-surface border border-outline-variant/30 rounded-lg p-2 text-xs text-on-surface focus:outline-primary"
                >
                  {KENYAN_COUNTIES.map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Sub-County / Education Zone
                </label>
                <select
                  value={selectedSubCounty}
                  onChange={(e) => setSelectedSubCounty(e.target.value)}
                  className="w-full bg-surface border border-outline-variant/30 rounded-lg p-2 text-xs text-on-surface focus:outline-primary"
                >
                  {countyObj.subCounties.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* ================= SECTION 2: CBC ACADEMIC & SNE INCLUSION ================= */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <h4 className="text-sm font-bold text-on-surface">
                  CBC Academic Placement, Fees &amp; Inclusion
                </h4>
                <p className="text-[11px] text-on-surface-variant">
                  Class assignment, term fee schedule, special needs accommodations &amp; health safety
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
              Art. 54
            </span>
          </div>

          <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5">
              accessible_forward
            </span>
            <div>
              <strong className="font-semibold block">
                Article 54 &amp; CBE Inclusive Education:
              </strong>
              The Constitution protects persons with disabilities. Grace Seeds School captures
              Kenya Institute of Special Education (KISE) aligned accommodations to guarantee
              individualized learning pathways.
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                CBC Class Level <span className="text-rose-600">*</span>
              </label>
              <select
                value={selectedClassId}
                disabled={classesLoading || Boolean(classesError) || classes.length === 0}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              >
                {classes.length === 0 ? (
                  <option value="">{classesLoading ? 'Loading grades…' : classesError ? 'Grades could not be loaded' : 'No classes configured'}</option>
                ) : (
                  classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.educationLevel.replace('_', ' ')})
                    </option>
                  ))
                )}
              </select>
              {classesError && <div role="alert" className="mt-2 text-xs text-rose-700"><p>{classesError}</p><button type="button" onClick={() => void loadClassOptions()} disabled={classesLoading} className="mt-1 font-bold underline">Retry loading grades</button></div>}
              {!classesLoading && !classesError && classes.length === 0 && <p className="mt-2 text-xs text-amber-800">Create the school classes in Classes &amp; Streams before admitting a learner.</p>}
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Stream (Optional)
                </label>
                <span className="text-[10px] text-slate-400">Optional</span>
              </div>
              <select
                value={streamId}
                onChange={(e) => setStreamId(e.target.value)}
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              >
                <option value="">-- No Stream (Single Class) --</option>
                {streams.map((s) => (
                  <option key={s.id} value={s.id}>
                    Stream {s.name} (Cap: {s.capacity})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Class Fee Structure Card (Termly + Admission Fee) */}
          <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl text-on-surface space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">receipt_long</span>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                  Class Term Fee Schedule —{' '}
                  {matchedFeeStructure?.title ||
                    `${currentClass?.name || gradeLevel.replace('_', ' ')} Fee Structure`}
                </span>
              </div>
              <span className="text-xs font-bold font-mono px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950">
                Termly CBC Rate
              </span>
            </div>

            <p className="text-[11px] text-on-surface-variant">
              Standard termly CBC fee items for this learner's grade level. Routine term bills apply
              strictly to tuition and term activities.
            </p>

            {matchedFeeStructure?.items && matchedFeeStructure.items.length > 0 ? (
              <div className="space-y-1.5 bg-white/90 rounded-xl p-3 border border-amber-100 divide-y divide-slate-100">
                {matchedFeeStructure.items.map((item: any, idx: number) => {
                  const itemT1 =
                    item.termBreakdown?.term1 ??
                    item.termDivisions?.find((d: any) => d.termNumber === 1)?.amount;
                  const itemT2 =
                    item.termBreakdown?.term2 ??
                    item.termDivisions?.find((d: any) => d.termNumber === 2)?.amount;
                  const itemT3 =
                    item.termBreakdown?.term3 ??
                    item.termDivisions?.find((d: any) => d.termNumber === 3)?.amount;

                  return (
                    <div key={item.id || idx} className="text-xs pt-1.5 first:pt-0 space-y-0.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                          <span className="font-medium text-on-surface">{item.name}</span>
                          <span className="text-[10px] text-slate-400 uppercase font-mono">
                            ({item.category})
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-on-surface">
                          KES {Number(item.amount).toLocaleString()}
                        </span>
                      </div>
                      {(itemT1 !== undefined ||
                        itemT2 !== undefined ||
                        itemT3 !== undefined) && (
                        <div className="flex items-center gap-2 text-[10px] text-on-surface-variant font-mono pl-3">
                          <span>T1: KES {Number(itemT1 || 0).toLocaleString()}</span>
                          <span>•</span>
                          <span>T2: KES {Number(itemT2 || 0).toLocaleString()}</span>
                          <span>•</span>
                          <span>T3: KES {Number(itemT3 || 0).toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="flex items-center justify-between text-xs pt-2.5 font-bold text-amber-950 border-t border-amber-200">
                  <span>Term Fee Subtotal:</span>
                  <span className="font-mono text-sm text-primary">
                    KES {Number(totalFee).toLocaleString()}
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-white/90 rounded-xl p-3 border border-amber-100 text-xs flex items-center justify-between">
                <div>
                  <span className="font-semibold text-on-surface">
                    Standard CBC Grade Fee Schedule
                  </span>
                  <p className="text-[11px] text-on-surface-variant">
                    Term fee configured for this grade level.
                  </p>
                </div>
                <span className="font-mono font-bold text-sm text-primary">
                  KES {Number(totalFee).toLocaleString()}
                </span>
              </div>
            )}

            {/* Dedicated Admission Fee Guarantee (One-Time) */}
            <div className="p-3 bg-white/95 rounded-xl border border-emerald-200 flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary-fixed text-primary flex items-center justify-center shrink-0 border border-primary">
                  <span className="material-symbols-outlined text-[18px]">how_to_reg</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-on-surface">
                      One-Time Admission &amp; Registration Fee
                    </span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded-full">
                      Admit Modal Exclusive
                    </span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant mt-0.5">
                    Guaranteed one-time charge attached to new admissions. Cannot be billed twice
                    on any continuing learner.
                  </p>
                </div>
              </div>
              <span className="font-mono font-bold text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 shrink-0">
                KES 1,500
              </span>
            </div>

            {/* Billing Authorization Control */}
            <div className="p-3.5 rounded-xl border transition-colors bg-surface-container-lowest border-amber-200 shadow-2xs">
              {isBillingAuthorized ? (
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={authorizeBillingImmediately}
                    onChange={(e) => setAuthorizeBillingImmediately(e.target.checked)}
                    className="mt-0.5 rounded text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                  />
                  <div className="text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-on-surface">
                        Authorize &amp; Bill Learner Now Upon Admission
                      </span>
                      <span className="text-[10px] bg-amber-100 text-amber-900 font-semibold px-1.5 py-0.2 rounded">
                        Role Authorized
                      </span>
                    </div>
                    <span className="text-[11px] text-on-surface-variant block mt-1 leading-relaxed">
                      When checked, generates an invoice immediately (Term Fee + KES 1,500
                      Admission Fee).
                      <strong>
                        {' '}
                        Leave unchecked when importing or feeding data into the database
                      </strong>{' '}
                      so learners are registered cleanly without billing until later authorized.
                    </span>
                  </div>
                </label>
              ) : (
                <div className="flex items-start gap-2.5 text-xs text-on-surface-variant">
                  <span className="material-symbols-outlined text-primary text-[20px] shrink-0 mt-0.5">
                    lock
                  </span>
                  <div>
                    <span className="font-bold text-on-surface block">
                      Billing Authorization Deferred
                    </span>
                    <span className="text-[11px] text-on-surface-variant leading-relaxed block mt-0.5">
                      Your account role ({user?.role || 'Staff'}) does not have billing authority.
                      This learner will be enrolled cleanly; invoice generation is deferred until
                      authorized by Accounts, Headteacher, or School Admin.
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* SNE Inclusion Category */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
              Special Needs &amp; Inclusion Category (Article 54)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {SNE_ACCOMMODATIONS.map((acc) => {
                const isSelected = sneCategory === acc.id;
                return (
                  <div
                    key={acc.id}
                    onClick={() => setSneCategory(acc.id)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-start gap-2.5 ${
                      isSelected
                        ? 'bg-rose-50/70 border-primary text-on-surface shadow-xs'
                        : 'bg-surface-container-lowest border-outline-variant/30 text-on-surface-variant hover:bg-surface'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${
                        isSelected ? 'text-primary' : 'text-slate-400'
                      }`}
                    >
                      {acc.icon}
                    </span>
                    <div>
                      <div className="font-bold flex items-center gap-1.5">
                        <span>{acc.name}</span>
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
                      </div>
                      <p className="text-[11px] text-on-surface-variant mt-0.5 leading-snug">
                        {acc.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {sneCategory !== 'NONE' && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Individualized Education Plan (IEP) Accommodation Notes
              </label>
              <textarea
                rows={2}
                value={sneNotes}
                onChange={(e) => setSneNotes(e.target.value)}
                placeholder="Specify learning accommodations: e.g. Front-row seating, extra 15 mins for CBA formative tasks, Braille notes..."
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-xs text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
          )}

          {/* Health and Medical Safety */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Known Medical Allergies / Conditions
              </label>
              <input
                type="text"
                value={medicalConditions}
                onChange={(e) => setMedicalConditions(e.target.value)}
                placeholder="e.g. Asthma, peanut allergy, none"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Preferred Emergency Clinic / Doctor
              </label>
              <input
                type="text"
                value={emergencyClinic}
                onChange={(e) => setEmergencyClinic(e.target.value)}
                placeholder="e.g. Gertrude's Children's Hospital"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
          </div>
        </section>

        {/* ================= SECTION 3: GUARDIAN BIODATA & SAFEGUARDING ================= */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0">
                3
              </span>
              <div>
                <h4 className="text-sm font-bold text-on-surface">
                  Parents &amp; Primary Contact
                </h4>
                <p className="text-[11px] text-on-surface-variant">
                  Parents/guardians, emergency contacts, and Parent Portal provisioning
                </p>
              </div>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-on-surface">Who is the learner’s primary contact?</legend>
            <p className="text-xs text-on-surface-variant">Choose a parent to use their details below. A separate guardian is only needed when someone else is responsible for the learner.</p>
            <div className="grid grid-cols-3 gap-3">
              {(['MOTHER', 'FATHER', 'OTHER'] as const).map(choice => (
                <label key={choice} className={`flex items-center gap-2 cursor-pointer rounded-xl border p-3 text-sm font-semibold ${primaryContact === choice ? 'border-primary bg-primary/10 text-primary' : 'border-outline-variant/30 text-on-surface'}`}>
                  <input type="radio" name="admission-primary-contact" value={choice} checked={primaryContact === choice}
                    onChange={() => {
                      setPrimaryContact(choice);
                      setGuardianPhone(choice === 'OTHER' ? '+2547' : parentDetails[choice === 'MOTHER' ? 'mother' : 'father'].phone || '+2547');
                      setGuardianEmail('');
                    }} />
                  {choice === 'OTHER' ? 'Other guardian' : choice === 'MOTHER' ? 'Mother' : 'Father'}
                </label>
              ))}
            </div>
          </fieldset>

          <ParentDetailsFields value={parentDetails} onChange={setParentDetails} primaryParent={primaryParent} />

          {primaryContact === 'OTHER' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Guardian Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="e.g. Mary Wambui Kariuki"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Relationship to Learner <span className="text-rose-600">*</span>
              </label>
              <select
                value={guardianRelationship}
                onChange={(e) => setGuardianRelationship(e.target.value)}
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              >
                <option value="LEGAL_GUARDIAN">Legal Guardian (Court Appointed)</option>
                <option value="SPONSOR">Sponsor / Charitable Trust</option>
                <option value="OTHER">Relative / other responsible adult</option>
              </select>
            </div>
          </div>

          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {primaryContact === 'OTHER' && <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                National ID / Passport #
              </label>
              <input
                type="text"
                value={guardianNationalId}
                onChange={(e) => setGuardianNationalId(e.target.value)}
                placeholder="e.g. 28941029"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
              />
              <span className="text-[10px] text-on-surface-variant">
                Kenyan National Identity Card
              </span>
            </div>}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Primary Contact Phone <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={guardianPhone}
                onChange={(e) => {
                  const phone = e.target.value;
                  setGuardianPhone(phone);
                  if (primaryParent) setParentDetails(previous => ({ ...previous, [primaryParent]: { ...previous[primaryParent], phone } }));
                }}
                placeholder="+2547XXXXXXXX"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
              />
              <span className="text-[10px] text-emerald-700 font-medium">
                Receipts, alerts &amp; portal login
              </span>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Email Address (Optional)
              </label>
              <input
                type="email"
                value={guardianEmail}
                onChange={(e) => setGuardianEmail(e.target.value)}
                placeholder="e.g. parent@gmail.com"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
          </div>

          <div className="p-3.5 bg-surface rounded-xl border border-outline-variant/30 space-y-2">
            <h5 className="text-xs font-bold uppercase text-on-surface">Emergency contact — other parent</h5>
            {parentEmergencyContacts.length ? parentEmergencyContacts.map(contact => (
              <p key={contact.relationship} className="text-sm text-on-surface"><strong>{contact.fullName}</strong> · {contact.relationship} · {contact.phone}</p>
            )) : <p className="text-xs text-on-surface-variant">Add the other parent’s details and phone number above to include them automatically. If unavailable, leave them blank and add another contact below.</p>}
          </div>

          {/* One additional emergency contact */}
          <div className="p-3.5 bg-surface rounded-xl border border-outline-variant/30 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-on-surface-variant uppercase tracking-wider">
              <span className="material-symbols-outlined text-[16px] text-primary">security</span>
              <span>One Additional Emergency Contact (Optional)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={alternateContactName}
                  onChange={(e) => setAlternateContactName(e.target.value)}
                  placeholder="e.g. Uncle John Kariuki"
                  className="w-full bg-surface border border-outline-variant/30 rounded-lg p-2 text-xs text-on-surface focus:outline-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Relationship to learner</label>
                <input type="text" value={alternateContactRelationship} onChange={e => setAlternateContactRelationship(e.target.value)} placeholder="e.g. Aunt, uncle, grandparent"
                  className="w-full bg-surface border border-outline-variant/30 rounded-lg p-2 text-xs text-on-surface focus:outline-primary" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                  Emergency Phone #
                </label>
                <input
                  type="text"
                  value={alternateContactPhone}
                  onChange={(e) => setAlternateContactPhone(e.target.value)}
                  placeholder="+2547XXXXXXXX"
                  className="w-full bg-surface border border-outline-variant/30 rounded-lg p-2 text-xs text-on-surface focus:outline-primary font-mono"
                />
              </div>
            </div>
          </div>

          {/* Automated Parent Account Provisioning Card */}
          <div className="p-3.5 bg-rose-50/60 border border-rose-200/80 rounded-xl space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={createParentAccount}
                onChange={(e) => setCreateParentAccount(e.target.checked)}
                className="mt-0.5 rounded text-primary focus:ring-primary w-4 h-4 cursor-pointer"
              />
              <div className="text-xs text-on-surface">
                <span className="font-bold block text-on-surface">
                  Automatically provision Parent Portal account &amp; link siblings
                </span>
                <span className="text-[11px] text-on-surface-variant leading-relaxed block mt-0.5">
                  Creates a secure login account for the parent using their Phone number or National
                  ID. If this parent already has an enrolled child, this pupil will be linked as a
                  sibling automatically.
                </span>
              </div>
            </label>

            {createParentAccount && (
              <div className="pl-6.5 pt-1.5 border-t border-rose-200/50 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-on-surface-variant">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendWelcomeSms}
                    onChange={(e) => setSendWelcomeSms(e.target.checked)}
                    className="rounded text-primary focus:ring-primary w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Dispatch instant welcome SMS with login details upon admission</span>
                </label>
                <span className="text-[10px] font-mono text-primary font-semibold bg-surface-container-lowest px-2 py-0.5 rounded border border-rose-200 shrink-0 self-start sm:self-auto">
                  Default: Enabled
                </span>
              </div>
            )}
          </div>
        </section>

        {/* ================= SECTION 4: CONSTITUTIONAL DECLARATIONS & CONSENT ================= */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0">
                4
              </span>
              <div>
                <h4 className="text-sm font-bold text-on-surface">
                  Constitutional Declarations &amp; Data Privacy Consent
                </h4>
                <p className="text-[11px] text-on-surface-variant">
                  Dossier summary and mandatory statutory declarations
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
              Art. 31
            </span>
          </div>

          <div className="p-3 bg-primary/10 border border-primary/20 rounded-xl text-xs text-on-surface flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[22px] text-primary shrink-0 mt-0.5">
              verified
            </span>
            <div>
              <strong className="font-bold text-primary block text-sm">
                Constitution of Kenya (2010) Compliance Summary
              </strong>
              Review the learner admission dossier and provide mandatory parental consent under the
              Data Protection Act (2019) and Article 31.
            </div>
          </div>

          {/* Dossier Preview Card */}
          <div className="bg-surface border border-outline-variant/30 rounded-2xl p-4 text-xs space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant/30 font-bold text-on-surface">
              <span className="text-sm">
                {[firstName, middleName, lastName].filter(Boolean).join(' ') || 'New Learner'}
              </span>
              <span className="font-mono text-[#006a63] bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200 text-xs font-semibold">
                {admissionNumber ? `Adm: ${admissionNumber}` : 'Pending Adm'}{' '}
                {nemisUpi ? `· UPI: ${nemisUpi}` : ''}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-on-surface-variant pt-1">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Class &amp; Stream
                </span>
                <span className="font-semibold text-on-surface">
                  {currentClass?.name || 'CBC Grade'}{' '}
                  {streamId ? `(${streams.find((s) => s.id === streamId)?.name})` : ''}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Gender &amp; DOB
                </span>
                <span className="font-semibold text-on-surface">
                  {gender === 'MALE' ? 'Boy' : 'Girl'} · {dob || '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Birth Cert #
                </span>
                <span className="font-mono font-semibold text-on-surface">
                  {birthCertNo || 'Pending / Verified'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">County</span>
                <span className="font-semibold text-on-surface">
                  {selectedCounty} ({selectedSubCounty})
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  SNE Status
                </span>
                <span className="font-semibold text-on-surface">{sneCategory}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Parents</span>
                <p className="text-xs text-on-surface">
                  Father: {parentDetails.father.fullName || '—'} · ID:{' '}
                  {parentDetails.father.nationalId || '—'}
                </p>
                <p className="text-xs text-on-surface">
                  Mother: {parentDetails.mother.fullName || '—'} · ID:{' '}
                  {parentDetails.mother.nationalId || '—'}
                </p>
                <span className="text-[10px] uppercase font-bold text-slate-400 block mt-1">
                  Primary Contact
                </span>
                <span className="font-semibold text-on-surface">
                  {guardianName || '—'} ({formatKenyanPhone(guardianPhone)})
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-outline-variant/30 p-3 space-y-1 text-xs text-on-surface">
            <strong>Emergency contacts</strong>
            {parentEmergencyContacts.map(contact => <p key={contact.relationship}>{contact.fullName} · {contact.relationship} · {contact.phone}</p>)}
            {alternateContactName.trim() && <p>{alternateContactName} · {alternateContactRelationship} · {formatKenyanPhone(alternateContactPhone)}</p>}
            {!parentEmergencyContacts.length && !alternateContactName.trim() && <p>No additional emergency contacts provided.</p>}
          </div>

          {/* Constitutional Rights Guarantees Card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
            <div className="p-3 bg-surface-container-lowest border border-outline-variant/30 rounded-xl">
              <div className="font-bold text-on-surface flex items-center gap-1.5 mb-1">
                <span className="material-symbols-outlined text-[16px] text-emerald-600">
                  check_circle
                </span>
                <span>Article 53(1)(b) &amp; Article 43(1)(f)</span>
              </div>
              <p className="text-on-surface-variant">
                Right to free &amp; compulsory basic education.{' '}
                {schoolProfile?.name || 'Grace Seeds School CBE Portal'} ensures equal access
                without discrimination.
              </p>
            </div>
            <div className="p-3 bg-surface-container-lowest border border-outline-variant/30 rounded-xl">
              <div className="font-bold text-on-surface flex items-center gap-1.5 mb-1">
                <span className="material-symbols-outlined text-[16px] text-primary">shield</span>
                <span>Article 53(2) Best Interests Standard</span>
              </div>
              <p className="text-on-surface-variant">
                The child's best interests are paramount in all disciplinary, pedagogical, and
                administrative actions.
              </p>
            </div>
          </div>

          {/* Mandatory Consent Checkboxes */}
          <div className="space-y-3 pt-1">
            <label className="flex items-start gap-3 p-3 bg-surface border border-outline-variant/30 rounded-xl cursor-pointer hover:bg-surface-container-low/80 transition-colors">
              <input
                type="checkbox"
                checked={consentDataProtection}
                onChange={(e) => setConsentDataProtection(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-primary focus:ring-primary border-outline-variant/30"
              />
              <div className="text-xs text-on-surface-variant leading-snug">
                <strong className="text-on-surface font-bold block mb-0.5">
                  Statutory Minor Data Consent (Article 31 &amp; Section 33, Data Protection Act
                  2019)
                </strong>
                I explicitly consent as parent/guardian to the collection, cryptographic storage,
                and processing of the learner's biodata, assessment rubrics, and health records
                solely for Ministry of Education NEMIS, KNEC CBA, and institutional school
                administration.
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-surface border border-outline-variant/30 rounded-xl cursor-pointer hover:bg-surface-container-low/80 transition-colors">
              <input
                type="checkbox"
                checked={consentChildProtection}
                onChange={(e) => setConsentChildProtection(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-primary focus:ring-primary border-outline-variant/30"
              />
              <div className="text-xs text-on-surface-variant leading-snug">
                <strong className="text-on-surface font-bold block mb-0.5">
                  Child Protection &amp; Zero Abuse Declaration (Article 53(1)(d) &amp; Children's
                  Act)
                </strong>
                I certify that all details submitted are truthful. I understand{' '}
                {schoolProfile?.name || 'the institution'} enforces zero tolerance for corporal
                punishment, violence, exploitation, and discrimination against any learner.
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl cursor-pointer hover:bg-emerald-50 transition-colors">
              <input
                type="checkbox"
                checked={consentSchoolDataUse}
                onChange={(e) => setConsentSchoolDataUse(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-primary focus:ring-primary border-outline-variant/30"
              />
              <div className="text-xs text-on-surface-variant leading-snug">
                <strong className="text-on-surface font-bold block mb-0.5">
                  School Use of Collected Admission Data
                </strong>
                I, {guardianName || 'the parent/guardian'}, authorize{' '}
                {schoolProfile?.name || 'the school'} to use the information collected in this
                admission form — including learner identity (
                {[firstName, middleName, lastName].filter(Boolean).join(' ') || 'learner name'},
                admission {admissionNumber || 'pending'}, DOB {dob || 'n/a'}, birth certificate{' '}
                {birthCertNo || 'n/a'}, county {selectedCounty}/{selectedSubCounty}), academic
                placement ({currentClass?.name || 'class'}
                {streamId ? ` / ${streams.find((s) => s.id === streamId)?.name}` : ''}), SNE/medical
                notes, and my contact details ({formatKenyanPhone(guardianPhone)}
                {guardianEmail ? `, ${guardianEmail}` : ''}) — for enrolment, class placement, fee
                billing, parent communication, safeguarding, and lawful school administration only. I
                understand this data will not be sold or shared for unrelated commercial use.
              </div>
            </label>
          </div>
        </section>

        {/* Single Bottom Submit Footer */}
        <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (isPage && onNavigateTab) {
                onNavigateTab('students-guardians');
              } else if (onClose) {
                onClose();
              }
            }}
            className="px-4 py-2.5 bg-surface-container-low hover:bg-surface-container text-on-surface-variant font-semibold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
          >
            {isPage ? 'Back to Learners' : 'Cancel'}
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 bg-primary hover:bg-primary-container disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs sm:text-sm shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer ml-auto"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${
                isSubmitting ? 'animate-spin' : ''
              }`}
            >
              {isSubmitting ? 'sync' : 'how_to_reg'}
            </span>
            <span>
              {isSubmitting ? 'Admitting Learner...' : 'Confirm Constitutional Admission'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );

  if (isPage) {
    return (
      <div className="w-full space-y-5 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-label-md text-label-md text-on-surface-variant">
              <span>Home</span>
              <span>/</span>
              <span>Admissions &amp; Enrolment</span>
              <span>/</span>
              <span className="text-primary font-semibold">Admit New Learner</span>
            </div>
            <div className="flex items-center gap-2.5 mt-1">
              <h1 className="font-headline-lg text-headline-lg text-on-surface">
                Admit New CBC Learner
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-fixed border border-primary text-on-primary-fixed text-[11px] font-bold">
                <span className="material-symbols-outlined text-[14px]">verified</span>
                <span>Article 53 &amp; Basic Education Act</span>
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Complete student registration, 4-digit admission number assignment, parent/guardian
              identity binding, and class placement.
            </p>
          </div>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('students-guardians')}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-semibold text-on-surface-variant transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Back to Learners</span>
            </button>
          )}
        </div>

        {innerFormCard}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/70 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      {innerFormCard}
    </div>
  );
};