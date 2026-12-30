import React, { useState, useEffect, useRef } from 'react';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { BackendLearningArea, ClassRoom, StreamItem } from '../../types';
import {
  KENYAN_COUNTIES,
  isValidKenyanPhone,
  formatKenyanPhone,
  isValidTscNumber,
  formatTscNumber,
  isValidKenyanNationalId,
} from '../../utils/kenyanConstitution';
import { generateNextSequentialNumber } from '../../utils/sequenceGenerator';

export const STAFF_ROLES = [
  { value: 'TEACHER', label: 'Teacher / Subject Educator' },
  { value: 'HEAD_TEACHER', label: 'Head Teacher / Principal' },
  { value: 'DEPUTY_HEAD_TEACHER', label: 'Deputy Head Teacher' },
  { value: 'ADMISSIONS', label: 'Admissions Officer / Registrar' },
  { value: 'BURSAR', label: 'Bursar / Cashier' },
  { value: 'ACCOUNTANT', label: 'Accountant / Finance Officer' },
  { value: 'LIBRARIAN', label: 'Librarian / Media Specialist' },
  { value: 'INFIRMARY_NURSE', label: 'School Nurse / Welfare Officer' },
  { value: 'STOREKEEPER', label: 'Stores & Fixed Assets Officer' },
  { value: 'SUPPORT_STAFF', label: 'Support & Operations Staff' },
  { value: 'SCHOOL_ADMIN', label: 'School Administrator' },
  { value: 'ADMIN', label: 'System Administrator' },
];

const BACKEND_STAFF_ROLES = new Set([
  'TEACHER',
  'HEAD_TEACHER',
  'DEPUTY_HEAD_TEACHER',
  'ADMISSIONS',
  'BURSAR',
  'ACCOUNTANT',
  'LIBRARIAN',
  'INFIRMARY_NURSE',
  'SCHOOL_ADMIN',
  'ADMIN',
]);

export const isTeachingRole = (r: string) =>
  ['TEACHER', 'HEAD_TEACHER', 'DEPUTY_HEAD_TEACHER'].includes(r);

export interface OnboardTeacherModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  onTeacherCreated: (teacher: any) => void;
  existingTeachers?: any[];
  isPage?: boolean;
  onNavigateTab?: (tab: any) => void;
}

export const OnboardTeacherModal: React.FC<OnboardTeacherModalProps> = ({
  isOpen = false,
  onClose,
  onTeacherCreated,
  existingTeachers,
  isPage = false,
  onNavigateTab,
}) => {
  const isComponentActive = isPage ? true : isOpen;
  const { user } = useAuth();
  const formTopRef = useRef<HTMLFormElement>(null);
  const onboardingDataLoadedRef = useRef(false);

  const [schoolId, setSchoolId] = useState<string>(user?.schoolId || '');
  const [role, setRole] = useState<string>('TEACHER');
  const [department, setDepartment] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [kraPin, setKraPin] = useState('');
  const [nssfNumber, setNssfNumber] = useState('');
  const [shaNumber, setShaNumber] = useState('');
  const [nhifNumber, setNhifNumber] = useState('');
  const [otherStatutoryType, setOtherStatutoryType] = useState('');
  const [otherStatutoryNumber, setOtherStatutoryNumber] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+2547');
  const [preferredName, setPreferredName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [nationality, setNationality] = useState('Kenyan');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [residentialAddress, setResidentialAddress] = useState('');
  const [postalAddress, setPostalAddress] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyRelationship, setEmergencyRelationship] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [educationInstitution, setEducationInstitution] = useState('');
  const [educationCourse, setEducationCourse] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [employmentType, setEmploymentType] = useState('FULL_TIME');
  const [employmentStartDate, setEmploymentStartDate] = useState('');
  const [contractEndDate, setContractEndDate] = useState('');
  const [selectedCounty, setSelectedCounty] = useState('Kisumu');
  const [selectedSubCounty, setSelectedSubCounty] = useState('Kisumu West');

  // Article 237 TSC Mandate (Optional if not yet issued)
  const [tscNumber, setTscNumber] = useState('');
  const [employeeNumber, setEmployeeNumber] = useState('');
  const [qualification, setQualification] = useState('B.Ed (Science)');
  const [specializations, setSpecializations] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [customSubject, setCustomSubject] = useState('');
  const [CBCCertified, setCBCCertified] = useState(true);

  // Dynamic DB Data: Learning areas, Classes & Streams
  const [dbLearningAreas, setDbLearningAreas] = useState<BackendLearningArea[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStreamId, setSelectedStreamId] = useState('');

  // Chapter 6 & Child Protection Pledge
  const [dciClearanceNumber, setDciClearanceNumber] = useState('');
  const [chapterSixPledge, setChapterSixPledge] = useState(false);
  const [childProtectionPledge, setChildProtectionPledge] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isComponentActive) {
      onboardingDataLoadedRef.current = false;
      return;
    }
    if (onboardingDataLoadedRef.current) return;
    onboardingDataLoadedRef.current = true;

      setError(null);
      setIsLoading(false);

      // Auto-generate employee ID from 01
      if (existingTeachers && existingTeachers.length > 0) {
        const nextEmp = generateNextSequentialNumber(
          existingTeachers.map((t) => t.employeeNumber || (t as any).empNo || t.id)
        );
        setEmployeeNumber(nextEmp);
      } else {
        setEmployeeNumber('01');
      }

      if (!existingTeachers || existingTeachers.length === 0) {
        apiService
          .getTeachers()
          .then((res) => {
            if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
              const nextEmp = generateNextSequentialNumber(
                res.data.map((t: any) => t.employeeNumber)
              );
              setEmployeeNumber(nextEmp);
            }
          })
          .catch(() => {});
      }

      if (!schoolId || schoolId === 'school-001') {
        apiService
          .getSchool()
          .then((res) => {
            if (res?.data?.id) setSchoolId(res.data.id);
          })
          .catch(() => {});
      }

      // Load database learning areas
      apiService
        .getLearningAreas()
        .then((res) => {
          if (res?.data && Array.isArray(res.data)) {
            setDbLearningAreas(res.data);
          }
        })
        .catch(() => {});

      // Load database classes
      apiService
        .getClasses()
        .then((res) => {
          if (res?.data && Array.isArray(res.data)) {
            setClasses(res.data);
          }
        })
        .catch(() => {});
  }, [isComponentActive]);

  // Load streams when class is selected
  useEffect(() => {
    if (!selectedClassId) {
      setStreams([]);
      setSelectedStreamId('');
      return;
    }
    apiService
      .getStreamsByClass(selectedClassId)
      .then((res) => {
        if (res?.data && Array.isArray(res.data)) {
          setStreams(res.data);
        } else {
          setStreams([]);
        }
      })
      .catch(() => {
        setStreams([]);
      });
  }, [selectedClassId]);

  const toggleSubject = (name: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]
    );
  };

  const handleAddCustomSubject = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    const trimmed = customSubject.trim();
    if (trimmed && !selectedSubjects.includes(trimmed)) {
      setSelectedSubjects((prev) => [...prev, trimmed]);
      setCustomSubject('');
    }
  };

  // Update Sub-county when County changes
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

  if (!isComponentActive) return null;

  const validateAll = (): boolean => {
    setError(null);

    const normalizedRole = String(role || '').trim().toUpperCase();
    if (!BACKEND_STAFF_ROLES.has(normalizedRole)) {
      setError('Please select a valid staff role.');
      return false;
    }

    // Section 1: Personal Biodata
    if (!firstName.trim() || !lastName.trim()) {
      setError('First and last name are required under official government records.');
      return false;
    }
    if (!nationalId.trim() || !isValidKenyanNationalId(nationalId)) {
      setError('Please enter a valid Kenyan National ID (6–9 digits) or Passport Number.');
      return false;
    }
    if (email.trim() && !email.includes('@')) {
      setError('Please provide a valid email address, or leave it blank.');
      return false;
    }
    if (!phone.trim() || !isValidKenyanPhone(phone)) {
      setError('Valid Kenyan phone number (+2547XXXXXXXX or 07XXXXXXXX) is required.');
      return false;
    }

    // Section 2: Credentials
    if (isTeachingRole(role) && tscNumber.trim() && !isValidTscNumber(tscNumber)) {
      setError(
        'Please enter a valid Teachers Service Commission (TSC) number format (e.g. TSC/123456 or 123456).'
      );
      return false;
    }

    // Section 3: Integrity & Child Protection
    if (!chapterSixPledge) {
      setError(
        'Chapter Six Leadership & Integrity pledge is mandatory for all educators and staff.'
      );
      return false;
    }
    if (!childProtectionPledge) {
      setError('Article 53 Child Protection and anti-abuse declaration must be confirmed.');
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

    setIsLoading(true);
    setError(null);

    const normalizedRole = String(role || '').trim().toUpperCase();
    const isTeacher = isTeachingRole(normalizedRole);
    const specArray = isTeacher
      ? Array.from(
          new Set([
            ...selectedSubjects,
            ...specializations
              .split(',')
              .map((s) => s.trim())
              .filter((s) => s.length > 0),
          ])
        )
      : [];

    const formattedTsc = isTeacher && tscNumber.trim() ? formatTscNumber(tscNumber) : undefined;
    const cleanPhone = formatKenyanPhone(phone);

    // Resolve human-readable assigned class name
    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const selectedStream = streams.find((s) => s.id === selectedStreamId);
    let assignedClassName: string | undefined = undefined;
    if (selectedClass && selectedStream) {
      assignedClassName = `${selectedClass.name} ${selectedStream.name}`;
    } else if (selectedClass) {
      assignedClassName = selectedClass.name;
    }

    try {
      const payload: any = {
        email: email.trim() || undefined,
        password: cleanPhone || nationalId.trim(),
        nationalId: nationalId.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: cleanPhone,
        schoolId: user?.schoolId || schoolId || undefined,
        role: normalizedRole,
        employeeNumber: employeeNumber.trim() || undefined,
        qualification: qualification.trim() || undefined,
        department: department.trim() || undefined,
      };

      if (isTeacher) {
        payload.tscNumber = formattedTsc;
        payload.specialization =
          specArray.length > 0 ? specArray : normalizedRole === 'TEACHER' ? ['CBC Core'] : [];
        payload.assignedClassStreamIds =
          normalizedRole === 'TEACHER' && selectedStreamId ? [selectedStreamId] : [];
      } else {
        payload.specialization = [];
        payload.assignedClassStreamIds = [];
      }

      const res = await apiService.registerTeacher(payload);

      if (res.success && res.data) {
        const registeredUserId = res.data.user?.id || res.data.userId;
        const registeredTeacherId = isTeacher ? res.data.id : undefined;
        let employeeProfileSaved = false;
        let employeeProfileError = '';
        if (registeredUserId) {
          try {
            const employeeResult = await apiService.createEmployeeDraft({
              userId: registeredUserId,
              teacherId: registeredTeacherId,
              employeeCategory: isTeacher ? 'TEACHING' : (normalizedRole === 'SCHOOL_ADMIN' || normalizedRole === 'ADMIN' ? 'ADMINISTRATIVE' : 'NON_TEACHING'),
              employmentType: payload.employmentType || 'FULL_TIME',
              employmentStatus: 'ACTIVE',
              jobTitle: STAFF_ROLES.find(item => item.value === normalizedRole)?.label || normalizedRole,
              department: department.trim() || undefined,
              profileData: {
                nationalId: nationalId.trim(),
                kraPin: kraPin.trim() || undefined,
                nssfNumber: nssfNumber.trim() || undefined,
                shaNumber: shaNumber.trim() || undefined,
                nhifNumber: nhifNumber.trim() || undefined,
                otherStatutoryType: otherStatutoryType.trim() || undefined,
                otherStatutoryNumber: otherStatutoryNumber.trim() || undefined,
                personalPhone: cleanPhone,
                preferredName: preferredName.trim() || undefined,
                dateOfBirth: dateOfBirth || undefined,
                gender: gender || undefined,
                nationality: nationality.trim() || undefined,
                alternatePhone: alternatePhone.trim() || undefined,
                residentialAddress: residentialAddress.trim() || undefined,
                postalAddress: postalAddress.trim() || undefined,
                emergencyContacts: emergencyName.trim() ? [{ name: emergencyName.trim(), relationship: emergencyRelationship.trim(), phone: emergencyPhone.trim() }] : [],
                education: educationInstitution.trim() || educationCourse.trim() || graduationYear ? [{ institution: educationInstitution.trim(), course: educationCourse.trim(), graduationYear: graduationYear || undefined, qualification: qualification.trim() }] : [],
                ...(isTeacher ? { tscNumber: formattedTsc, highestQualification: qualification.trim(), professionalRegistrationStatus: formattedTsc ? 'REQUIRES_VERIFICATION' : 'NOT_PROVIDED', professionalQualifications: qualification.trim(), specialisations: specArray } : {}),
                county: selectedCounty,
                subCounty: selectedSubCounty,
                cbcCertified: CBCCertified,
                dciClearanceReference: dciClearanceNumber.trim() || undefined,
                chapterSixPledged: chapterSixPledge,
                childProtectionPledged: childProtectionPledge,
              },
              startDate: employmentStartDate || undefined,
              contractEndDate: contractEndDate || undefined,
              completionStatus: 'IN_PROGRESS',
            });
            employeeProfileSaved = employeeResult.success;
            if (!employeeResult.success) employeeProfileError = employeeResult.message || 'Employee profile could not be saved.';
          } catch (profileError: any) {
            employeeProfileError = profileError.message || 'Employee profile could not be saved.';
          }
        } else {
          employeeProfileError = 'The account was created, but SmartShule did not return its user reference for the HR profile.';
        }
        // Attach enriched constitutional metadata
        const enriched = {
          ...res.data,
          role: normalizedRole,
          employeeProfileSaved,
          employeeProfileError: employeeProfileError || undefined,
          nationalId: nationalId.trim(),
          county: selectedCounty,
          subCounty: selectedSubCounty,
          CBCCertified,
          chapterSixPledged: true,
          dciClearance: dciClearanceNumber || 'VERIFIED',
          assignedStreamId: selectedStreamId,
          assignedClassName,
        };
        onTeacherCreated(enriched);
        if (isPage && onNavigateTab) {
          onNavigateTab('staff-directory');
        } else if (onClose) {
          onClose();
        }
      } else {
        setError(res.message || 'Failed to onboard staff member');
        formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (err: any) {
      setError(err.message || 'Error onboarding staff member');
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      setIsLoading(false);
    }
  };

  const pageTitle =
    role === 'HEAD_TEACHER'
      ? 'Onboard Head Teacher'
      : isTeachingRole(role)
      ? 'Onboard CBE Teacher'
      : 'Onboard Staff Member';

  const innerFormCard = (
    <div
      className={`bg-surface-container-lowest ${
        isPage
          ? 'rounded-2xl shadow-xs border border-outline-variant/30 w-full'
          : 'rounded-3xl shadow-2xl max-w-2xl max-h-[92vh] sm:max-h-[90vh] my-auto border border-outline-variant/30 w-full'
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
            <div className="w-11 h-11 rounded-2xl bg-white/15 text-white flex items-center justify-center font-bold shrink-0 border border-white/20">
              <span className="material-symbols-outlined text-[26px]">badge</span>
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg leading-tight text-white">
                {pageTitle}
              </h3>
              <p className="text-[11px] text-rose-100/90 mt-0.5">
                Complete all three sections below and submit at the bottom.
              </p>
            </div>
          </div>

          <fieldset className="space-y-3 rounded-xl border border-outline-variant/40 bg-surface-container-low p-4">
            <legend className="px-2 text-xs font-bold uppercase tracking-wider text-primary">HR profile details · save progressively</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-semibold text-on-surface-variant">Preferred name<input value={preferredName} onChange={e=>setPreferredName(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Date of birth<input type="date" value={dateOfBirth} onChange={e=>setDateOfBirth(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Gender<select value={gender} onChange={e=>setGender(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm"><option value="">Choose / leave blank</option><option value="FEMALE">Female</option><option value="MALE">Male</option><option value="OTHER">Other</option><option value="PREFER_NOT_TO_SAY">Prefer not to say</option></select></label>
              <label className="text-xs font-semibold text-on-surface-variant">Nationality<input value={nationality} onChange={e=>setNationality(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Alternative telephone<input value={alternatePhone} onChange={e=>setAlternatePhone(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Residential address<input value={residentialAddress} onChange={e=>setResidentialAddress(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Postal address<input value={postalAddress} onChange={e=>setPostalAddress(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Emergency contact name<input value={emergencyName} onChange={e=>setEmergencyName(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Emergency contact relationship<input value={emergencyRelationship} onChange={e=>setEmergencyRelationship(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Emergency contact telephone<input value={emergencyPhone} onChange={e=>setEmergencyPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Employment type<select value={employmentType} onChange={e=>setEmploymentType(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm">{['FULL_TIME','PART_TIME','CONTRACT','TEMPORARY','INTERN','TRAINEE'].map(value=><option key={value}>{value}</option>)}</select></label>
              <label className="text-xs font-semibold text-on-surface-variant">Employment start date<input type="date" value={employmentStartDate} onChange={e=>setEmploymentStartDate(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Contract end date<input type="date" value={contractEndDate} onChange={e=>setContractEndDate(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Education institution<input value={educationInstitution} onChange={e=>setEducationInstitution(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Course<input value={educationCourse} onChange={e=>setEducationCourse(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-on-surface-variant">Graduation year<input type="number" min="1950" max="2100" value={graduationYear} onChange={e=>setGraduationYear(e.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant/40 bg-surface p-2.5 text-sm" /></label>
            </div>
          </fieldset>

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
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] text-rose-600 shrink-0 mt-0.5">
              error
            </span>
            <div className="flex-1 font-medium">{error}</div>
          </div>
        )}

        {/* ================= SECTION 1: PERSONAL BIODATA & CITIZEN IDENTITY ================= */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <div>
                <h4 className="text-sm font-bold text-on-surface">
                  Personal Biodata &amp; Citizen Identity
                </h4>
                <p className="text-[11px] text-on-surface-variant">
                  System role designation, national ID, contact details, and county of deployment
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
              Identity
            </span>
          </div>

          {/* Staff Role Definition */}
          <div className="p-3.5 bg-rose-50/70 border border-rose-200/90 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">badge</span>
                <span>Staff Role &amp; System Designation</span>{' '}
                <span className="text-rose-600">*</span>
              </label>
              <span className="text-[10px] text-on-surface-variant font-semibold">User Role</span>
            </div>
            <select
              value={role}
              onChange={(e) => setRole(String(e.currentTarget.value || '').trim().toUpperCase())}
              required
              className="w-full bg-surface border border-rose-300 rounded-xl p-2.5 text-xs text-on-surface font-semibold focus:outline-primary"
            >
              {STAFF_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-on-surface-variant">
              Select whether this staff member is a classroom teacher, admissions officer, bursar,
              accountant, or school administrator.
            </p>
          </div>

          <div className="p-3 bg-surface border border-outline-variant/30 rounded-xl text-xs text-on-surface-variant flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
              fingerprint
            </span>
            <span>
              Staff onboarding requires verified Kenyan citizenship (National ID/Passport) and
              residential registration under Chapter 11.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                First Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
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
                placeholder="e.g. Kiprono"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Kenyan National ID / Passport # <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                placeholder="e.g. 24891028"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
              />
              <span className="text-[10px] text-on-surface-variant">
                Kenyan National ID Card number
              </span>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Phone Number (Safaricom M-Pesa) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+2547XXXXXXXX"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
              />
              <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1 mt-0.5">
                <span className="material-symbols-outlined text-[12px]">key</span>
                <span>Login username &amp; default password</span>
              </span>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Official Email Address (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. david.kiprono@example.com"
                className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
              />
            </div>
          </div>

          <div className="rounded-xl border border-outline-variant/30 bg-surface p-4 space-y-3">
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-primary">Statutory registration details</h5>
              <p className="mt-1 text-[11px] text-on-surface-variant">Enter identifiers the employee has. These fields are optional and can be completed later.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-xs font-semibold text-on-surface-variant">KRA PIN<input type="text" autoComplete="off" value={kraPin} onChange={e=>setKraPin(e.target.value)} placeholder="e.g. A000000000X" className="mt-1 w-full rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-2.5 font-mono text-sm text-on-surface focus:outline-primary"/></label>
              <label className="block text-xs font-semibold text-on-surface-variant">NSSF membership number<input type="text" autoComplete="off" value={nssfNumber} onChange={e=>setNssfNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-2.5 font-mono text-sm text-on-surface focus:outline-primary"/></label>
              <label className="block text-xs font-semibold text-on-surface-variant">SHA member number<input type="text" autoComplete="off" value={shaNumber} onChange={e=>setShaNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-2.5 font-mono text-sm text-on-surface focus:outline-primary"/></label>
              <label className="block text-xs font-semibold text-on-surface-variant">Former NHIF number (if available)<input type="text" autoComplete="off" value={nhifNumber} onChange={e=>setNhifNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-2.5 font-mono text-sm text-on-surface focus:outline-primary"/></label>
              <label className="block text-xs font-semibold text-on-surface-variant">Other identifier type<input type="text" value={otherStatutoryType} onChange={e=>setOtherStatutoryType(e.target.value)} placeholder="e.g. professional body" className="mt-1 w-full rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-2.5 text-sm text-on-surface focus:outline-primary"/></label>
              <label className="block text-xs font-semibold text-on-surface-variant">Other identifier number<input type="text" autoComplete="off" value={otherStatutoryNumber} onChange={e=>setOtherStatutoryNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-2.5 font-mono text-sm text-on-surface focus:outline-primary"/></label>
            </div>
          </div>

          {/* County & Sub-county location */}
          <div className="p-3.5 bg-surface rounded-xl border border-outline-variant/30">
            <span className="text-xs font-bold text-primary uppercase tracking-wider block mb-2">
              Devolved Deployment Location (Chapter 11 · 47 Counties)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  County of Deployment / Residence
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
                  Sub-County Education Zone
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

        {/* ================= SECTION 2: ROLE CREDENTIALS & ASSIGNMENT ================= */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <h4 className="text-sm font-bold text-on-surface">
                  {isTeachingRole(role)
                    ? role === 'HEAD_TEACHER'
                      ? 'Leadership Credentials & TSC Mandate'
                      : 'TSC Mandate & CBE Learning Areas'
                    : 'Department & Professional Qualifications'}
                </h4>
                <p className="text-[11px] text-on-surface-variant">
                  {isTeachingRole(role)
                    ? 'TSC registration, academic qualifications, CBE subjects & class teacher assignment'
                    : 'Operating department, staff employee number & professional qualifications'}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
              {isTeachingRole(role) ? 'Article 237' : 'Department'}
            </span>
          </div>

          {!isTeachingRole(role) ? (
            <div className="space-y-4">
              <div className="p-3 bg-primary-fixed border border-primary rounded-xl text-xs text-on-primary-fixed flex items-start gap-2.5">
                <span className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5">
                  badge
                </span>
                <div>
                  <strong className="font-bold block">Non-Teaching Staff Assignment:</strong>
                  Onboarding staff member with role{' '}
                  <strong>{STAFF_ROLES.find((r) => r.value === role)?.label || role}</strong>. A
                  user account with role permissions and school association will be created without
                  requiring a TSC teacher profile.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Department / Operating Unit
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Accounts & Finance, Admissions"
                    className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                      Staff Employee Number
                    </label>
                    <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                      Optional
                    </span>
                  </div>
                  <input
                    type="text"
                    value={employeeNumber}
                    onChange={(e) => setEmployeeNumber(e.target.value)}
                    placeholder="e.g. EMP-01"
                    className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Highest Qualification
                  </label>
                  <select
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
                  >
                    <option value="Bachelor of Commerce / Finance / CPA">
                      Bachelor of Commerce / Finance / CPA
                    </option>
                    <option value="Certified Public Accountant (CPA-K)">
                      Certified Public Accountant (CPA-K)
                    </option>
                    <option value="Diploma / Degree in Business Administration">
                      Diploma / Degree in Business Administration
                    </option>
                    <option value="Diploma / Degree in Nursing / Healthcare">
                      Diploma / Degree in Nursing / Healthcare
                    </option>
                    <option value="Diploma in Library & Information Science">
                      Diploma in Library &amp; Information Science
                    </option>
                    <option value="Diploma in Procurement & Supply Chain">
                      Diploma in Procurement &amp; Supply Chain
                    </option>
                    <option value="B.A. Public Administration">B.A. Public Administration</option>
                    <option value="Certificate in Computer Applications / ICT">
                      Certificate in Computer Applications / ICT
                    </option>
                    <option value="Valid Driving License (Class B/C/D) & PSV">
                      Valid Driving License (Class B/C/D) &amp; PSV
                    </option>
                    <option value="Kenya Certificate of Secondary Education (KCSE)">
                      Kenya Certificate of Secondary Education (KCSE)
                    </option>
                    <option value="Other Professional Qualification">
                      Other Professional Qualification
                    </option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3 bg-amber-50/90 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
                <span className="material-symbols-outlined text-[20px] text-amber-700 shrink-0 mt-0.5">
                  verified
                </span>
                <div>
                  <strong className="font-bold block">
                    Professional Credentials &amp; TSC Information:
                  </strong>
                  For teaching staff, enter their Teachers Service Commission (TSC) number. If not
                  yet issued by TSC, this field is optional and can be updated later.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                      TSC Registration Number
                    </label>
                    <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                      Optional
                    </span>
                  </div>
                  <input
                    type="text"
                    value={tscNumber}
                    onChange={(e) => setTscNumber(e.target.value)}
                    placeholder="e.g. TSC/123456 (Leave blank if pending)"
                    className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
                  />
                  <span className="text-[10px] text-on-surface-variant">
                    Commission registration number (if already received)
                  </span>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                      School Employee Number
                    </label>
                    <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                      Auto from 01
                    </span>
                  </div>
                  <input
                    type="text"
                    value={employeeNumber}
                    onChange={(e) => setEmployeeNumber(e.target.value)}
                    placeholder="e.g. 01"
                    className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
                  />
                  <span className="text-[10px] text-on-surface-variant">
                    Auto-generated starting from 01 (editable if needed)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Highest Academic / Professional Qualification
                  </label>
                  <select
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface"
                  >
                    <option value="Certificate in Early Childhood (ECDE)">
                      Certificate in Early Childhood (ECDE)
                    </option>
                    <option value="Diploma in Early Childhood (ECDE)">
                      Diploma in Early Childhood (ECDE)
                    </option>
                    <option value="Diploma in Primary Teacher Education (DPTE)">
                      Diploma in Primary Teacher Education (DPTE)
                    </option>
                    <option value="Diploma in Secondary Teacher Education (DSTE)">
                      Diploma in Secondary Teacher Education (DSTE)
                    </option>
                    <option value="B.Ed (Science)">Bachelor of Education (Science)</option>
                    <option value="B.Ed (Arts)">Bachelor of Education (Arts)</option>
                    <option value="B.Ed (Special Needs)">
                      B.Ed Special Needs Education (SNE)
                    </option>
                    <option value="Postgraduate Diploma in Education (PGDE)">
                      Postgraduate Diploma in Education (PGDE)
                    </option>
                    <option value="Masters in Education (M.Ed)">
                      Masters in Education (M.Ed)
                    </option>
                    <option value="Doctor of Philosophy in Education (Ph.D)">
                      Doctor of Philosophy in Education (Ph.D)
                    </option>
                    <option value="Bachelor of Commerce / Finance / CPA">
                      Bachelor of Commerce / Finance / CPA
                    </option>
                    <option value="Diploma / Degree in Business Administration">
                      Diploma / Degree in Business Administration
                    </option>
                    <option value="Other Professional Qualification">
                      Other Professional Qualification
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    KICD CBE Accreditation
                  </label>
                  <label className="flex items-center gap-2 p-2.5 bg-surface border border-outline-variant/30 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={CBCCertified}
                      onChange={(e) => setCBCCertified(e.target.checked)}
                      className="w-4 h-4 rounded text-primary focus:ring-primary"
                    />
                    <span className="text-xs font-medium text-on-surface">
                      Certified in CBE Competency-Based Assessment (CBA)
                    </span>
                  </label>
                </div>
              </div>

              {/* Dynamic Database CBE Subjects Selector */}
              <div className="space-y-2.5 p-3.5 bg-surface border border-outline-variant/30 rounded-2xl">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    CBE Learning Areas &amp; Specializations{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <span className="text-[10px] text-on-surface-variant font-medium">
                    Loaded from Database (
                    {dbLearningAreas.length > 0
                      ? `${dbLearningAreas.length} Available`
                      : 'Standard CBE'}
                    )
                  </span>
                </div>

                {/* Quick Select Buttons */}
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 bg-surface-container-lowest border border-outline-variant/30 rounded-xl">
                  {(dbLearningAreas.length > 0
                    ? Array.from<string>(new Set(dbLearningAreas.map((la) => la.name)))
                    : [
                        'Mathematics',
                        'English Language',
                        'Kiswahili Language',
                        'Integrated Science',
                        'Social Studies',
                        'Christian Religious Education (CRE)',
                        'Agriculture & Nutrition',
                        'Creative Arts & Sports',
                        'Pre-Technical Studies',
                      ]
                  ).map((subjName) => {
                    const isSelected = selectedSubjects.includes(subjName);
                    return (
                      <button
                        key={subjName}
                        type="button"
                        onClick={() => toggleSubject(subjName)}
                        className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1 border cursor-pointer ${
                          isSelected
                            ? 'bg-primary text-white border-primary shadow-xs'
                            : 'bg-surface text-on-surface-variant border-outline-variant/30 hover:bg-surface-container-low hover:border-outline-variant/30'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[13px]">
                          {isSelected ? 'check' : 'add'}
                        </span>
                        <span>{subjName}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Subject Chips */}
                {selectedSubjects.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedSubjects.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-md"
                      >
                        <span>{s}</span>
                        <button aria-label="Close" title="Close"
                          type="button"
                          onClick={() => toggleSubject(s)}
                          className="hover:text-rose-900 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[12px]">close</span>
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Add Custom Specialization */}
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddCustomSubject(e);
                    }}
                    placeholder="Other specialization (e.g. French, Music)..."
                    className="flex-1 bg-surface border border-outline-variant/30 rounded-lg px-2.5 py-1.5 text-xs text-on-surface focus:outline-primary"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSubject}
                    className="px-3 py-1.5 bg-surface-container hover:bg-surface-container-high text-on-surface font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Class Teacher Assignment (Classes & Streams from Database) */}
              <div className="p-3.5 bg-surface border border-outline-variant/30 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Class Teacher Assignment (Optional)
                  </label>
                  <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[12px]">database</span>
                    <span>Live Database Streams</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium text-on-surface-variant mb-1">
                      Assigned Class
                    </label>
                    <select
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="w-full bg-surface border border-outline-variant/30 rounded-lg p-2 text-xs text-on-surface focus:outline-primary"
                    >
                      <option value="">-- None (Subject Teacher Only) --</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.gradeLevel.replace(/_/g, ' ')})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-on-surface-variant mb-1">
                      Assigned Stream
                    </label>
                    <select
                      value={selectedStreamId}
                      onChange={(e) => setSelectedStreamId(e.target.value)}
                      disabled={!selectedClassId}
                      className="w-full bg-surface border border-outline-variant/30 rounded-lg p-2 text-xs text-on-surface focus:outline-primary disabled:opacity-50"
                    >
                      <option value="">
                        {!selectedClassId
                          ? '-- Select class first --'
                          : streams.length === 0
                          ? '-- No streams in this class --'
                          : '-- Select stream --'}
                      </option>
                      {streams.map((st) => (
                        <option key={st.id} value={st.id}>
                          Stream: {st.name} (Cap: {st.capacity || 40})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-[10px] text-on-surface-variant">
                  Assigning a class and stream designates this educator as the primary class tutor
                  responsible for attendance and pastoral records at Grace Seeds School.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* ================= SECTION 3: CHAPTER SIX INTEGRITY & CHILD PROTECTION PLEDGE ================= */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0">
                3
              </span>
              <div>
                <h4 className="text-sm font-bold text-on-surface">
                  Chapter Six Integrity &amp; Child Protection Pledge
                </h4>
                <p className="text-[11px] text-on-surface-variant">
                  Police clearance verification and mandatory statutory declarations
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
              Chapter Six
            </span>
          </div>

          <div className="p-3 bg-rose-50/80 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-rose-700 shrink-0 mt-0.5">
              shield_with_heart
            </span>
            <div>
              <strong className="font-bold block">
                Chapter Six (Leadership &amp; Integrity) &amp; Child Protection (Article 53)
              </strong>
              Educators in Kenya bear a sacred public trust. All faculty must commit to
              professional ethics and a zero-tolerance policy against violence or sexual
              exploitation.
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              DCI Certificate of Good Conduct / Police Clearance #
            </label>
            <input
              type="text"
              value={dciClearanceNumber}
              onChange={(e) => setDciClearanceNumber(e.target.value)}
              placeholder="e.g. PCC-2026-928102"
              className="w-full bg-surface border border-outline-variant/30 rounded-xl p-2.5 text-sm text-on-surface focus:outline-primary focus:bg-surface font-mono"
            />
            <span className="text-[10px] text-on-surface-variant">
              Directorate of Criminal Investigations clearance reference
            </span>
          </div>

          {/* Mandatory Solemn Pledges */}
          <div className="space-y-3 pt-1">
            <label className="flex items-start gap-3 p-3 bg-surface border border-outline-variant/30 rounded-xl cursor-pointer hover:bg-surface-container-low/80 transition-colors">
              <input
                type="checkbox"
                checked={chapterSixPledge}
                onChange={(e) => setChapterSixPledge(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-primary focus:ring-primary border-outline-variant/30"
              />
              <div className="text-xs text-on-surface-variant leading-snug">
                <strong className="text-on-surface font-bold block mb-0.5">
                  Chapter Six Leadership and Integrity Pledge (Articles 73–75)
                </strong>
                I solemnly swear to uphold the Constitution of Kenya (2010), execute my duties with
                honesty and impartiality, protect the integrity of school operations and CBE
                assessments, and reject all forms of corruption, favoritism, or ethical misconduct.
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-surface border border-outline-variant/30 rounded-xl cursor-pointer hover:bg-surface-container-low/80 transition-colors">
              <input
                type="checkbox"
                checked={childProtectionPledge}
                onChange={(e) => setChildProtectionPledge(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-primary focus:ring-primary border-outline-variant/30"
              />
              <div className="text-xs text-on-surface-variant leading-snug">
                <strong className="text-on-surface font-bold block mb-0.5">
                  Child Safeguarding &amp; Anti-Corporal Punishment Declaration (Article 53(1)(d))
                </strong>
                I pledge to protect every learner from abuse, neglect, corporal punishment,
                psychological intimidation, and harassment. I acknowledge that corporal punishment is
                strictly illegal under the Basic Education Act (Sec 36) and Article 53.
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
                onNavigateTab('staff-directory');
              } else if (onClose) {
                onClose();
              }
            }}
            className="px-4 py-2.5 bg-surface-container-low hover:bg-surface-container text-on-surface-variant font-semibold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
          >
            {isPage ? 'Back to Staff Directory' : 'Cancel'}
          </button>

          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-2.5 bg-primary hover:bg-primary-container text-white font-bold rounded-xl text-xs sm:text-sm shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 ml-auto"
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>Onboarding...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[18px]">verified_user</span>
                <span>Complete Constitutional Onboarding</span>
              </>
            )}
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
              <span>Staff Management</span>
              <span>/</span>
              <span className="text-primary font-semibold">Onboard Staff</span>
            </div>
            <div className="flex items-center gap-2.5 mt-1">
              <h1 className="font-headline-lg text-headline-lg text-on-surface">
                {pageTitle}
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-fixed border border-primary text-on-primary-fixed text-[11px] font-bold">
                <span className="material-symbols-outlined text-[14px]">verified</span>
                <span>Article 237 &amp; Chapter Six</span>
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Complete staff registration, TSC / departmental credentials, class allocation, and
              Chapter Six integrity declarations.
            </p>
          </div>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('staff-directory')}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-semibold text-on-surface-variant transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Back to Staff Directory</span>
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
