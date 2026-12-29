import type {AssessmentReportRecord} from '../types';
import type {UserRole} from '../types';
import type { TransportEnrollment, TransportEnrollmentInput, TransportPaymentInput, TransportExpense, TransportExpenseInput } from '../types/transport';
import type { AdmissionEnquiry, AdmissionEnquiryStatus, EnquiryInbox, EnquiryReplyResponse } from '../types';
import {safeStorage} from '../utils/safeStorage';
import {publishCurriculumUpdate} from '../utils/curriculumUpdates';
import type {StaffContact,StaffMessage,StaffInbox,StaffMessagePage} from '../types';
import {
  AuthResponse,
  RegisteredWebAuthnCredential,
  WebAuthnUserStatus,
  AuthUser,
  ManageableUser,
  ApiResponse,
  Student,
  Teacher,
  TeacherProfileData,
  TeacherCorrectionRequest,
  TeacherEmergencyContact,
  AssessmentToolSession,
  AssessmentToolsSummaryData,
  LearnerAssessmentPortfolio,
  AssessmentRecord,
  SchoolInfo,
  AcademicYear,
  AcademicTerm,
  AcademicContext,
  ClassRoom,
  StreamItem,
  BackendLearningArea,
  BackendStrand,
  BackendSubStrand,
  BackendFormativeAssessment,
  BackendSummativeAssessment,
  CBCReportCardData,
  LearnerReportCardHistory,
  SchemeOfWork,
  SchemeEntry,
  LessonPlan,
  RecordOfWork,
  RecordOfWorkSummary,
  TimetableData,
  AttendanceRegister,
  FeeStructure,
  StudentInvoice,
  DefaultersReport,
  DashboardSummary,
  PeriodDefinition,
  DayDefinition,
  TimetableSlot,
  FeePaymentReceipt,
  FinanceSummaryData,
  ManualArrearEntry,
  ArrearsSummaryData,
  ParentHelpRequest,
  StudentProgressPhoto,
  EDiaryEntry,
  WhatsAppSimulateRequest,
  WhatsAppSimulateResponse,
  WhatsAppConnectionState,
  WhatsAppMessageLog,
  WhatsAppAIDraftRequest,
  WhatsAppAIDraftResponse,
  WhatsAppAIDispatchRequest,
  WhatsAppAIDispatchResponse,
  WhatsAppTemplateSendRequest,
  MetaFreeTierUsage,
  ExpenseRecord,
  OtherIncomeRecord,
  CashFlowLedgerData,
  SystemAuditLog,
  SystemLogStats,
  ConcernRecord,
  ComplaintRecord,
  LunchWeeklyCollectionReport,
  LunchMonthlyCollectionReport,
  LunchDashboardMetrics,
  LunchEnrollmentItem,
  LunchPaymentItem,
  LunchSummaryStats,
  LunchExpenseItem,
  LunchFinancialSummary,
  DeletedStudentRecord,
  ArchiveRetentionPolicy,
  Book,
  BookLoan,
  LibraryStats,
  Announcement,
  PayrollRecord,
  StaffLeave,
  StudentMedicalProfile,
  ClinicVisit,
  InventoryItem,
  InventoryPurchaseRequest,
  GoodsReceivedNote,
  SupplierInvoice,
  StockMovement,
  InventoryStats,
  StockTransaction,
  FixedAsset,
  CoCurricularClub,
  DisciplineIncident,
  BroadsheetResult,
  OccurrenceRecord,
  OccurrenceDailySummary,
  GeofenceConfig,
  FeeBannerConfig,
  StudentSponsorship,
  SponsorshipStats,
  TeacherClockInRecord,
  FacultyRosterItem,
  FacultyDailyRoster,
  CurriculumTracker,
  CurriculumTrackerWeekItem,
  CreateCurriculumTrackerDTO,
  ConfirmWeekCoveredDTO,
  CurriculumSchoolSummary,
  AddDailyLogDTO,
  UpdateDailyLogDTO,
  EndorseDailyLogDTO,
  CurriculumTrackerDailyLog,
  EnrichedDailyLog,
  ParentConsentRequest,
  ParentConsentResponse,
  ParentConsentItem,
} from '../types';
function resolveApiBaseUrl(): string {
  let url = ((import.meta as any).env?.VITE_API_URL || '').trim();

  // If accidentally pasted with markdown link formatting: [url](url) or [text](url)
  const mdMatch = url.match(/\((https?:\/\/[^\s)]+)\)/);
  if (mdMatch) {
    url = mdMatch[1];
  } else if (url.startsWith('[') && url.includes(']')) {
    url = url.replace(/^\[+/, '').replace(/\]+.*$/, '');
  }

  // Remove trailing slashes
  url = url.replace(/\/+$/, '');

  // Detect native Capacitor or WebView container environment
  const isCapacitorNative = typeof window !== 'undefined' && Boolean(
    (window as any).Capacitor?.isNativePlatform?.() ||
    window.location.protocol === 'capacitor:' ||
    (window.location.hostname === 'localhost' && window.location.protocol === 'https:' && !window.location.port)
  );

  // Detect Electron desktop environment (preload API, userAgent, or local file protocol)
  const isElectron = typeof window !== 'undefined' && Boolean(
    (window as any).electronAPI ||
    (typeof navigator !== 'undefined' && navigator.userAgent && navigator.userAgent.includes('Electron')) ||
    window.location.protocol === 'file:'
  );

  // If running inside Capacitor mobile native app or Electron desktop app and no explicit external URL was provided
  if ((isCapacitorNative || isElectron) && (!url || url === '/api/v1' || url.startsWith('/'))) {
    return 'https://smartshule-vg15.onrender.com/api/v1';
  }

  // If running on legacy Render static hosting and no explicit full URL is set, fallback to companion backend
  if (!url || url === '/api/v1') {
    if (typeof window !== 'undefined' && window.location.hostname === 'smartshule-1.onrender.com') {
      return 'https://smartshule-vwhn.onrender.com/api/v1';
    }
    return url || '/api/v1';
  }

  return url;
}

const API_BASE_URL = resolveApiBaseUrl();

export const getApiBaseUrl = (): string => API_BASE_URL;

/** Resolve backend-hosted media paths when the frontend and API use different hosts. */
export const resolveMediaUrl = (value?: string): string | undefined => {
  if (!value) return undefined;
  if (/^(data:|https?:\/\/|blob:)/i.test(value)) return value;
  if (!value.startsWith('/')) return value;

  const configuredApiOrigin = API_BASE_URL.match(/^(https?:\/\/[^/]+)/i)?.[1];
  const origin = configuredApiOrigin || (typeof window !== 'undefined' ? window.location.origin : '');
  return origin ? `${origin}${value}` : value;
};

let authToken: string | null = safeStorage.getItem('smartshule_token') || null;

export const setAuthToken = (token: string | null) => {
  if (token !== authToken) resetApiRequestScope();
  authToken = token;
  if (token) {
    safeStorage.setItem('smartshule_token', token);
  } else {
    safeStorage.removeItem('smartshule_token');
    safeStorage.removeItem('token');
    safeStorage.removeItem('authToken');
  }
};

export const getStoredAuthToken = (): string | null => {
  if (authToken) return authToken;
  if (typeof window !== 'undefined') {
    return (
      safeStorage.getItem('smartshule_token') ||
      safeStorage.getItem('token') ||
      safeStorage.getItem('authToken')
    );
  }
  return null;
};

export const getDeviceFingerprint = (): string => {
  if (typeof window === 'undefined') {
    return 'WEB-CLIENT';
  }
  let fp = safeStorage.getItem('smartshule_device_fingerprint');
  if (!fp) {
    try {
      const screenSpec = `${window.screen?.width || 0}x${window.screen?.height || 0}x${window.screen?.colorDepth || 24}`;
      const navSpec = `${navigator.userAgent || ''}-${navigator.language || ''}-${navigator.hardwareConcurrency || 1}`;
      let hash = 0;
      const combined = `${screenSpec}-${navSpec}`;
      for (let i = 0; i < combined.length; i++) {
        hash = (hash << 5) - hash + combined.charCodeAt(i);
        hash |= 0;
      }
      const randomNonce = Math.random().toString(36).substring(2, 8).toUpperCase();
      fp = `DEV-${Math.abs(hash).toString(16).toUpperCase()}-${randomNonce}`;
      safeStorage.setItem('smartshule_device_fingerprint', fp);
    } catch {
      fp = `DEV-${Date.now().toString(16).toUpperCase()}`;
    }
  }
  return fp;
};

const getHeaders = () => {
  const token = getStoredAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Portal-View': ['PARENT','CURRICULUM_TEACHER'].includes(safeStorage.getItem('smartshule_active_view_mode') || '') ? (safeStorage.getItem('smartshule_active_view_mode') || 'STAFF') : 'STAFF',
    'X-Device-Fingerprint': getDeviceFingerprint(),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

const inFlightRequests = new Map<string, Promise<any>>();
const apiCache = new Map<string, { timestamp: number; data: any }>();
const CACHE_TTL_MS = 30_000; // 30 seconds for static metadata
const MAX_CACHED_RESPONSES = 100;
let dataRevision = 0;
let requestGeneration = 0;
const activeControllers = new Set<AbortController>();

function resetApiRequestScope() {
  requestGeneration++;
  for (const controller of activeControllers) controller.abort();
  activeControllers.clear();
  inFlightRequests.clear();
  clearApiCache();
}

// Async loaders must stop between requests when their account or portal changes.
export function captureApiRequestScope(): () => boolean {
  const generation = requestGeneration;
  return () => generation === requestGeneration;
}

export function setApiPortalView(mode: 'STAFF' | 'TEACHER' | 'PARENT' | 'CURRICULUM_TEACHER') {
  const previous = safeStorage.getItem('smartshule_active_view_mode') || 'STAFF';
  safeStorage.setItem('smartshule_active_view_mode', mode);
  if (previous !== mode) resetApiRequestScope();
}

export function clearApiCache(endpointPrefix?: string) {
  dataRevision++;
  // A post-save GET must not attach to an older request that began before the save.
  inFlightRequests.clear();
  if (!endpointPrefix) {
    apiCache.clear();
  } else {
    for (const key of apiCache.keys()) {
      if (key.includes(endpointPrefix)) {
        apiCache.delete(key);
      }
    }
  }
}

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
  const headers = getHeaders();
  const isCurrentScope = captureApiRequestScope();
  const readRevision = dataRevision;
  const requestKey = `${getStoredAuthToken()}::${safeStorage.getItem('smartshule_active_view_mode') || 'STAFF'}::${url}`;

  // On any mutating request, clear relevant cache so user never sees stale data
  if (method !== 'GET') {
    clearApiCache();
  }

  // Check cache for eligible GET metadata endpoints
  const isCacheable = method === 'GET' && (
    endpoint.includes('/academics/context') ||
    endpoint.includes('/academics/classes') ||
    endpoint.includes('/academics/streams') ||
    endpoint.includes('/academics/learning-areas') ||
    endpoint.includes('/academics/school') ||
    endpoint.includes('/schools')
  );

  if (isCacheable) {
    const cached = apiCache.get(requestKey);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
      return cached.data as T;
    }
  }

  // In-flight deduplication: collapse simultaneous identical GET requests into 1 network call
  if (method === 'GET') {
    const activePromise = inFlightRequests.get(requestKey);
    if (activePromise) {
      return activePromise as Promise<T>;
    }
  }

  const fetchPromise = (async () => {
    const controller = new AbortController();
    activeControllers.add(controller);
    const abort = () => controller.abort();
    let timedOut = false;
    const timer = window.setTimeout(() => { timedOut = true; controller.abort(); }, 45000);
    if (options.signal?.aborted) abort();
    options.signal?.addEventListener('abort', abort, { once: true });
    try {
      const res = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          ...headers,
          ...(options.headers || {}),
        },
      });

      if (!isCurrentScope()) throw new DOMException('Account or portal changed', 'AbortError');

      if (!res.ok) {
        // Ignore stale responses and failed login attempts. Only the current
        // authenticated session can expire the user currently on screen.
        if (res.status === 401 && headers.Authorization &&
            (!endpoint.startsWith('/auth/') || endpoint === '/auth/profile')) {
          setAuthToken(null);
          window.dispatchEvent(new Event('smartshule:session-expired'));
        }
        const errorData = await res.json().catch(() => ({}));
        let detailsMsg = '';
        if (errorData.error?.details) {
          if (Array.isArray(errorData.error.details)) {
            detailsMsg = errorData.error.details.map((d: any) => d.message || JSON.stringify(d)).join('; ');
          } else if (typeof errorData.error.details === 'string') {
            detailsMsg = errorData.error.details;
          }
        }
        const message =
          detailsMsg ||
          errorData.error?.message ||
          errorData.message ||
          `API Error: ${res.status}`;
        throw new Error(message);
      }

      const json = await res.json();
      if (!isCurrentScope()) throw new DOMException('Account or portal changed', 'AbortError');
      // Strand/sub-strand edits live under /CBC, but they are source data for
      // syllabus planning. Invalidate both views after every successful
      // curriculum or CBC curriculum mutation.
      if(method!=='GET'&&method!=='HEAD'&&json?.success!==false&&/^\/(curriculum|curriculum-tracker|curriculum-trackers|syllabus-coverage|CBC\/(?:strands|sub-strands))(\/|$)/i.test(endpoint))publishCurriculumUpdate();
      if (isCacheable && readRevision === dataRevision) {
        if (apiCache.size >= MAX_CACHED_RESPONSES) {
          apiCache.delete(apiCache.keys().next().value!);
        }
        apiCache.set(requestKey, { timestamp: Date.now(), data: json });
      }
      return json;
    } catch (error) {
      if (timedOut && isCurrentScope()) {
        throw new Error('Loading took too long. Please check your connection and try again.');
      }
      throw error;
    } finally {
      activeControllers.delete(controller);
      window.clearTimeout(timer);
      options.signal?.removeEventListener('abort', abort);
      if (method !== 'GET' && isCurrentScope()) clearApiCache();
      if (method === 'GET' && isCurrentScope() && readRevision === dataRevision) {
        inFlightRequests.delete(requestKey);
      }
    }
  })();

  if (method === 'GET') {
    inFlightRequests.set(requestKey, fetchPromise);
  }

  return fetchPromise;
}

export interface ClassTeacherAssignmentItem {
  id: string;
  schoolId: string;
  academicYearId: string;
  academicYearName?: string;
  classRoomId: string;
  className?: string;
  streamId?: string;
  streamName?: string;
  teacherId: string;
  teacherName?: string;
  teacherEmployeeNumber?: string;
  assignedByUserId?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubjectTeacherAssignmentItem {
  id: string;
  schoolId: string;
  academicYearId: string;
  academicYearName?: string;
  classRoomId?: string;
  className?: string;
  streamId?: string;
  streamName?: string;
  learningAreaId: string;
  learningAreaName?: string;
  learningAreaCode?: string;
  teacherId: string;
  teacherName?: string;
  teacherEmployeeNumber?: string;
  role: 'SUBJECT_LEAD' | 'SUBJECT_TEACHER' | 'ASSESSMENT_APPROVER';
  assignedByUserId?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MarksTemplateResult {
  filename: string;
  csvContent: string;
  studentsCount: number;
  className: string;
  streamName?: string;
  learningAreaName: string;
}

export interface MarksValidationResult {
  unchangedRows?: number;
  totalRows: number;
  validRows: number;
  missingRows: number;
  invalidRows: number;
  createsCount: number;
  updatesCount: number;
  duplicatesCount: number;
  errors: Array<{ rowNumber: number; admissionNumber: string; error: string }>;
  previewRows: Array<{
    rowNumber: number;
    studentId: string;
    admissionNumber: string;
    learnerName: string;
    score?: number;
    maxScore: number;
    performanceLevel?: string;
    teacherRemarks?: string;
    status: 'VALID' | 'MISSING' | 'INVALID' | 'UNCHANGED';
    action: 'CREATE' | 'UPDATE' | 'SKIP';
    error?: string;
    note?: string;
  }>;
}

export interface MarksCommitResult {
  success: boolean;
  totalProcessed: number;
  recordedCount: number;
  updatedCount: number;
  skippedMissingCount: number;
  message: string;
}

export interface TeacherAuthorizedClass {
  classTeacherByStream?: Record<string,boolean>;
  wholeClass?: boolean;
  subjectsByStream?: Record<string, TeacherAuthorizedSubject[]>;
  id: string;
  name: string;
  gradeLevel: string;
  streams: Array<{ id: string; name: string }>;
}

export interface TeacherAuthorizedSubject {
  id: string;
  code: string;
  name: string;
  gradeLevel?: string;
}

export interface TeacherAuthorizedContext {
  isGlobalAdmin: boolean;
  teacherId?: string;
  editableLearningAreaIds?: string[];
  teachingModel: 'CLASS_TEACHER' | 'SUBJECT_TEACHER' | 'HYBRID' | 'GLOBAL_ADMIN';
  assignedClasses: TeacherAuthorizedClass[];
  authorizedSubjectsByClass: Record<string, TeacherAuthorizedSubject[]>;
}

const coreApiService = {
  getDocumentRegistry: () => apiFetch<ApiResponse<any[]>>('/documents/registry'),
  verifyDocumentSerial: (serial:string) => apiFetch<ApiResponse<any>>(`/documents/verify/${encodeURIComponent(serial.trim())}`),
  // Health & Status Check
  checkHealth: async (): Promise<boolean> => {
    try {
      const healthUrl = API_BASE_URL.startsWith('http')
        ? `${API_BASE_URL.replace(/\/api\/v1\/?$/, '')}/health`
        : '/health';
      const res = await fetch(healthUrl);
      return res.ok;
    } catch {
      return false;
    }
  },

  // 1. Auth Endpoints
  login: async (emailOrPhone: string, password: string): Promise<ApiResponse<AuthResponse>> => {
    const res = await apiFetch<ApiResponse<AuthResponse>>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: emailOrPhone, password }),
    });
    if (res.data?.accessToken) {
      setAuthToken(res.data.accessToken);
    }
    return res;
  },

  getSetupStatus: async (): Promise<ApiResponse<{ hasAdmin: boolean; totalUsers: number }>> => {
    return apiFetch<ApiResponse<{ hasAdmin: boolean; totalUsers: number }>>('/auth/setup-status');
  },

  register: async (userData: {
    email?: string;
    password: string;
    firstName: string;
    lastName: string;
    role?: string;
    phone?: string;
    schoolId?: string;
  }): Promise<ApiResponse<AuthResponse>> => {
    return apiFetch<ApiResponse<AuthResponse>>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  refreshToken: async (refreshToken: string): Promise<ApiResponse<{ accessToken: string }>> => {
    return apiFetch<ApiResponse<{ accessToken: string }>>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  getProfile: async (): Promise<ApiResponse<AuthUser>> => {
    return apiFetch<ApiResponse<AuthUser>>('/auth/profile');
  },

  changePassword: async (data: { currentPassword?: string; newPassword: string; confirmPassword?: string }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  forgotPassword: async (emailOrPhone: string): Promise<ApiResponse<{ message?: string; debugCode?: string }>> => {
    return apiFetch<ApiResponse<{ message?: string; debugCode?: string }>>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: emailOrPhone }),
    });
  },

  resetPassword: async (data: {
    email: string;
    resetCode?: string;
    token?: string;
    newPassword: string;
  }): Promise<ApiResponse<{ message?: string }>> => {
    return apiFetch<ApiResponse<{ message?: string }>>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  verifyResetToken: async (email: string, token: string): Promise<ApiResponse<{ valid: boolean; email?: string; message?: string }>> => {
    const params = new URLSearchParams({ email, token });
    return apiFetch<ApiResponse<{ valid: boolean; email?: string; message?: string }>>(`/auth/verify-reset-token?${params.toString()}`);
  },

  // 1c. WebAuthn Biometric & Passkey Endpoints
  webAuthnGetRegistrationOptions: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/auth/webauthn/register/options', {
      method: 'POST',
    });
  },

  webAuthnVerifyRegistration: async (data: {
    response: any;
    deviceLabel?: string;
    deviceType?: string;
  }): Promise<ApiResponse<RegisteredWebAuthnCredential>> => {
    return apiFetch<ApiResponse<RegisteredWebAuthnCredential>>('/auth/webauthn/register/verify', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  webAuthnGetLoginOptions: async (identifier?: string): Promise<ApiResponse<{ options: any; hasUserCredentials: boolean }>> => {
    return apiFetch<ApiResponse<{ options: any; hasUserCredentials: boolean }>>('/auth/webauthn/login/options', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    });
  },

  webAuthnVerifyLogin: async (response: any): Promise<ApiResponse<AuthResponse>> => {
    const res = await apiFetch<ApiResponse<AuthResponse>>('/auth/webauthn/login/verify', {
      method: 'POST',
      body: JSON.stringify({ response }),
    });
    if (res.data?.accessToken) {
      setAuthToken(res.data.accessToken);
    }
    return res;
  },

  webAuthnListCredentials: async (): Promise<ApiResponse<RegisteredWebAuthnCredential[]>> => {
    return apiFetch<ApiResponse<RegisteredWebAuthnCredential[]>>('/auth/webauthn/credentials');
  },

  webAuthnDeleteCredential: async (credentialId: string): Promise<ApiResponse<{ message?: string }>> => {
    return apiFetch<ApiResponse<{ message?: string }>>(`/auth/webauthn/credentials/${credentialId}`, {
      method: 'DELETE',
    });
  },

  webAuthnCheckUserStatus: async (identifier: string): Promise<ApiResponse<WebAuthnUserStatus>> => {
    return apiFetch<ApiResponse<WebAuthnUserStatus>>('/auth/webauthn/user-status', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    });
  },


  // 1b. User Management & Access Control Endpoints
  getUsers: async (filters?: { role?: string; search?: string }): Promise<ApiResponse<ManageableUser[]>> => {
    const params = new URLSearchParams();
    if (filters?.role) params.append('role', filters.role);
    if (filters?.search) params.append('search', filters.search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiFetch<ApiResponse<ManageableUser[]>>(`/users${qs}`);
  },

  createUser: async (data: {
    email?: string;
    password: string;
    firstName: string;
    lastName: string;
    role: string;
    phone?: string;
    schoolId?: string;
    status?: string;
  }): Promise<ApiResponse<ManageableUser>> => {
    return apiFetch<ApiResponse<ManageableUser>>('/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateUser: async (
    id: string,
    data: {
      firstName?: string;
      lastName?: string;
      phone?: string;
      role?: string;
      additionalRoles?: UserRole[];
      email?: string;
      status?: string;
      schoolId?: string;
      teacherProfile?: {
        employeeNumber?: string;
        tscNumber?: string;
        qualification?: string;
        specialization?: string[] | string;
        department?: string;
        employmentType?: string;
        employmentStatus?: string;
      };
    }
  ): Promise<ApiResponse<ManageableUser>> => {
    return apiFetch<ApiResponse<ManageableUser>>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  getUserById: async (id: string): Promise<ApiResponse<ManageableUser>> => {
    return apiFetch<ApiResponse<ManageableUser>>(`/users/${id}`);
  },

  setUserStatus: async (
    id: string,
    status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE'
  ): Promise<ApiResponse<ManageableUser>> => {
    return apiFetch<ApiResponse<ManageableUser>>(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  resetUserPassword: async (id: string, newPassword: string): Promise<ApiResponse<{ message: string }>> => {
    return apiFetch<ApiResponse<{ message: string }>>(`/users/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
  },

  deleteUser: async (id: string): Promise<ApiResponse<{ message: string }>> => {
    return apiFetch<ApiResponse<{ message: string }>>(`/users/${id}`, {
      method: 'DELETE',
    });
  },

  // 2. Academic Structure Endpoints
  getSchool: async (): Promise<ApiResponse<SchoolInfo>> => {
    return apiFetch<ApiResponse<SchoolInfo>>('/academics/school');
  },

  setupSchool: async (data: Partial<SchoolInfo>): Promise<ApiResponse<SchoolInfo>> => {
    return apiFetch<ApiResponse<SchoolInfo>>('/academics/school', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getYears: async (schoolId?: string): Promise<ApiResponse<AcademicYear[]>> => {
    return apiFetch<ApiResponse<AcademicYear[]>>(`/academics/years${schoolId ? `?schoolId=${schoolId}` : ''}`);
  },

  getAcademicYears: async (schoolId?: string): Promise<ApiResponse<AcademicYear[]>> => {
    return apiFetch<ApiResponse<AcademicYear[]>>(`/academics/years${schoolId ? `?schoolId=${schoolId}` : ''}`);
  },

  createYear: async (data: {
    name: string;
    startDate: string;
    endDate: string;
    isCurrent?: boolean;
    schoolId: string;
  }): Promise<ApiResponse<AcademicYear>> => {
    return apiFetch<ApiResponse<AcademicYear>>('/academics/years', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getTerms: async (yearId?: string): Promise<ApiResponse<AcademicTerm[]>> => {
    if (yearId) {
      return apiFetch<ApiResponse<AcademicTerm[]>>(`/academics/terms/by-year/${yearId}`);
    }
    return apiFetch<ApiResponse<AcademicTerm[]>>('/academics/terms');
  },

  getAcademicTermsByYear: async (yearId: string): Promise<ApiResponse<AcademicTerm[]>> => {
    return apiFetch<ApiResponse<AcademicTerm[]>>(`/academics/terms/by-year/${yearId}`);
  },

  updateTerm: async (id: string, data: Partial<AcademicTerm>): Promise<ApiResponse<AcademicTerm>> => {
    return apiFetch<ApiResponse<AcademicTerm>>(`/academics/terms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  activateTerm: async (id: string): Promise<ApiResponse<AcademicTerm>> => {
    return apiFetch<ApiResponse<AcademicTerm>>(`/academics/terms/${id}/activate`, {
      method: 'POST',
    });
  },

  transitionTerm: async (schoolId?: string): Promise<ApiResponse<AcademicTerm>> => {
    return apiFetch<ApiResponse<AcademicTerm>>(`/academics/terms/transition${schoolId ? `?schoolId=${schoolId}` : ''}`, {
      method: 'POST',
    });
  },

  initializeTerm: async (data: {
    academicYearId: string;
    termNumber: number;
    name: string;
    startDate: string;
    endDate: string;
    isCurrent?: boolean;
    schoolId?: string;
  }): Promise<ApiResponse<AcademicTerm>> => {
    return apiFetch<ApiResponse<AcademicTerm>>('/academics/terms/initialize', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  createTerm: async (data: {
    academicYearId: string;
    termNumber: number;
    name: string;
    startDate: string;
    endDate: string;
    isCurrent?: boolean;
  }): Promise<ApiResponse<AcademicTerm>> => {
    return apiFetch<ApiResponse<AcademicTerm>>('/academics/terms', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },


  getCurrentContext: async (schoolId?: string): Promise<ApiResponse<AcademicContext>> => {
    return apiFetch<ApiResponse<AcademicContext>>(`/academics/context${schoolId ? `?schoolId=${schoolId}` : ''}`);
  },

  getClasses: async (schoolId?: string, context?:{academicYearId?:string;termId?:string}): Promise<ApiResponse<ClassRoom[]>> => {
    return apiFetch<ApiResponse<ClassRoom[]>>(`/academics/classes?${new URLSearchParams({...schoolId?{schoolId}:{},...context})}`);
  },

  createClass: async (data: {
    name: string;
    gradeLevel: string;
    educationLevel: string;
    schoolId: string;
  }): Promise<ApiResponse<ClassRoom>> => {
    return apiFetch<ApiResponse<ClassRoom>>('/academics/classes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteClass: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/academics/classes/${id}`, {
      method: 'DELETE',
    });
  },

  getStreamsByClass: async (classRoomId: string, context?:{academicYearId?:string;termId?:string}): Promise<ApiResponse<StreamItem[]>> => {
    return apiFetch<ApiResponse<StreamItem[]>>(`/academics/streams/by-class/${classRoomId}?${new URLSearchParams(context as Record<string,string>)}`);
  },

  createStream: async (data: {
    classRoomId: string;
    name: string;
    capacity: number;
    classTeacherId?: string;
  }): Promise<ApiResponse<StreamItem>> => {
    return apiFetch<ApiResponse<StreamItem>>('/academics/streams', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteStream: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/academics/streams/${id}`, {
      method: 'DELETE',
    });
  },

  getLearningAreas: async (params?: { gradeLevel?: string; schoolId?: string; classroomId?: string; streamId?:string; globalSubjectId?: string;academicYearId?:string;termId?:string }): Promise<ApiResponse<BackendLearningArea[]>> => {
    const q = new URLSearchParams();
    if (params?.gradeLevel) q.append('gradeLevel', params.gradeLevel);
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.classroomId) q.append('classroomId', params.classroomId);
    if(params?.streamId)q.append('streamId',params.streamId);
    if (params?.globalSubjectId) q.append('globalSubjectId', params.globalSubjectId);
    if(params?.academicYearId)q.append('academicYearId',params.academicYearId);if(params?.termId)q.append('termId',params.termId);
    return apiFetch<ApiResponse<BackendLearningArea[]>>(`/academics/learning-areas?${q.toString()}`);
  },

  getGlobalSubjects: async (schoolId?: string): Promise<ApiResponse<any[]>> => {
    const q = new URLSearchParams();
    if (schoolId) q.append('schoolId', schoolId);
    return apiFetch<ApiResponse<any[]>>(`/academics/global-subjects?${q.toString()}`);
  },

  createLearningArea: async (data: {
    name: string;
    code: string;
    gradeLevel: string;
    educationLevel: string;
    isElective?: boolean;
    schoolId: string;
    teacherId?: string;
    globalSubjectId?: string;
  }): Promise<ApiResponse<BackendLearningArea>> => {
    return apiFetch<ApiResponse<BackendLearningArea>>('/academics/learning-areas', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteLearningArea: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/academics/learning-areas/${id}`, {
      method: 'DELETE',
    });
  },

  // Teacher Assignments & Reassignments
  assignClassTeacher: async (data: {
    schoolId: string;
    academicYearId: string;
    classRoomId: string;
    streamId?: string;
    teacherId: string;
    effectiveFrom?: string;
    reason?: string;
  }): Promise<ApiResponse<ClassTeacherAssignmentItem>> => {
    return apiFetch<ApiResponse<ClassTeacherAssignmentItem>>('/academics/class-teacher', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  getClassTeacherAssignments: async (params?: {
    schoolId?: string;
    academicYearId?: string;
    classRoomId?: string;
    streamId?: string;
    teacherId?: string;
    isActive?: boolean;
  }): Promise<ApiResponse<ClassTeacherAssignmentItem[]>> => {
    const q = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') q.append(k, String(v));
      });
    }
    return apiFetch<ApiResponse<ClassTeacherAssignmentItem[]>>(`/academics/class-teacher?${q.toString()}`);
  },

  assignSubjectTeacher: async (data: {
    schoolId: string;
    academicYearId: string;
    classRoomId?: string;
    streamId?: string;
    learningAreaId: string;
    teacherId: string;
    role?: string;
    effectiveFrom?: string;
  }): Promise<ApiResponse<SubjectTeacherAssignmentItem>> => {
    return apiFetch<ApiResponse<SubjectTeacherAssignmentItem>>('/academics/subject-assignments', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  getSubjectTeacherAssignments: async (params?: {
    schoolId?: string;
    academicYearId?: string;
    classRoomId?: string;
    streamId?: string;
    learningAreaId?: string;
    teacherId?: string;
    role?: string;
    isActive?: boolean;
  }): Promise<ApiResponse<SubjectTeacherAssignmentItem[]>> => {
    const q = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') q.append(k, String(v));
      });
    }
    return apiFetch<ApiResponse<SubjectTeacherAssignmentItem[]>>(`/academics/subject-assignments?${q.toString()}`);
  },

  deleteSubjectTeacherAssignment: async (id: string, effectiveTo?: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/academics/subject-assignments/${id}`, {
      method: 'DELETE',
      body: effectiveTo ? JSON.stringify({ effectiveTo }) : undefined
    });
  },

  getTeacherAuthorizedContext: async (academicYearId?: string, termId?: string): Promise<ApiResponse<TeacherAuthorizedContext>> => {
    const q = new URLSearchParams({...academicYearId?{academicYearId}:{},...termId?{termId}:{}});
    return apiFetch<ApiResponse<TeacherAuthorizedContext>>(`/academics/teacher/authorized-context?${q}`);
  },

  // 3. Students & Guardians Endpoints
  getAssessmentRoster: async(filters:Record<string,any>={}):Promise<ApiResponse<any[]>>=>{
    const query=new URLSearchParams(Object.entries(filters).filter(([,value])=>value!==undefined&&value!=='').map(([key,value])=>[key,String(value)]));
    return apiFetch<ApiResponse<any[]>>(`/students/assessment-roster?${query}`);
  },
  getStudents: async (filters?: {
    schoolId?: string;
    gradeLevel?: string;
    classroomId?: string;
    streamId?: string;
    academicYearId?: string;
    search?: string;
    limit?: number;
    offset?: number;
    page?: number;
    [key: string]: any;
  }): Promise<ApiResponse<any[]>> => {
    const q = new URLSearchParams();
    if (filters?.schoolId) q.append('schoolId', filters.schoolId);
    if (filters?.gradeLevel) q.append('gradeLevel', filters.gradeLevel);
    if (filters?.classroomId) q.append('classroomId', filters.classroomId);
    if (filters?.streamId) q.append('streamId', filters.streamId);
    if (filters?.academicYearId) q.append('academicYearId', filters.academicYearId);
    if (filters?.termId) q.append('termId', filters.termId);
    if (filters?.search) q.append('search', filters.search);
    if (filters?.limit) q.append('limit', String(filters.limit));
    if (filters?.offset) q.append('offset', String(filters.offset));
    if (filters?.page) q.append('page', String(filters.page));
    return apiFetch<ApiResponse<any[]>>(`/students?${q.toString()}`);
  },

  getStudentById: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/${id}`);
  },

  registerStudent: async (data: {
    admissionNumber?: string;
    upiNumber?: string;
    firstName: string;
    middleName?: string;
    lastName: string;
    dateOfBirth: string;
    gender: 'MALE' | 'FEMALE' | 'OTHER' | string;
    gradeLevel?: string;
    classroomId?: string;
    streamId?: string;
    schoolId?: string;
    academicYearId?: string;
    termId?: string;
    medicalConditions?: string;
    specialNeeds?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    admissionFee?: number;
    guardian?: {
      firstName: string;
      lastName: string;
      email?: string;
      phone?: string;
      phoneNumber?: string;
      nationalId?: string;
      relationship?: string;
      emergencyContact?: string;
      occupation?: string;
      [key: string]: any;
    };
    [key: string]: any;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/students', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateStudent: async (id: string, data: Partial<any>): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  linkGuardian: async (studentId: string, guardianId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/students/link-guardian', {
      method: 'POST',
      body: JSON.stringify({ studentId, guardianId }),
    });
  },

  searchParents: async (query?: string, schoolId?: string): Promise<ApiResponse<any>> => {
    const params = new URLSearchParams();
    if (query) params.append('q', query);
    if (schoolId) params.append('schoolId', schoolId);
    return apiFetch<ApiResponse<any>>(`/students/guardians/search?${params.toString()}`);
  },

  linkParentToLearners: async (data: {
    parentUserId: string;
    studentIds: string[];
    relationship?: string;
    isPrimary?: boolean;
    canViewAcademics?: boolean;
    canViewFinances?: boolean;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/students/guardians/link-learners', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  createAndLinkParent: async (data: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    nationalId?: string;
    relationship?: string;
    studentId: string;
    isPrimary?: boolean;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/students/guardians/create-and-link', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  unlinkParentFromLearner: async (data: {
    parentUserId: string;
    studentId: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/students/guardians/unlink-learner', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getParentFamilyTree: async (parentUserId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/guardians/${parentUserId}/family-tree`);
  },

  resolveDuplicateParents: async (data: {
    primaryUserId: string;
    duplicateUserIds: string[];
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/students/guardians/resolve-duplicate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteStudent: async (id: string, reason?: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/${id}`, {
      method: 'DELETE',
      body: reason ? JSON.stringify({ reason }) : undefined,
    });
  },

  getArchiveRetentionPolicy: async (): Promise<ApiResponse<ArchiveRetentionPolicy>> => {
    return apiFetch<ApiResponse<ArchiveRetentionPolicy>>('/students/deleted/retention-policy');
  },

  saveArchiveRetentionPolicy: async (input: { retentionDays: number; autoDeleteEnabled: boolean; applyToExisting: boolean }): Promise<ApiResponse<ArchiveRetentionPolicy>> => {
    return apiFetch<ApiResponse<ArchiveRetentionPolicy>>('/students/deleted/retention-policy', { method: 'PUT', body: JSON.stringify(input) });
  },

  getDeletedStudents: async (filters?: {
    schoolId?: string;
    gradeLevel?: string;
    search?: string;
    limit?: number;
    page?: number;
    [key: string]: any;
  }): Promise<ApiResponse<DeletedStudentRecord[]>> => {
    const q = new URLSearchParams();
    if (filters?.schoolId) q.append('schoolId', filters.schoolId);
    if (filters?.gradeLevel) q.append('gradeLevel', filters.gradeLevel);
    if (filters?.search) q.append('search', filters.search);

    if (filters?.limit) q.append('limit', String(filters.limit));

    if (filters?.page) q.append('page', String(filters.page));
    return apiFetch<ApiResponse<DeletedStudentRecord[]>>(`/students/deleted?${q.toString()}`);
  },

  getDeletedStudentById: async (id: string): Promise<ApiResponse<DeletedStudentRecord>> => {
    return apiFetch<ApiResponse<DeletedStudentRecord>>(`/students/deleted/${id}`);
  },

  restoreStudent: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/deleted/${id}/restore`, {
      method: 'POST',
    });
  },

  withdrawStudent: async (
    id: string,
    data: {
      withdrawalDate?: string;
      reason?: string;
      destinationSchool?: string;
      notes?: string;
    }
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/${id}/withdraw`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  suspendStudent: async (id: string, reason?: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/${id}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  reactivateStudent: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/${id}/reactivate`, {
      method: 'POST',
    });
  },

  permanentDeleteStudent: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/deleted/${id}/permanent-delete`, {
      method: 'POST',
    });
  },

  getArchiveCompletenessReport: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/deleted/${id}/completeness`);
  },

  promoteStudent: async (
    id: string,
    data: {
      targetGradeLevel?: string;
      targetAcademicYearId?: string;
      targetTermId?: string;
      targetClassroomId?: string;
      targetStreamId?: string;
      carryForwardBalance?: boolean;
      teacherContinuityMode?: 'FOLLOW_COHORT' | 'DESTINATION_DEFAULT' | 'LEAVE_PENDING';
    }
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/students/${id}/promote`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  promoteStudentsBulk: async (data: {
    studentIds: string[];
    targetGradeLevel?: string;
    targetAcademicYearId?: string;
    targetTermId?: string;
    targetClassroomId?: string;
    targetStreamId?: string;
    carryForwardBalance?: boolean;
    teacherContinuityMode?: 'FOLLOW_COHORT' | 'DESTINATION_DEFAULT' | 'LEAVE_PENDING';
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/students/promote-bulk', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // 4. Teachers & Staff Endpoints
  getMyTeacherProfile: async (): Promise<ApiResponse<TeacherProfileData>> => {
    return apiFetch<ApiResponse<TeacherProfileData>>('/teachers/me/profile');
  },

  updateMyTeacherProfile: async (data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    residentialAddress?: string;
    tscNumber?: string;
    employeeNumber?: string;
    qualification?: string;
    dateOfBirth?: string;
    gender?: string;
    nationalId?: string;
    employmentDate?: string;
    employmentType?: string;
    employmentStatus?: string;
    department?: string;
    specialization?: string[];
    emergencyContact?: TeacherEmergencyContact;
    profilePhotoUrl?: string;
  }): Promise<ApiResponse<TeacherProfileData>> => {
    return apiFetch<ApiResponse<TeacherProfileData>>('/teachers/me/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  submitTeacherCorrectionRequest: async (data: {
    fieldName: string;
    proposedValue: string;
    reason: string;
    evidenceUrl?: string;
  }): Promise<ApiResponse<TeacherCorrectionRequest>> => {
    return apiFetch<ApiResponse<TeacherCorrectionRequest>>('/teachers/me/correction-requests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getMyTeacherCorrectionRequests: async (): Promise<ApiResponse<TeacherCorrectionRequest[]>> => {
    return apiFetch<ApiResponse<TeacherCorrectionRequest[]>>('/teachers/me/correction-requests');
  },

  listTeacherCorrectionRequests: async (status?: string, schoolId?: string): Promise<ApiResponse<TeacherCorrectionRequest[]>> => {
    const q = new URLSearchParams();
    if (status) q.append('status', status);
    if (schoolId) q.append('schoolId', schoolId);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<ApiResponse<TeacherCorrectionRequest[]>>(`/teachers/correction-requests${qs}`);
  },

  reviewTeacherCorrectionRequest: async (
    id: string,
    action: 'APPROVE' | 'REJECT',
    remarks?: string
  ): Promise<ApiResponse<TeacherCorrectionRequest>> => {
    return apiFetch<ApiResponse<TeacherCorrectionRequest>>(`/teachers/correction-requests/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ action, remarks }),
    });
  },

  getTeacherAuditHistory: async (teacherId: string): Promise<ApiResponse<any[]>> => {
    return apiFetch<ApiResponse<any[]>>(`/teachers/${teacherId}/audit-history`);
  },

  adminUpdateTeacherProfile: async (id: string, data: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/teachers/${id}/admin-profile`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  getTeachers: async (schoolId?: string): Promise<ApiResponse<any[]>> => {
    const query = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : '';
    return apiFetch<ApiResponse<any[]>>(`/teachers${query}`);
  },

  getTeacherById: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/teachers/${id}`);
  },

  registerTeacher: async (data: {
    email?: string;
    password?: string;
    nationalId?: string;
    firstName: string;
    lastName: string;
    phone?: string;
    schoolId?: string;
    role?: string;
    tscNumber?: string;
    employeeNumber?: string;
    specialization?: string[];
    assignedClassStreamIds?: string[];
    qualification?: string;
    department?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/teachers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },


  getAdmissionsEnquiries: async (query: { page: number; limit: number; status?: AdmissionEnquiryStatus; search?: string }): Promise<ApiResponse<EnquiryInbox>> => {
    const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) });
    if (query.status) params.set('status', query.status);
    if (query.search) params.set('search', query.search);
    return apiFetch(`/enquiries?${params}`);
  },
  getAdmissionsEnquiry: async (id: string): Promise<ApiResponse<AdmissionEnquiry>> => apiFetch(`/enquiries/${encodeURIComponent(id)}`),
  updateAdmissionsEnquiry: async (id: string, input: { version: number; status?: AdmissionEnquiryStatus; note?: string }): Promise<ApiResponse<AdmissionEnquiry>> => apiFetch(`/enquiries/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),

  replyToAdmissionsEnquiry: async (id: string, input: { version: number; requestId: string; subject: string; message: string; statusAfterReply: 'AWAITING_PARENT' | 'RESOLVED' }): Promise<ApiResponse<EnquiryReplyResponse>> => apiFetch(`/enquiries/${encodeURIComponent(id)}/replies`, { method: 'POST', body: JSON.stringify(input) }),

  sendEnquiry: async (data: { name: string; email: string; phone?: string; message: string }): Promise<ApiResponse<{ reference: string }>> => {
    return apiFetch<ApiResponse<{ reference: string }>>('/enquiries', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  sendOnboardingEmail: async (data: {
    to: string;
    subject: string;
    body: string;
    htmlBody?: string;
  }): Promise<ApiResponse<{ success: boolean; from?: string; messageId?: string }>> => {
    return apiFetch<ApiResponse<{ success: boolean; from?: string; messageId?: string }>>('/onboarding/send-email', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateTeacherProfile: async (
    id: string,
    data: {
      firstName?: string;
      lastName?: string;
      phone?: string;
      email?: string;
      role?: string;
      tscNumber?: string;
      employeeNumber?: string;
      specialization?: string[];
      qualification?: string;
    }
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/teachers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  assignStreamToTeacher: async (teacherId: string, streamId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/teachers/assign-stream', {
      method: 'POST',
      body: JSON.stringify({ teacherId, streamId }),
    });
  },

  deleteTeacher: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/teachers/${id}`, {
      method: 'DELETE',
    });
  },

  // 5. CBC Competency Assessment Endpoints
  createStrand: async (data: {
    learningAreaId: string;
    gradeLevel: string;
    code: string;
    title: string;
    description?: string;
  }): Promise<ApiResponse<BackendStrand>> => {
    return apiFetch<ApiResponse<BackendStrand>>('/CBC/strands', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateStrand: async (
    id: string,
    data: Partial<{
      learningAreaId: string;
      gradeLevel: string;
      code: string;
      title: string;
      description: string;
    }>
  ): Promise<ApiResponse<BackendStrand>> => {
    return apiFetch<ApiResponse<BackendStrand>>(`/CBC/strands/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  getStrandsByLearningArea: async (
    learningAreaId: string,
    gradeLevel?: string, context?:{academicYearId?:string;termId?:string}
  ): Promise<ApiResponse<BackendStrand[]>> => {
    const q = '?'+new URLSearchParams({...gradeLevel?{gradeLevel}:{},...context});
    return apiFetch<ApiResponse<BackendStrand[]>>(`/CBC/strands/by-learning-area/${learningAreaId}${q}`);
  },

  deleteStrand: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/CBC/strands/${id}`, {
      method: 'DELETE',
    });
  },

  createSubStrand: async (data: {
    strandId: string;
    code: string;
    title: string;
    specificLearningOutcomes?: string[];
    suggestedExperiences?: string[];
  }): Promise<ApiResponse<BackendSubStrand>> => {
    return apiFetch<ApiResponse<BackendSubStrand>>('/CBC/sub-strands', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateSubStrand: async (
    id: string,
    data: Partial<{
      strandId: string;
      code: string;
      title: string;
      specificLearningOutcomes: string[];
      suggestedExperiences?: string[];
    }>
  ): Promise<ApiResponse<BackendSubStrand>> => {
    return apiFetch<ApiResponse<BackendSubStrand>>(`/CBC/sub-strands/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  getSubStrandsByStrand: async (strandId: string, context?:{academicYearId?:string;termId?:string}): Promise<ApiResponse<BackendSubStrand[]>> => {
    return apiFetch<ApiResponse<BackendSubStrand[]>>(`/CBC/sub-strands/by-strand/${strandId}?${new URLSearchParams(context as Record<string,string>)}`);
  },

  deleteSubStrand: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/CBC/sub-strands/${id}`, {
      method: 'DELETE',
    });
  },

  recordFormativeAssessment: async (data: {
    learningDetails?:AssessmentRecord['learningDetails'];
    studentId: string;
    teacherId: string;
    learningAreaId: string;
    subStrandId: string;
    termId: string;
    academicYearId: string;
    assessmentDate: string;
    assessmentMethod: string;
    performanceLevel: string;
    specificOutcomeTested: string;
    teacherRemarks?: string;
    evidenceNotes?: string;
    targetedCompetencies?: string[];
    valuesObserved?: string[];
  }): Promise<ApiResponse<BackendFormativeAssessment>> => {
    return apiFetch<ApiResponse<BackendFormativeAssessment>>('/CBC/formative', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  listFormatives: async (params?: {
    studentId?: string;
    learningAreaId?: string;
    termId?: string;
    academicYearId?: string;
    subStrandId?: string;
  }): Promise<ApiResponse<BackendFormativeAssessment[]>> => {
    const q = new URLSearchParams();
    if (params?.studentId) q.append('studentId', params.studentId);
    if (params?.learningAreaId) q.append('learningAreaId', params.learningAreaId);
    if (params?.termId) q.append('termId', params.termId);
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    if (params?.subStrandId) q.append('subStrandId', params.subStrandId);
    return apiFetch<ApiResponse<BackendFormativeAssessment[]>>(`/CBC/formative?${q.toString()}`);
  },

  deleteFormative: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/CBC/formative/${id}`, {
      method: 'DELETE',
    });
  },

  recordSummativeAssessment: async (data: {
    studentId: string;
    teacherId: string;
    learningAreaId: string;
    termId: string;
    academicYearId: string;
    strandScores: Array<{
      strandId: string;
      performanceLevel: string;
      rawScore?: number;
      maxScore?: number;
    }>;
    overallPerformanceLevel: string;
    teacherRemarks: string;
    evaluationDate: string;
  }): Promise<ApiResponse<BackendSummativeAssessment>> => {
    return apiFetch<ApiResponse<BackendSummativeAssessment>>('/CBC/summative', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  recordSummativeBatch: async (data: { assessments: any[] }): Promise<ApiResponse<BackendSummativeAssessment[]>> => {
    return apiFetch<ApiResponse<BackendSummativeAssessment[]>>('/CBC/summative/batch', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getMarksTemplate: async (params: {
    schoolId?: string;
    academicYearId: string;
    termId: string;
    classRoomId: string;
    streamId?: string;
    learningAreaId: string;
    assessmentType?: string;
    maxScore?: number;
  }): Promise<ApiResponse<MarksTemplateResult>> => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.append(k, String(v));
    });
    return apiFetch<ApiResponse<MarksTemplateResult>>(`/cbc/marks-template?${q.toString()}`);
  },

  validateMarksUpload: async (data: {
    assessmentType?: 'SUMMATIVE' | 'FORMATIVE';
    subStrandId?: string;
    specificOutcomeTested?: string;
    assessmentDate?: string;
    assessmentMethod?: 'OBSERVATION' | 'WRITTEN_TEST' | 'PRACTICAL_WORK' | 'PROJECT' | 'PORTFOLIO' | 'ORAL_QUESTIONING' | 'SELF_PEER_ASSESSMENT';
    schoolId?: string;
    academicYearId: string;
    termId: string;
    classRoomId: string;
    streamId?: string;
    learningAreaId: string;
    maxScore?: number;
    rows: Array<{
      admissionNumber: string;
      learnerName?: string;
      score?: string | number;
      maxScore?: string | number;
      performanceLevel?: string;
      teacherRemarks?: string;
    }>;
  }): Promise<ApiResponse<MarksValidationResult>> => {
    return apiFetch<ApiResponse<MarksValidationResult>>('/cbc/marks-upload/validate', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  commitMarksUpload: async (data: {
    assessmentType?: 'SUMMATIVE' | 'FORMATIVE';
    subStrandId?: string;
    specificOutcomeTested?: string;
    assessmentDate?: string;
    assessmentMethod?: 'OBSERVATION' | 'WRITTEN_TEST' | 'PRACTICAL_WORK' | 'PROJECT' | 'PORTFOLIO' | 'ORAL_QUESTIONING' | 'SELF_PEER_ASSESSMENT';
    schoolId?: string;
    academicYearId: string;
    termId: string;
    classRoomId: string;
    streamId?: string;
    learningAreaId: string;
    maxScore?: number;
    rows: Array<{
      admissionNumber: string;
      learnerName?: string;
      score?: string | number;
      maxScore?: string | number;
      performanceLevel?: string;
      teacherRemarks?: string;
    }>;
  }): Promise<ApiResponse<MarksCommitResult>> => {
    return apiFetch<ApiResponse<MarksCommitResult>>('/cbc/marks-upload/commit', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  listSummatives: async (params?: {
    studentId?: string;
    learningAreaId?: string;
    termId?: string;
    academicYearId?: string;
  }): Promise<ApiResponse<BackendSummativeAssessment[]>> => {
    const q = new URLSearchParams();
    if (params?.studentId) q.append('studentId', params.studentId);
    if (params?.learningAreaId) q.append('learningAreaId', params.learningAreaId);
    if (params?.termId) q.append('termId', params.termId);
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    return apiFetch<ApiResponse<BackendSummativeAssessment[]>>(`/CBC/summative?${q.toString()}`);
  },

  deleteSummative: async (id: string): Promise<ApiResponse<void>> => {
    return apiFetch<ApiResponse<void>>(`/CBC/summative/${id}`, {
      method: 'DELETE',
    });
  },

  generateReportCard: async (data: {
    studentId: string;
    termId: string;
    academicYearId: string;
    classTeacherRemarks: string;
    headTeacherRemarks: string;
    closingDate?: string;
    nextTermOpeningDate?: string;
  }): Promise<ApiResponse<CBCReportCardData>> => {
    return apiFetch<ApiResponse<CBCReportCardData>>('/CBC/report-cards/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getLearnerReportHistory: async (studentId: string): Promise<ApiResponse<LearnerReportCardHistory[]>> => {
    return apiFetch<ApiResponse<LearnerReportCardHistory[]>>(`/CBC/report-cards/history?studentId=${encodeURIComponent(studentId)}`);
  },

  getReportCard: async (
    studentId: string,
    termId: string,
    academicYearId: string
  ): Promise<ApiResponse<CBCReportCardData>> => {
    return apiFetch<ApiResponse<CBCReportCardData>>(
      `/CBC/report-cards?studentId=${studentId}&termId=${termId}&academicYearId=${academicYearId}`
    );
  },

  getCBCAnalytics: async (params?: {
    gradeLevel?: string;
    learningAreaId?: string;
    termId?: string;
    academicYearId?: string;
  }): Promise<ApiResponse<any>> => {
    const q = new URLSearchParams();
    if (params?.gradeLevel) q.append('gradeLevel', params.gradeLevel);
    if (params?.learningAreaId) q.append('learningAreaId', params.learningAreaId);
    if (params?.termId) q.append('termId', params.termId);
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    return apiFetch<ApiResponse<any>>(`/CBC/analytics?${q.toString()}`);
  },

  // 5b. 2027 Assessment Tools Suite Endpoints
  getAssessmentReportingRecords: (filters: {academicYearId: string; termId?: string}) => apiFetch<ApiResponse<AssessmentReportRecord[]>>(`/CBC/tools/reports?${new URLSearchParams(Object.entries(filters).filter(([,value]) => Boolean(value)) as [string,string][]).toString()}`),
  getAssessmentToolsSummary: async (params?: {
    academicYearId?: string;
    termId?: string;
  }): Promise<ApiResponse<AssessmentToolsSummaryData>> => {
    const q = new URLSearchParams();
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    if (params?.termId) q.append('termId', params.termId);
    const qs = q.toString();
    return apiFetch<ApiResponse<AssessmentToolsSummaryData>>(`/CBC/tools/summary${qs ? `?${qs}` : ''}`);
  },

  listAssessmentToolSessions: async (params?: {
    academicYearId?: string;
    termId?: string;
    classRoomId?: string;
    streamId?: string;
    learningAreaId?: string;
    toolType?: string;
    status?: string;
    studentId?: string;
  }): Promise<ApiResponse<AssessmentToolSession[]>> => {
    const q = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) q.append(k, v);
      });
    }
    const qs = q.toString();
    return apiFetch<ApiResponse<AssessmentToolSession[]>>(`/CBC/tools/sessions${qs ? `?${qs}` : ''}`);
  },

  getAssessmentToolSession: async (id: string): Promise<ApiResponse<AssessmentToolSession>> => {
    return apiFetch<ApiResponse<AssessmentToolSession>>(`/CBC/tools/sessions/${encodeURIComponent(id)}`);
  },

  createAssessmentToolSession: async (payload: Partial<AssessmentToolSession>): Promise<ApiResponse<AssessmentToolSession>> => {
    return apiFetch<ApiResponse<AssessmentToolSession>>('/CBC/tools/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAssessmentToolSession: async (
    id: string,
    payload: Partial<AssessmentToolSession>
  ): Promise<ApiResponse<AssessmentToolSession>> => {
    return apiFetch<ApiResponse<AssessmentToolSession>>(`/CBC/tools/sessions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  reviewAssessmentToolSession: async (
    id: string,
    payload: { decision: 'APPROVE' | 'RETURN_FOR_REVISION'; parentVisible?: boolean; reviewComments?: string }
  ): Promise<ApiResponse<AssessmentToolSession>> => {
    return apiFetch<ApiResponse<AssessmentToolSession>>(`/CBC/tools/sessions/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteAssessmentToolSession: async (id: string): Promise<ApiResponse<void>> => {
    return apiFetch<ApiResponse<void>>(`/CBC/tools/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getLearnerAssessmentPortfolio: async (studentId: string): Promise<ApiResponse<LearnerAssessmentPortfolio>> => {
    return apiFetch<ApiResponse<LearnerAssessmentPortfolio>>(`/CBC/tools/portfolio/${encodeURIComponent(studentId)}`);
  },

  // 6. Schemes of Work & Lesson Plans Endpoints
  createScheme: async (data: any): Promise<ApiResponse<SchemeOfWork>> => {
    return apiFetch<ApiResponse<SchemeOfWork>>('/curriculum/schemes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  addSchemeEntry: async (schemeId: string, entry: SchemeEntry, context?:{academicYearId:string;termId:string}): Promise<ApiResponse<SchemeOfWork>> => {
    return apiFetch<ApiResponse<SchemeOfWork>>(`/curriculum/schemes/${schemeId}/entries${context?'?'+new URLSearchParams(context):''}`, {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  },

  submitScheme: async (schemeId: string, context?:{academicYearId:string;termId:string}): Promise<ApiResponse<SchemeOfWork>> => {
    return apiFetch<ApiResponse<SchemeOfWork>>(`/curriculum/schemes/${schemeId}/submit${context?'?'+new URLSearchParams(context):''}`, {
      method: 'POST',
    });
  },

  reviewScheme: async (
    schemeId: string,
    review: { approved: boolean; remarks: string },
    context?: { academicYearId: string; termId: string }
  ): Promise<ApiResponse<SchemeOfWork>> => {
    return apiFetch<ApiResponse<SchemeOfWork>>(`/curriculum/schemes/${schemeId}/review${context ? '?' + new URLSearchParams(context) : ''}`, {
      method: 'POST',
      body: JSON.stringify(review),
    });
  },

  getSchemes: async (params?: {
    teacherId?: string;
    learningAreaId?: string;
    termId?: string;
    academicYearId?: string;
  }): Promise<ApiResponse<SchemeOfWork[]>> => {
    const q = new URLSearchParams();
    if (params?.teacherId) q.append('teacherId', params.teacherId);
    if (params?.learningAreaId) q.append('learningAreaId', params.learningAreaId);
    if (params?.termId) q.append('termId', params.termId);
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    return apiFetch<ApiResponse<SchemeOfWork[]>>(`/curriculum/schemes?${q.toString()}`);
  },

  getSchemeById: async (id: string): Promise<ApiResponse<SchemeOfWork>> => {
    return apiFetch<ApiResponse<SchemeOfWork>>(`/curriculum/schemes/${id}`);
  },

  deleteScheme: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/curriculum/schemes/${id}`, {
      method: 'DELETE',
    });
  },

  createLessonPlan: async (data: any): Promise<ApiResponse<LessonPlan>> => {
    return apiFetch<ApiResponse<LessonPlan>>('/curriculum/lesson-plans', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getLessonPlans: async (params?: {
    teacherId?: string;
    learningAreaId?: string;
    classRoomId?: string;
  }): Promise<ApiResponse<LessonPlan[]>> => {
    const q = new URLSearchParams();
    if (params?.teacherId) q.append('teacherId', params.teacherId);
    if (params?.learningAreaId) q.append('learningAreaId', params.learningAreaId);
    if (params?.classRoomId) q.append('classRoomId', params.classRoomId);
    return apiFetch<ApiResponse<LessonPlan[]>>(`/curriculum/lesson-plans?${q.toString()}`);
  },

  getLessonPlanById: async (id: string): Promise<ApiResponse<LessonPlan>> => {
    return apiFetch<ApiResponse<LessonPlan>>(`/curriculum/lesson-plans/${id}`);
  },

  getLessonAssessmentContext: async (id:string,context?:{academicYearId:string;termId:string}):Promise<ApiResponse<{classRoomId:string;streamId?:string;className?:string;streamName?:string;academicYearId:string;termId:string;schemeLinked?:boolean;submissionIssue?:string;students:Array<{id:string;name:string;admissionNumber:string}>;rubric:NonNullable<LessonPlan['assessmentRubric']>}>> => apiFetch(`/curriculum/lesson-plans/${id}/assessment-context${context?'?'+new URLSearchParams(context):''}`),
  saveLessonAfterClass: async (id:string,data:Record<string,unknown>,context?:{academicYearId:string;termId:string}):Promise<ApiResponse<any>> => apiFetch(`/curriculum/lesson-plans/${id}/after-class${context?'?'+new URLSearchParams(context):''}`,{method:'POST',body:JSON.stringify(data)}),

  deleteLessonPlan: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/curriculum/lesson-plans/${id}`, {
      method: 'DELETE',
    });
  },

  submitLessonPlan: async (id: string): Promise<ApiResponse<LessonPlan>> => {
    return apiFetch<ApiResponse<LessonPlan>>(`/curriculum/lesson-plans/${id}/submit`, {
      method: 'POST',
    });
  },

  submitCoverageDraft: async (id: string, revision: number): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/curriculum/schemes/${id}/allocations/submit`, {
      method: 'POST', body: JSON.stringify({ revision }),
    });
  },

  reviewCoverageDraft: async (id: string, data: { revision: number; approved: boolean; remarks: string }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/curriculum/schemes/${id}/allocations/review`, {
      method: 'POST', body: JSON.stringify(data),
    });
  },

  reviewLessonPlan: async (id: string, data: { approved: boolean; remarks: string }): Promise<ApiResponse<LessonPlan>> => {
    return apiFetch<ApiResponse<LessonPlan>>(`/curriculum/lesson-plans/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Records of Work (Teacher Diary)
  getRecordsOfWork: async (params?: Record<string, any>): Promise<ApiResponse<RecordOfWork[]>> => {
    let url = '/curriculum/records-of-work';
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          searchParams.append(key, String(val));
        }
      });
      const queryStr = searchParams.toString();
      if (queryStr) {
        url += `?${queryStr}`;
      }
    }
    return apiFetch<ApiResponse<RecordOfWork[]>>(url);
  },

  getRecordOfWorkById: async (id: string): Promise<ApiResponse<RecordOfWork>> => {
    return apiFetch<ApiResponse<RecordOfWork>>(`/curriculum/records-of-work/${id}`);
  },

  createRecordOfWork: async (data: Partial<RecordOfWork>): Promise<ApiResponse<RecordOfWork>> => {
    return apiFetch<ApiResponse<RecordOfWork>>('/curriculum/records-of-work', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateRecordOfWork: async (id: string, data: Partial<RecordOfWork>): Promise<ApiResponse<RecordOfWork>> => {
    return apiFetch<ApiResponse<RecordOfWork>>(`/curriculum/records-of-work/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  submitRecordOfWork: async (id: string): Promise<ApiResponse<RecordOfWork>> => {
    return apiFetch<ApiResponse<RecordOfWork>>(`/curriculum/records-of-work/${id}/submit`, {
      method: 'POST',
    });
  },

  approveRecordOfWork: async (id: string, data?: { remarks?: string }): Promise<ApiResponse<RecordOfWork>> => {
    return apiFetch<ApiResponse<RecordOfWork>>(`/curriculum/records-of-work/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  returnRecordOfWork: async (id: string, data: { reason: string }): Promise<ApiResponse<RecordOfWork>> => {
    return apiFetch<ApiResponse<RecordOfWork>>(`/curriculum/records-of-work/${id}/return`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  overrideRecordOfWork: async (id: string, data: { reason: string; status?: string }): Promise<ApiResponse<RecordOfWork>> => {
    return apiFetch<ApiResponse<RecordOfWork>>(`/curriculum/records-of-work/${id}/override`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  exemptPreviousWeekForNoInstruction: async (id:string,reason:string):Promise<ApiResponse<{weekNumber:number;status:'EXEMPTED';reason:string;trackerId:string}>> => {
    return apiFetch(`/curriculum/records-of-work/${id}/exempt-previous-week`,{method:'POST',body:JSON.stringify({reason})});
  },

  deleteRecordOfWork: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/curriculum/records-of-work/${id}`, {
      method: 'DELETE',
    });
  },

  getRecordOfWorkSummary: async (params?: { schoolId?: string; term?: string; academicYear?: string }): Promise<ApiResponse<RecordOfWorkSummary>> => {
    let url = '/curriculum/records-of-work/summary';
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val) searchParams.append(key, String(val));
      });
      const queryStr = searchParams.toString();
      if (queryStr) url += `?${queryStr}`;
    }
    return apiFetch<ApiResponse<RecordOfWorkSummary>>(url);
  },

  // 7. Timetable Endpoints
  createTimetable: async (data: {
    schoolId?: string;
    academicYearId?: string;
    termId: string;
    classRoomId: string;
    streamId?: string;
  }): Promise<ApiResponse<TimetableData>> => {
    return apiFetch<ApiResponse<TimetableData>>('/timetables', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  addTimetableSlot: async (slotData: any): Promise<ApiResponse<TimetableData>> => {
    return apiFetch<ApiResponse<TimetableData>>('/timetables/slots', {
      method: 'POST',
      body: JSON.stringify(slotData),
    });
  },

  getMyTimetableAccess: async (academicYearId:string,termId:string):Promise<ApiResponse<any>> => {
    return apiFetch(`/timetables/access-options?${new URLSearchParams({academicYearId,termId})}`);
  },

  getStreamTimetable: async (streamId?: string, termId?: string, classRoomId?: string,academicYearId?:string): Promise<ApiResponse<TimetableData>> => {
    const params = new URLSearchParams();
    if (streamId) params.append('streamId', streamId);
    if (termId) params.append('termId', termId);
    if (classRoomId) params.append('classRoomId', classRoomId);
    if (academicYearId) params.append('academicYearId',academicYearId);
    return apiFetch<ApiResponse<TimetableData>>(`/timetables/stream?${params.toString()}`);
  },

  getTeacherTimetable: async (teacherId: string, termId: string,academicYearId?:string): Promise<ApiResponse<any[]>> => {
    return apiFetch<ApiResponse<any[]>>(`/timetables/teacher?teacherId=${teacherId}&termId=${termId}${academicYearId?'&academicYearId='+encodeURIComponent(academicYearId):''}`);
  },

  saveTimetableGrid: async (data: {
    timetableId?: string;
    schoolId?: string;
    academicYearId?: string;
    termId: string;
    classRoomId: string;
    streamId?: string;
    periods: PeriodDefinition[];
    days: DayDefinition[];
    slots: TimetableSlot[];
  }): Promise<ApiResponse<TimetableData>> => {
    return apiFetch<ApiResponse<TimetableData>>('/timetables/grid', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteTimetableSlot: async (timetableId: string, slotId: string): Promise<ApiResponse<TimetableData>> => {
    return apiFetch<ApiResponse<TimetableData>>(`/timetables/${timetableId}/slots/${slotId}`, {
      method: 'DELETE',
    });
  },

  // 8. Class Registers & Attendance Endpoints
  markAttendance: async (data: {
    schoolId: string;
    classRoomId: string;
    streamId?: string;
    academicYearId: string;
    termId: string;
    date: string;
    type?: string;
    markedByTeacherId: string;
    notifyGuardiansForAbsence?: boolean;
    entries: Array<{
      studentId: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' | 'SICK';
      remarks?: string;
    }>;
  }): Promise<ApiResponse<AttendanceRegister>> => {
    return apiFetch<ApiResponse<AttendanceRegister>>('/attendance', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getDailyRegister: async (streamId: string, date: string, type = 'DAILY_MORNING', classRoomId?: string): Promise<ApiResponse<AttendanceRegister>> => {
    let url = `/attendance/daily?date=${date}&type=${type}`;
    if (streamId) url += `&streamId=${encodeURIComponent(streamId)}`;
    if (classRoomId) url += `&classRoomId=${encodeURIComponent(classRoomId)}`;
    return apiFetch<ApiResponse<AttendanceRegister>>(url);
  },

  getAttendanceReport: async (params: {
    schoolId?: string;
    classRoomId?: string;
    streamId?: string;
    termId?: string;
    academicYearId?: string;
    startDate?: string;
    endDate?: string;
    date?: string;
    type?: AttendanceRegister['type'];
  }): Promise<ApiResponse<any>> => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) q.append(k, v);
    });
    return apiFetch<ApiResponse<any>>(`/attendance/report?${q.toString()}`);
  },

  getStudentAttendanceSummary: async (studentId: string, termId: string, academicYearId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(
      `/attendance/student/${studentId}?termId=${termId}&academicYearId=${academicYearId}`
    );
  },

  // 8b. Geofencing & Teacher Clock-In Endpoints
  getGeofenceConfig: async (): Promise<ApiResponse<GeofenceConfig>> => {
    return apiFetch<ApiResponse<GeofenceConfig>>('/geofence');
  },

  updateGeofenceConfig: async (data: Partial<GeofenceConfig>): Promise<ApiResponse<GeofenceConfig>> => {
    return apiFetch<ApiResponse<GeofenceConfig>>('/geofence', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  clockInTeacher: async (data: {
    action: 'CLOCK_IN' | 'CLOCK_OUT';
    latitude?: number;
    longitude?: number;
    accuracy?: number;
  }): Promise<ApiResponse<TeacherClockInRecord>> => {
    return apiFetch<ApiResponse<TeacherClockInRecord>>('/geofence/clock-in', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getMyTodayClockIn: async (): Promise<ApiResponse<TeacherClockInRecord | null>> => {
    return apiFetch<ApiResponse<TeacherClockInRecord | null>>('/geofence/today');
  },

  getGeofenceClockInRecords: async (date?: string): Promise<ApiResponse<TeacherClockInRecord[]>> => {
    const url = date ? `/geofence/records?date=${encodeURIComponent(date)}` : '/geofence/records';
    return apiFetch<ApiResponse<TeacherClockInRecord[]>>(url);
  },

  getFacultyDailyRoster: async (date?: string): Promise<ApiResponse<FacultyDailyRoster>> => {
    const url = date ? `/geofence/roster?date=${encodeURIComponent(date)}` : '/geofence/roster';
    return apiFetch<ApiResponse<FacultyDailyRoster>>(url);
  },

  // 9. Finance, Invoices & M-Pesa Endpoints
  createFeeStructure: async (data: any): Promise<ApiResponse<FeeStructure>> => {
    return apiFetch<ApiResponse<FeeStructure>>('/finance/structures', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateFeeStructure: async (id: string, data: any): Promise<ApiResponse<FeeStructure>> => {
    return apiFetch<ApiResponse<FeeStructure>>(`/finance/structures/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  initGraceSeedsFeeStructures: async (data?: { schoolId?: string; academicYearId?: string }): Promise<ApiResponse<FeeStructure[]>> => {
    return apiFetch<ApiResponse<FeeStructure[]>>('/finance/structures/init-graceseed', {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  getFeeStructures: async (schoolId?: string): Promise<ApiResponse<FeeStructure[]>> => {
    return apiFetch<ApiResponse<FeeStructure[]>>(`/finance/structures${schoolId ? `?schoolId=${schoolId}` : ''}`);
  },

  deleteFeeStructure: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/structures/${id}`, {
      method: 'DELETE',
    });
  },

  generateInvoices: async (data: {
    schoolId?: string;
    academicYearId?: string;
    termId?: string;
    gradeLevel?: string;
    studentId?: string;
    includePreviousBalance?: boolean;
    dueDate?: string;
    applyExistingCredits?: boolean;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/invoices/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  previewBulkInvoices: async (data: {
    schoolId?: string;
    academicYearId: string;
    termId: string;
    scope: 'ALL' | 'ECDE' | 'PRIMARY' | 'JUNIOR_SECONDARY' | 'GRADE' | 'SINGLE_STUDENT';
    targetGradeLevel?: string;
    studentId?: string;
    includePreviousBalance?: boolean;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/invoices/bulk/preview', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  executeBulkInvoices: async (data: {
    schoolId?: string;
    academicYearId: string;
    termId: string;
    scope: 'ALL' | 'ECDE' | 'PRIMARY' | 'JUNIOR_SECONDARY' | 'GRADE' | 'SINGLE_STUDENT';
    targetGradeLevel?: string;
    studentId?: string;
    includePreviousBalance?: boolean;
    dueDate?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/invoices/bulk/execute', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getBulkBillingHistory: async (schoolId?: string): Promise<ApiResponse<any>> => {
    const query = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : '';
    return apiFetch<ApiResponse<any>>(`/finance/invoices/bulk/history${query}`);
  },

  createIndividualInvoice: async (data: {
    schoolId?: string;
    studentId: string;
    academicYearId: string;
    termId: string;
    dueDate: string;
    issueDate?: string;
    title?: string;
    description?: string;
    feeStructureId?: string;
    items: Array<{
      name: string;
      amount?: number;
      unitAmount?: number;
      quantity?: number;
      category?: string;
      isOptional?: boolean;
    }>;
    discountAmount?: number;
    includeArrears?: boolean;
    status?: 'DRAFT' | 'UNPAID';
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/invoices/individual', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  issueInvoice: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/invoices/${encodeURIComponent(id)}/issue`, {
      method: 'POST',
    });
  },

  cancelInvoice: async (id: string, reason?: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/invoices/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  getInvoiceById: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/invoices/${encodeURIComponent(id)}`);
  },

  syncFeeBalances: async (data?: {
    schoolId?: string;
    academicYearId?: string;
    termId?: string;
    gradeLevel?: string;
  }): Promise<ApiResponse<{
    totalStudentsEvaluated: number;
    invoicesCreated: number;
    syncedInvoices: any[];
  }>> => {
    return apiFetch<ApiResponse<any>>('/finance/sync-fees', {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  previewPaymentAllocation: async (data: {
    studentId: string;
    amount: number;
    schoolId?: string;
    termId?: string;
    academicYearId?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/payments/preview-allocation', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  recordPayment: async (data: {
    schoolId: string;
    invoiceId?: string;
    studentId?: string;
    amount: number;
    paymentMethod: 'MPESA' | 'BANK_TRANSFER' | 'BANK_DEPOSIT' | 'CHEQUE' | 'CASH' | 'CARD' | 'KCB_BUNI';
    transactionReference?: string;
    mpesaPhoneNumber?: string;
    paymentDate?: string;
    recordedByUserId: string;
    notes?: string;
    bankName?: string;
    bankBranch?: string;
    slipNumber?: string;
    depositorName?: string;
    receivedFrom?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/payments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getPaymentReceipt: async (paymentId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/payments/${encodeURIComponent(paymentId)}/receipt`);
  },

  reissueReceipt: async (paymentId: string, channel?: 'email' | 'whatsapp'): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/payments/${encodeURIComponent(paymentId)}/issue-receipt`, {
      method: 'POST',
      body: JSON.stringify({ channel }),
    });
  },

  reversePayment: async (paymentId: string, reason: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/payments/${encodeURIComponent(paymentId)}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  // Parent Payment Forwarding & Verification
  forwardPaymentTransaction: async (data: {
    studentId: string;
    amount: number;
    paymentMethod?: string;
    transactionReference: string;
    paymentDate?: string;
    mpesaPhoneNumber?: string;
    senderName?: string;
    smsMessage?: string;
    notes?: string;
    schoolId?: string;
    invoiceId?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/payments/forward-transaction', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getForwardedTransactions: async (schoolId?: string): Promise<ApiResponse<any[]>> => {
    const query = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : '';
    return apiFetch<ApiResponse<any[]>>(`/finance/payments/forwarded${query}`);
  },

  verifyForwardedPayment: async (paymentId: string, data: {
    action: 'APPROVE' | 'REJECT';
    rejectionReason?: string;
    invoiceId?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/payments/forwarded/${encodeURIComponent(paymentId)}/verify`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // KCB Buni API Platform Integration
  getKcbBuniConfig: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/kcb-buni/config');
  },

  initiateKcbBuniStkPush: async (data: {
    invoiceId: string;
    phoneNumber: string;
    amount?: number;
    description?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/kcb-buni/stk-push', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  queryKcbBuniStatus: async (checkoutRequestId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/kcb-buni/status/${encodeURIComponent(checkoutRequestId)}`);
  },

  validateKcbBuniBill: async (data: {
    billReferenceNumber: string;
    amount?: number;
    phoneNumber?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/kcb-buni/validate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  initiateMpesaStkPush: async (invoiceId: string, phoneNumber: string, amount?: number): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/kcb-buni/stk-push', {
      method: 'POST',
      body: JSON.stringify({ invoiceId, phoneNumber, amount }),
    });
  },

  getFeeStatement: async (studentId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/statements/${studentId}`);
  },

  getLearnerFeePosition: async (
    studentId: string,
    params?: { termId?: string; academicYearId?: string }
  ): Promise<ApiResponse<any>> => {
    const q = new URLSearchParams();
    if (params?.termId) q.append('termId', params.termId);
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<ApiResponse<any>>(`/finance/students/${studentId}/fee-position${qs}`);
  },

  getStudentFeeAccounts: async (params?: {
    schoolId?: string;
    termId?: string;
    academicYearId?: string;
    gradeLevel?: string;
  }): Promise<ApiResponse<any>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.termId) q.append('termId', params.termId);
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    if (params?.gradeLevel) q.append('gradeLevel', params.gradeLevel);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<ApiResponse<any>>(`/finance/student-accounts${qs}`);
  },

  getStudentCredits: async (studentId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/credits/${studentId}`);
  },

  applyCreditToInvoice: async (data: {
    creditId?: string;
    studentId?: string;
    invoiceId: string;
    amount?: number;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/credits/apply', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  reconcileCredits: async (params?: { schoolId?: string; studentId?: string }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/reconcile-credits', {
      method: 'POST',
      body: JSON.stringify(params || {}),
    });
  },

  getCreditReconciliationStatus: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/reconcile-credits/status');
  },

  retryFailedCreditReconciliations: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/reconcile-credits/retry', {
      method: 'POST',
    });
  },

  previewCreditUtilization: async (data: { studentId: string; amountToApply?: number; schoolId?: string }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/credit-utilization/preview', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  adminInitiateCreditUtilization: async (data: {
    studentId: string;
    amountToApply?: number;
    targetInvoiceId?: string;
    reason: string;
    schoolId?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/credit-utilization/initiate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getCreditUtilizationReceipt: async (receiptNumber: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/credit-receipts/${encodeURIComponent(receiptNumber)}`);
  },

  getAllCreditReceipts: async (params?: Record<string, any>): Promise<ApiResponse<any>> => {
    const query = params ? `?${new URLSearchParams(params as any).toString()}` : '';
    return apiFetch<ApiResponse<any>>(`/finance/credit-receipts${query}`);
  },

  reverseCreditUtilization: async (receiptNumber: string, reason: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/credit-receipts/${encodeURIComponent(receiptNumber)}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  // Admin-Approved Transaction Reversal Workflow
  requestTransactionReversal: async (data: {
    transactionId?: string;
    transactionReference?: string;
    transactionType?: string;
    studentId?: string;
    reason: string;
    explanation?: string;
    supportingAttachmentUrl?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/reversals/request', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  listTransactionReversals: async (params?: Record<string, any>): Promise<ApiResponse<any>> => {
    const query = params ? `?${new URLSearchParams(params as any).toString()}` : '';
    return apiFetch<ApiResponse<any>>(`/finance/reversals${query}`);
  },

  getTransactionReversalById: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/reversals/${encodeURIComponent(id)}`);
  },

  getTransactionReversalPreview: async (idOrRef: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/reversals/${encodeURIComponent(idOrRef)}/preview`);
  },

  approveAndExecuteTransactionReversal: async (id: string, comment?: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/reversals/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    });
  },

  rejectTransactionReversal: async (id: string, reason: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/reversals/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  retryTransactionReversal: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/reversals/${encodeURIComponent(id)}/retry`, {
      method: 'POST',
    });
  },

  getReversalReceiptDocument: async (receiptNumber: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/reversals/${encodeURIComponent(receiptNumber)}/receipt`);
  },

  getStudentCreditReceipts: async (studentId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/students/${encodeURIComponent(studentId)}/credit-receipts`);
  },

  getFeeBannerConfig: async (schoolId?: string): Promise<ApiResponse<FeeBannerConfig>> => {
    const qs = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : '';
    return apiFetch<ApiResponse<FeeBannerConfig>>(`/finance/fee-banner${qs}`);
  },

  updateFeeBannerConfig: async (data: Partial<FeeBannerConfig>): Promise<ApiResponse<FeeBannerConfig>> => {
    return apiFetch<ApiResponse<FeeBannerConfig>>('/finance/fee-banner', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Fully Sponsored Students (Admin Only)
  getSponsoredStudents: async (filters?: any): Promise<ApiResponse<StudentSponsorship[]>> => {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          params.append(k, String(v));
        }
      });
    }
    const qs = params.toString();
    return apiFetch<ApiResponse<StudentSponsorship[]>>(`/sponsorships${qs ? `?${qs}` : ''}`);
  },

  getSponsorshipStats: async (schoolId?: string): Promise<ApiResponse<SponsorshipStats>> => {
    const qs = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : '';
    return apiFetch<ApiResponse<SponsorshipStats>>(`/sponsorships/stats${qs}`);
  },

  getSponsoredStudentById: async (id: string): Promise<ApiResponse<StudentSponsorship>> => {
    return apiFetch<ApiResponse<StudentSponsorship>>(`/sponsorships/${id}`);
  },

  getSponsoredStudentByStudentId: async (studentId: string): Promise<ApiResponse<StudentSponsorship>> => {
    return apiFetch<ApiResponse<StudentSponsorship>>(`/sponsorships/student/${studentId}`);
  },

  createSponsoredStudent: async (data: any): Promise<ApiResponse<StudentSponsorship>> => {
    return apiFetch<ApiResponse<StudentSponsorship>>('/sponsorships', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateSponsoredStudent: async (id: string, data: any): Promise<ApiResponse<StudentSponsorship>> => {
    return apiFetch<ApiResponse<StudentSponsorship>>(`/sponsorships/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  updateSponsoredStudentStatus: async (
    id: string,
    status: string,
    confidentialRemark?: string
  ): Promise<ApiResponse<StudentSponsorship>> => {
    return apiFetch<ApiResponse<StudentSponsorship>>(`/sponsorships/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, confidentialRemark }),
    });
  },

  deleteSponsoredStudent: async (id: string): Promise<ApiResponse<{ success: boolean; message: string }>> => {
    return apiFetch<ApiResponse<{ success: boolean; message: string }>>(`/sponsorships/${id}`, {
      method: 'DELETE',
    });
  },

  getPayments: async (schoolId?: string, studentId?: string): Promise<ApiResponse<any[]>> => {
    const params = new URLSearchParams();
    if (schoolId) params.append('schoolId', schoolId);
    if (studentId) params.append('studentId', studentId);
    const qs = params.toString();
    return apiFetch<ApiResponse<any[]>>(`/finance/payments${qs ? `?${qs}` : ''}`);
  },

  getDefaulters: async (
    schoolIdOrParams?: string | { schoolId?: string; minBalance?: number },
    minBalance = 1
  ): Promise<ApiResponse<DefaultersReport>> => {
    const params = new URLSearchParams();
    if (typeof schoolIdOrParams === 'object' && schoolIdOrParams !== null) {
      if (schoolIdOrParams.schoolId) params.append('schoolId', schoolIdOrParams.schoolId);
      if (schoolIdOrParams.minBalance !== undefined) params.append('minBalance', String(schoolIdOrParams.minBalance));
    } else if (typeof schoolIdOrParams === 'string' && schoolIdOrParams) {
      params.append('schoolId', schoolIdOrParams);
      if (minBalance !== undefined) params.append('minBalance', String(minBalance));
    } else if (minBalance !== undefined) {
      params.append('minBalance', String(minBalance));
    }
    const qs = params.toString();
    return apiFetch<ApiResponse<DefaultersReport>>(
      `/finance/defaulters${qs ? `?${qs}` : ''}`
    );
  },

  addManualArrear: async (data: {
    studentId: string;
    amount: number;
    reason?: string;
    academicYearId?: string;
    termId?: string;
    dueDate?: string;
    source?: string;
    referenceNote?: string;
    notes?: string;
    mode?: 'SET' | 'ADD';
    confirmDuplicate?: boolean;
    allowDuplicate?: boolean;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/arrears', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  batchAddManualArrears: async (data: {
    entries: Array<{
      studentId: string;
      amount: number;
      reason?: string;
      mode?: 'SET' | 'ADD';
      notes?: string;
    }>;
    academicYearId?: string;
    termId?: string;
    dueDate?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/arrears/batch', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getArrearsSummary: async (schoolId?: string): Promise<ApiResponse<ArrearsSummaryData>> => {
    return apiFetch<ApiResponse<ArrearsSummaryData>>(
      `/finance/arrears/summary${schoolId ? `?schoolId=${schoolId}` : ''}`
    );
  },

  getInvoices: async (params?: {
    schoolId?: string;
    studentId?: string;
    status?: string;
    search?: string;
    academicYearId?: string;
    termId?: string;
    gradeLevel?: string;
  }): Promise<ApiResponse<StudentInvoice[]>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.studentId) q.append('studentId', params.studentId);
    if (params?.status) q.append('status', params.status);
    if (params?.search) q.append('search', params.search);
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    if (params?.termId) q.append('termId', params.termId);
    if (params?.gradeLevel) q.append('gradeLevel', params.gradeLevel);
    const qs = q.toString();
    return apiFetch<ApiResponse<StudentInvoice[]>>(`/finance/invoices${qs ? `?${qs}` : ''}`);
  },

  deleteInvoice: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/invoices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getFinanceSummary: async (schoolId?: string): Promise<ApiResponse<FinanceSummaryData>> => {
    return apiFetch<ApiResponse<FinanceSummaryData>>(`/finance/summary${schoolId ? `?schoolId=${schoolId}` : ''}`);
  },

  // Cash Flow & Financial Ledger (Money In & Money Out)
  getCashFlowLedger: async (params?: { schoolId?: string; startDate?: string; endDate?: string }): Promise<ApiResponse<CashFlowLedgerData>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.startDate) q.append('startDate', params.startDate);
    if (params?.endDate) q.append('endDate', params.endDate);
    const qs = q.toString();
    return apiFetch<ApiResponse<CashFlowLedgerData>>(`/finance/cashflow-ledger${qs ? `?${qs}` : ''}`);
  },

  getExpenses: async (params?: {
    schoolId?: string;
    category?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    payee?: string;
  }): Promise<ApiResponse<ExpenseRecord[]>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.category) q.append('category', params.category);
    if (params?.status) q.append('status', params.status);
    if (params?.startDate) q.append('startDate', params.startDate);
    if (params?.endDate) q.append('endDate', params.endDate);
    if (params?.payee) q.append('payee', params.payee);
    const qs = q.toString();
    return apiFetch<ApiResponse<ExpenseRecord[]>>(`/finance/expenses${qs ? `?${qs}` : ''}`);
  },

  recordExpense: async (data: Partial<ExpenseRecord>): Promise<ApiResponse<ExpenseRecord>> => {
    return apiFetch<ApiResponse<ExpenseRecord>>('/finance/expenses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateExpenseStatus: async (id: string, status: string): Promise<ApiResponse<ExpenseRecord>> => {
    return apiFetch<ApiResponse<ExpenseRecord>>(`/finance/expenses/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  deleteExpense: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/expenses/${id}`, {
      method: 'DELETE',
    });
  },

  getOtherIncome: async (params?: {
    schoolId?: string;
    source?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<ApiResponse<OtherIncomeRecord[]>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.source) q.append('source', params.source);
    if (params?.startDate) q.append('startDate', params.startDate);
    if (params?.endDate) q.append('endDate', params.endDate);
    const qs = q.toString();
    return apiFetch<ApiResponse<OtherIncomeRecord[]>>(`/finance/income${qs ? `?${qs}` : ''}`);
  },

  recordOtherIncome: async (data: Partial<OtherIncomeRecord>): Promise<ApiResponse<OtherIncomeRecord>> => {
    return apiFetch<ApiResponse<OtherIncomeRecord>>('/finance/income', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteOtherIncome: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/finance/income/${id}`, {
      method: 'DELETE',
    });
  },


  // 10. Digital eDiary Endpoints
  getParentEDiaryFeed: async (params?: {
    studentId?: string;
    academicYearId?: string;
    termId?: string;
    startDate?: string;
    endDate?: string;
    date?: string;
    limit?: number;
  }): Promise<ApiResponse<EDiaryEntry[]>> => {
    const q = new URLSearchParams();
    if (params?.studentId) q.append('studentId', params.studentId);
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    if (params?.termId) q.append('termId', params.termId);
    if (params?.startDate) q.append('startDate', params.startDate);
    if (params?.endDate) q.append('endDate', params.endDate);
    if (params?.date) q.append('date', params.date);
    if (params?.limit) q.append('limit', String(params.limit));
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<ApiResponse<EDiaryEntry[]>>(`/ediary/parent-feed${qs}`);
  },

  getStudentEDiary: async (studentId: string): Promise<ApiResponse<EDiaryEntry[]>> => {
    return apiFetch<ApiResponse<EDiaryEntry[]>>(`/ediary/student/${studentId}`);
  },

  getStreamEDiary: async (streamId: string, date?: string): Promise<ApiResponse<EDiaryEntry[]>> => {
    const qs = date ? `?date=${date}` : '';
    return apiFetch<ApiResponse<EDiaryEntry[]>>(`/ediary/stream/${streamId}${qs}`);
  },

  createEDiaryEntry: async (data: {
    id?: string;
    schoolId: string;
    classRoomId: string;
    streamId: string;
    studentId?: string;
    date: string;
    title?: string;
    homeworkTasks: Array<{
      learningArea: string;
      description: string;
      dueDate: string;
    }>;
    teacherRemarks?: string;
    tomorrowRequirements?: string[];
    status?: 'DRAFT' | 'PUBLISHED';
  }): Promise<ApiResponse<EDiaryEntry>> => {
    return apiFetch<ApiResponse<EDiaryEntry>>('/ediary', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  acknowledgeEDiary: async (entryId: string, data?: { studentId?: string; guardianName?: string; parentNote?: string }): Promise<ApiResponse<EDiaryEntry>> => {
    return apiFetch<ApiResponse<EDiaryEntry>>(`/ediary/${entryId}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  deleteEDiaryEntry: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/ediary/${id}`, {
      method: 'DELETE',
    });
  },

  // 11. Visual CBC & Parent Help Desk Endpoints
  uploadHelpRequest: async (data: {
    schoolId: string;
    studentId: string;
    title: string;
    description: string;
    photoBase64?: string;
    imageDataOrUrl?: string;
    mimeType?: string;
    learningAreaId?: string;
    subject?: string;
  }): Promise<ApiResponse<ParentHelpRequest>> => {
    const payload = {
      ...data,
      subject: data.subject || data.learningAreaId || 'General Inquiry',
      imageDataOrUrl: data.imageDataOrUrl || data.photoBase64,
      photoBase64: data.photoBase64 || data.imageDataOrUrl,
    };
    return apiFetch<ApiResponse<ParentHelpRequest>>('/media/help-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getHelpRequests: async (params?: { studentId?: string; schoolId?: string; status?: string }): Promise<ApiResponse<ParentHelpRequest[]>> => {
    const q = new URLSearchParams();
    if (params?.studentId) q.append('studentId', params.studentId);
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.status) q.append('status', params.status);
    const qs = q.toString();
    return apiFetch<ApiResponse<ParentHelpRequest[]>>(`/media/help-requests${qs ? `?${qs}` : ''}`);
  },

  respondHelpRequest: async (requestId: string, data: {
    response?: string;
    responseMessage: string;
    responsePhotoBase64?: string;
  }): Promise<ApiResponse<ParentHelpRequest>> => {
    const payload = {
      ...data,
      response: data.response || data.responseMessage,
      responseMessage: data.responseMessage || data.response,
    };
    return apiFetch<ApiResponse<ParentHelpRequest>>(`/media/help-requests/${requestId}/respond`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  uploadProgressPhoto: async (data: {
    schoolId: string;
    studentId: string;
    title: string;
    description: string;
    photoBase64?: string;
    imageDataOrUrl?: string;
    mimeType?: string;
    learningAreaId?: string;
    competencyDomain?: string;
    competencyTag?: string;
    tags?: string[];
    rating?: string;
  }): Promise<ApiResponse<StudentProgressPhoto>> => {
    const payload = {
      ...data,
      imageDataOrUrl: data.imageDataOrUrl || data.photoBase64,
      photoBase64: data.photoBase64 || data.imageDataOrUrl,
      competencyTag: data.competencyTag || data.competencyDomain || 'General CBC Progress',
      competencyDomain: data.competencyDomain || data.competencyTag || 'General CBC Progress',
    };
    return apiFetch<ApiResponse<StudentProgressPhoto>>('/media/progress-photos', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  uploadPhoto: async (data: {
    imageDataOrUrl?: string;
    photoBase64?: string;
    image?: string;
    filename?: string;
  }): Promise<ApiResponse<{ url: string; imageUrl: string; photoUrl: string; thumbnailUrl: string; metadata: any }>> => {
    const payload = {
      ...data,
      imageDataOrUrl: data.imageDataOrUrl || data.photoBase64 || data.image,
    };
    return apiFetch<ApiResponse<{ url: string; imageUrl: string; photoUrl: string; thumbnailUrl: string; metadata: any }>>('/media/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getProgressPhotos: async (params?: { studentId?: string; schoolId?: string; competencyDomain?: string }): Promise<ApiResponse<StudentProgressPhoto[]>> => {
    const q = new URLSearchParams();
    if (params?.studentId) q.append('studentId', params.studentId);
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.competencyDomain) q.append('competencyDomain', params.competencyDomain);
    const qs = q.toString();
    return apiFetch<ApiResponse<StudentProgressPhoto[]>>(`/media/progress-photos${qs ? `?${qs}` : ''}`);
  },

  deleteProgressPhoto: async (id: string): Promise<ApiResponse<{ id: string }>> => apiFetch<ApiResponse<{ id: string }>>(`/media/progress-photos/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  requestProgressPhotoDeletion: async (id: string, reason: string): Promise<ApiResponse<import('../types').ProgressPhotoDeletionRequest>> => apiFetch<ApiResponse<import('../types').ProgressPhotoDeletionRequest>>(`/media/progress-photos/${encodeURIComponent(id)}/deletion-requests`, {method:'POST',body:JSON.stringify({reason})}),
  getProgressPhotoDeletionRequests: async (params?: {photoId?:string;studentId?:string;status?:'PENDING'|'APPROVED'|'REJECTED'}): Promise<ApiResponse<import('../types').ProgressPhotoDeletionRequest[]>> => {
    const query=new URLSearchParams();if(params?.photoId)query.set('photoId',params.photoId);if(params?.studentId)query.set('studentId',params.studentId);if(params?.status)query.set('status',params.status);
    return apiFetch<ApiResponse<import('../types').ProgressPhotoDeletionRequest[]>>(`/media/progress-photo-deletion-requests${query.size?`?${query.toString()}`:''}`);
  },
  reviewProgressPhotoDeletionRequest: async (id:string,action:'APPROVE'|'REJECT',reviewComment?:string):Promise<ApiResponse<import('../types').ProgressPhotoDeletionRequest>>=>apiFetch<ApiResponse<import('../types').ProgressPhotoDeletionRequest>>(`/media/progress-photo-deletion-requests/${encodeURIComponent(id)}/review`,{method:'POST',body:JSON.stringify({action,reviewComment})}),

  // 12. WhatsApp Real Account & Parent Desk Endpoints
  getWhatsAppStatus: async (): Promise<ApiResponse<WhatsAppConnectionState>> => {
    return apiFetch<ApiResponse<WhatsAppConnectionState>>('/whatsapp/status');
  },

  connectWhatsApp: async (): Promise<ApiResponse<WhatsAppConnectionState>> => {
    return apiFetch<ApiResponse<WhatsAppConnectionState>>('/whatsapp/connect', {
      method: 'POST',
    });
  },

  disconnectWhatsApp: async (): Promise<ApiResponse<WhatsAppConnectionState>> => {
    return apiFetch<ApiResponse<WhatsAppConnectionState>>('/whatsapp/disconnect', {
      method: 'POST',
    });
  },

  sendActualWhatsAppMessage: async (to: string, message: string): Promise<ApiResponse<{ to: string; messageId: string; status: string; sentAt: string }>> => {
    return apiFetch<ApiResponse<{ to: string; messageId: string; status: string; sentAt: string }>>('/whatsapp/send', {
      method: 'POST',
      body: JSON.stringify({ to, message }),
    });
  },

  getWhatsAppRecentMessages: async (): Promise<ApiResponse<WhatsAppMessageLog[]>> => {
    return apiFetch<ApiResponse<WhatsAppMessageLog[]>>('/whatsapp/messages');
  },

  draftWhatsAppWithGemini: async (params: WhatsAppAIDraftRequest): Promise<ApiResponse<WhatsAppAIDraftResponse>> => {
    return apiFetch<ApiResponse<WhatsAppAIDraftResponse>>('/whatsapp/ai-draft', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  dispatchWhatsAppWithGemini: async (params: WhatsAppAIDispatchRequest): Promise<ApiResponse<WhatsAppAIDispatchResponse>> => {
    return apiFetch<ApiResponse<WhatsAppAIDispatchResponse>>('/whatsapp/ai-dispatch', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  simulateWhatsApp: async (phoneNumber: string, message: string): Promise<ApiResponse<WhatsAppSimulateResponse>> => {
    return apiFetch<ApiResponse<WhatsAppSimulateResponse>>('/whatsapp/simulate', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber, message }),
    });
  },

  getWhatsAppConfig: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/whatsapp/config');
  },

  updateWhatsAppConfig: async (data: {
    accessToken?: string;
    phoneNumberId?: string;
    businessAccountId?: string;
    verifyToken?: string;
    appSecret?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/whatsapp/config', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  testWhatsAppMetaConnection: async (data?: {
    accessToken?: string;
    phoneNumberId?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/whatsapp/test-connection', {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  getWhatsAppFreeTierUsage: async (): Promise<ApiResponse<MetaFreeTierUsage>> => {
    return apiFetch<ApiResponse<MetaFreeTierUsage>>('/whatsapp/free-tier-usage');
  },

  sendWhatsAppTemplate: async (data: WhatsAppTemplateSendRequest): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/whatsapp/send-template', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // 13. Dashboard & Analytics Endpoints
  getDashboardAnalytics: async (
    optionsOrSchoolId?: string | {
      schoolId?: string;
      yearId?: string;
      termId?: string;
      date?: string;
      classRoomId?: string;
      streamId?: string;
      gradeLevel?: string;
      teacherId?: string;
    }
  ): Promise<ApiResponse<DashboardSummary>> => {
    let query = '';
    if (typeof optionsOrSchoolId === 'string') {
      query = `?schoolId=${encodeURIComponent(optionsOrSchoolId)}`;
    } else if (optionsOrSchoolId) {
      const params = new URLSearchParams();
      if (optionsOrSchoolId.schoolId) params.append('schoolId', optionsOrSchoolId.schoolId);
      if (optionsOrSchoolId.yearId) params.append('academicYearId', optionsOrSchoolId.yearId);
      if (optionsOrSchoolId.termId) params.append('termId', optionsOrSchoolId.termId);
      if (optionsOrSchoolId.date) params.append('date', optionsOrSchoolId.date);
      if (optionsOrSchoolId.classRoomId) params.append('classRoomId', optionsOrSchoolId.classRoomId);
      if (optionsOrSchoolId.streamId) params.append('streamId', optionsOrSchoolId.streamId);
      if (optionsOrSchoolId.gradeLevel) params.append('gradeLevel', optionsOrSchoolId.gradeLevel);
      if (optionsOrSchoolId.teacherId) params.append('teacherId', optionsOrSchoolId.teacherId);
      const qStr = params.toString();
      if (qStr) query = `?${qStr}`;
    }
    return apiFetch<ApiResponse<DashboardSummary>>(`/analytics/dashboard${query}`);
  },

  recordAttendanceFollowUp: async (
    registerId: string,
    studentId: string,
    data: {
      contactMethod?: 'PHONE_CALL' | 'SMS' | 'WHATSAPP' | 'IN_PERSON';
      guardianResponse?: string;
      resolutionStatus?: 'PENDING' | 'RESOLVED' | 'ESCALATED_TO_HEADTEACHER';
      assignedTo?: string;
      notes?: string;
    }
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/attendance/${encodeURIComponent(registerId)}/entries/${encodeURIComponent(studentId)}/follow-up`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getAttendanceTrends: async (params?: {
    schoolId?: string;
    academicYearId?: string;
    termId?: string;
    days?: number;
  }): Promise<ApiResponse<any>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.academicYearId) q.append('academicYearId', params.academicYearId);
    if (params?.termId) q.append('termId', params.termId);
    if (params?.days) q.append('days', String(params.days));
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<ApiResponse<any>>(`/analytics/attendance/trends${qs}`);
  },

  getExecutiveReport: async (): Promise<ApiResponse<DashboardSummary>> => apiFetch<ApiResponse<DashboardSummary>>('/analytics/dashboard?document=executive'),

  getWholeTermReport: async (params: {
    academicYearId: string;
    termId: string;
    schoolId?: string;
  }): Promise<ApiResponse<any>> => {
    const q = new URLSearchParams();
    if (params.academicYearId) q.append('academicYearId', params.academicYearId);
    if (params.termId) q.append('termId', params.termId);
    if (params.schoolId) q.append('schoolId', params.schoolId);
    return apiFetch<ApiResponse<any>>(`/analytics/reports/whole-term?${q.toString()}`);
  },

  getGuardianPortalData: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/students/guardian/me');
  },

  updateGuardianProfile: async (data: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/students/guardian/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  purgeAllData: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/system/purge-all', {
      method: 'POST',
    });
  },

  // 14. System Audit Logs
  getSystemLogs: async (params?: {
    category?: string;
    level?: string;
    status?: string;
    action?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
    schoolId?: string;
  }): Promise<{ success: boolean; data: SystemAuditLog[]; pagination: { total: number; page: number; limit: number; totalPages: number } }> => {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          query.append(key, String(val));
        }
      });
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch(`/system-logs${qs}`);
  },

  getSystemLogStats: async (schoolId?: string): Promise<ApiResponse<SystemLogStats>> => {
    return apiFetch<ApiResponse<SystemLogStats>>(`/system-logs/stats${schoolId ? `?schoolId=${schoolId}` : ''}`);
  },

  downloadSystemLogsCsv: async (params?: {
    category?: string;
    level?: string;
    status?: string;
    action?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    schoolId?: string;
  }): Promise<void> => {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          query.append(key, String(val));
        }
      });
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    const url = `${API_BASE_URL}/system-logs/download${qs}`;

    const headers: Record<string, string> = {};
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }

    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error(`Failed to download system audit logs (HTTP ${res.status})`);
    }

    const blob = await res.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    const today = new Date().toISOString().split('T')[0];
    link.download = `Grace_Seeds_School_system_logs_${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  },

  // 15. Parent Concerns & Feedback Endpoints
  getConcerns: async (params?: Record<string, any>): Promise<ApiResponse<ConcernRecord[]>> => {
    try {
      let url = '/concerns';
      if (params) {
        const query = new URLSearchParams();
        Object.entries(params).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '' && v !== 'ALL') {
            query.append(k, String(v));
          }
        });
        const qs = query.toString();
        if (qs) url += `?${qs}`;
      }
      return await apiFetch<ApiResponse<ConcernRecord[]>>(url);
    } catch {
      try {
        let url = '/complaints';
        if (params) {
          const query = new URLSearchParams();
          Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '' && v !== 'ALL') {
              query.append(k, String(v));
            }
          });
          const qs = query.toString();
          if (qs) url += `?${qs}`;
        }
        return await apiFetch<ApiResponse<ConcernRecord[]>>(url);
      } catch {
        const list = getStoredConcerns();
        return { success: true, data: list, count: list.length };
      }
    }
  },
  getComplaints: async (params?: Record<string, any>): Promise<ApiResponse<ComplaintRecord[]>> => {
    return apiService.getConcerns(params);
  },

  getConcernById: async (id: string): Promise<ApiResponse<ConcernRecord>> => {
    try {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/concerns/${id}`);
    } catch {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/complaints/${id}`);
    }
  },

  createConcern: async (concernData: Partial<ConcernRecord>): Promise<ApiResponse<ConcernRecord>> => {
    try {
      return await apiFetch<ApiResponse<ConcernRecord>>('/concerns', {
        method: 'POST',
        body: JSON.stringify(concernData),
      });
    } catch {
      try {
        return await apiFetch<ApiResponse<ConcernRecord>>('/complaints', {
          method: 'POST',
          body: JSON.stringify(concernData),
        });
      } catch {
        const list = getStoredConcerns();
        const newRecord: ConcernRecord = {
          id: `crn-${Date.now()}`,
          referenceNumber: `CON-2026-${Math.floor(10000 + Math.random() * 90000)}`,
          parentUserId: concernData.parentUserId || 'parent-current',
          parentName: concernData.parentName || 'Parent / Guardian',
          parentPhone: concernData.parentPhone || '',
          parentEmail: concernData.parentEmail || '',
          studentName: concernData.studentName || '',
          gradeLevel: concernData.gradeLevel || '',
          category: concernData.category || 'General School Matters',
          subject: concernData.subject || 'No Subject',
          details: concernData.details || '',
          priority: concernData.priority || 'MEDIUM',
          status: 'SUBMITTED',
          createdAt: new Date().toISOString(),
          messages: [],
          auditTrail: [
            {
              id: `audit-${Date.now()}`,
              action: 'SUBMITTED',
              performedByUserId: concernData.parentUserId || 'parent',
              performedByName: concernData.parentName || 'Parent',
              performedByRole: 'PARENT',
              timestamp: new Date().toISOString(),
              details: 'Concern submitted'
            }
          ]
        };
        const updated = [newRecord, ...list];
        saveStoredConcerns(updated);
        return { success: true, message: 'Concern submitted successfully', data: newRecord };
      }
    }
  },
  createComplaint: async (complaintData: Partial<ComplaintRecord>): Promise<ApiResponse<ComplaintRecord>> => {
    return apiService.createConcern(complaintData);
  },

  acknowledgeConcern: async (id: string, notes?: string): Promise<ApiResponse<ConcernRecord>> => {
    try {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/concerns/${id}/acknowledge`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      });
    } catch {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/complaints/${id}/acknowledge`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      });
    }
  },

  assignConcern: async (id: string, assignedToUserId: string, reason?: string): Promise<ApiResponse<ConcernRecord>> => {
    try {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/concerns/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ assignedToUserId, reason }),
      });
    } catch {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/complaints/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ assignedToUserId, reason }),
      });
    }
  },

  escalateConcern: async (id: string, reason: string, escalatedToUserId?: string): Promise<ApiResponse<ConcernRecord>> => {
    try {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/concerns/${id}/escalate`, {
        method: 'POST',
        body: JSON.stringify({ reason, escalatedToUserId }),
      });
    } catch {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/complaints/${id}/escalate`, {
        method: 'POST',
        body: JSON.stringify({ reason, escalatedToUserId }),
      });
    }
  },

  sendConcernMessage: async (
    id: string,
    message: string,
    visibility: 'PARENT_VISIBLE' | 'INTERNAL_ONLY' = 'PARENT_VISIBLE',
    attachments?: any[],
    awaitParentResponse?: boolean
  ): Promise<ApiResponse<ConcernRecord>> => {
    try {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/concerns/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message, visibility, attachments, awaitParentResponse }),
      });
    } catch {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/complaints/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message, visibility, attachments, awaitParentResponse }),
      });
    }
  },

  resolveConcern: async (
    id: string,
    actionTaken: string,
    resolutionDetails?: string
  ): Promise<ApiResponse<ConcernRecord>> => {
    try {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/concerns/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ actionTaken, resolutionDetails, resolutionNotes: actionTaken }),
      });
    } catch {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/complaints/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ actionTaken, resolutionDetails, resolutionNotes: actionTaken }),
      });
    }
  },

  closeConcern: async (id: string, notes?: string): Promise<ApiResponse<ConcernRecord>> => {
    try {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/concerns/${id}/close`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      });
    } catch {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/complaints/${id}/close`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      });
    }
  },

  reopenConcern: async (id: string, reason: string): Promise<ApiResponse<ConcernRecord>> => {
    try {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/concerns/${id}/reopen`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    } catch {
      return await apiFetch<ApiResponse<ConcernRecord>>(`/complaints/${id}/reopen`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    }
  },

  getConcernStats: async (schoolId?: string): Promise<ApiResponse<any>> => {
    try {
      return await apiFetch<ApiResponse<any>>(`/concerns/stats/summary${schoolId ? `?schoolId=${schoolId}` : ''}`);
    } catch {
      return await apiFetch<ApiResponse<any>>(`/complaints/stats/summary${schoolId ? `?schoolId=${schoolId}` : ''}`);
    }
  },

  respondToConcern: async (id: string, responseMessage: string, status: 'PENDING' | 'IN_REVIEW' | 'RESOLVED', responderName?: string): Promise<ApiResponse<ConcernRecord>> => {
    return apiService.sendConcernMessage(id, responseMessage, 'PARENT_VISIBLE');
  },
  respondToComplaint: async (id: string, responseMessage: string, status: 'PENDING' | 'IN_REVIEW' | 'RESOLVED', responderName?: string): Promise<ApiResponse<ComplaintRecord>> => {
    return apiService.sendConcernMessage(id, responseMessage, 'PARENT_VISIBLE');
  },

  deleteConcern: async (id: string): Promise<ApiResponse<boolean>> => {
    try {
      await apiFetch(`/concerns/${id}`, { method: 'DELETE' });
      return { success: true, data: true };
    } catch {
      try {
        await apiFetch(`/complaints/${id}`, { method: 'DELETE' });
        return { success: true, data: true };
      } catch {
        const list = getStoredConcerns();
        const updated = list.filter((item) => item.id !== id);
        saveStoredConcerns(updated);
        return { success: true, data: true };
      }
    }
  },
  deleteComplaint: async (id: string): Promise<ApiResponse<boolean>> => {
    return apiService.deleteConcern(id);
  },

  getTransportEnrollments: () => apiFetch<ApiResponse<TransportEnrollment[]>>('/transport/enrollments'),
  getTransportEnrollment: (id: string) => apiFetch<ApiResponse<TransportEnrollment>>(`/transport/enrollments/${id}`),
  updateTransportEnrollment: (id: string, data: Partial<TransportEnrollmentInput> & {status?: TransportEnrollment['status']}) => apiFetch<ApiResponse<TransportEnrollment>>(`/transport/enrollments/${id}`, {method: 'PUT', body: JSON.stringify(data)}),
  getTransportExpenses: () => apiFetch<ApiResponse<TransportExpense[]>>('/transport/expenses'),
  recordTransportExpense: (data: TransportExpenseInput) => apiFetch<ApiResponse<TransportExpense>>('/transport/expenses', {method: 'POST', body: JSON.stringify(data)}),
  getMyTransport: () => apiFetch<ApiResponse<{ enrolledChildren: any[] }>>('/transport/my-children'),
  enrollTransport: (data: TransportEnrollmentInput) => apiFetch<ApiResponse<any>>('/transport/enrollments', {method: 'POST', body: JSON.stringify(data)}),
  removeTransport: (id: string) => apiFetch<ApiResponse<any>>(`/transport/enrollments/${id}`, {method: 'DELETE'}),
  payTransport: (id: string, data: TransportPaymentInput) => apiFetch<ApiResponse<{receiptNumber: string; isDuplicateReplay?: boolean}>>(`/transport/enrollments/${id}/payments`, {method: 'POST', body: JSON.stringify(data)}),
  // 16. Lunch Fee Management Endpoints
  getLunchEnrollments: async (params?: {
    schoolId?: string;
    academicYearId?: string;
    termId?: string;
    gradeLevel?: string;
    status?: string;
    paymentStatus?: string;
    search?: string;
  }): Promise<ApiResponse<LunchEnrollmentItem[]>> => {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          query.append(key, String(val));
        }
      });
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch<ApiResponse<LunchEnrollmentItem[]>>(`/lunch/enrollments${qs}`);
  },

  enrollStudentInLunch: async (data: {
    studentId: string;
    schoolId?: string;
    academicYearId?: string;
    termId?: string;
    planName?: string;
    amount: number;
    dietaryNotes?: string;
    notes?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/lunch/enrollments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  bulkEnrollStudentsInLunch: async (data: {
    studentIds: string[];
    schoolId?: string;
    academicYearId?: string;
    termId?: string;
    planName?: string;
    amount: number;
    dietaryNotes?: string;
    notes?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/lunch/enrollments/bulk', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateLunchEnrollment: async (
    id: string,
    data: {
      planName?: string;
      amount?: number;
      dietaryNotes?: string;
      status?: string;
      notes?: string;
    }
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/lunch/enrollments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteLunchEnrollment: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/lunch/enrollments/${id}`, {
      method: 'DELETE',
    });
  },

  recordLunchPayment: async (
    enrollmentId: string,
    data: {
      amount: number;
      paymentMethod?: string;
      transactionReference?: string;
      paymentDate?: string;
      notes?: string;
    }
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/lunch/enrollments/${enrollmentId}/payments`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  recordDailyLunchPayment: async (data: {
    studentId: string;
    schoolId?: string;
    academicYearId?: string;
    termId?: string;
    amount: number;
    paymentDate: string;
    paymentMethod: string;
    transactionReference?: string;
    idempotencyKey?: string;
    notes?: string;
    recordedByStaffName?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/lunch/payments/daily', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  recordMonthlyLunchPayment: async (data: {
    studentId: string;
    schoolId?: string;
    academicYearId?: string;
    termId?: string;
    amount: number;
    paymentMonth?: string;
    paymentDate?: string;
    paymentMethod?: string;
    transactionReference?: string;
    idempotencyKey?: string;
    notes?: string;
    recordedByStaffName?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/lunch/payments/monthly', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  reverseLunchPayment: async (
    paymentId: string,
    data: { reason: string }
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/lunch/payments/${paymentId}/reverse`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getWeeklyLunchReport: async (params?: {
    startDate?: string;
    endDate?: string;
  }): Promise<ApiResponse<LunchWeeklyCollectionReport>> => {
    const query = new URLSearchParams();
    if (params?.startDate) query.append('startDate', params.startDate);
    if (params?.endDate) query.append('endDate', params.endDate);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch<ApiResponse<LunchWeeklyCollectionReport>>(`/lunch/reports/weekly${qs}`);
  },

  getMonthlyLunchReport: async (params?: {
    year?: number;
    month?: number;
  }): Promise<ApiResponse<LunchMonthlyCollectionReport>> => {
    const query = new URLSearchParams();
    if (params?.year) query.append('year', String(params.year));
    if (params?.month) query.append('month', String(params.month));
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch<ApiResponse<LunchMonthlyCollectionReport>>(`/lunch/reports/monthly${qs}`);
  },

  getLunchDashboardMetrics: async (): Promise<ApiResponse<LunchDashboardMetrics>> => {
    return apiFetch<ApiResponse<LunchDashboardMetrics>>('/lunch/dashboard-metrics');
  },

  getLunchSummary: async (params?: {
    schoolId?: string;
    termId?: string;
    academicYearId?: string;
  }): Promise<ApiResponse<LunchSummaryStats>> => {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          query.append(key, String(val));
        }
      });
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch<ApiResponse<LunchSummaryStats>>(`/lunch/summary${qs}`);
  },

  getParentChildrenLunchStatus: async (): Promise<ApiResponse<{ enrolledChildren: LunchEnrollmentItem[] }>> => {
    return apiFetch<ApiResponse<{ enrolledChildren: LunchEnrollmentItem[] }>>('/lunch/my-children');
  },

  // Lunch Expenses & Accounting API
  getLunchExpenses: async (params?: {
    schoolId?: string;
    termId?: string;
    academicYearId?: string;
    category?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }): Promise<ApiResponse<LunchExpenseItem[]>> => {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          query.append(key, String(val));
        }
      });
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch<ApiResponse<LunchExpenseItem[]>>(`/lunch/expenses${qs}`);
  },

  recordLunchExpense: async (data: {
    title: string;
    category: string;
    amount: number;
    expenseDate?: string;
    paymentMethod?: string;
    paymentReference?: string;
    vendorPayee: string;
    receiptVoucherNumber?: string;
    termId?: string;
    academicYearId?: string;
    notes?: string;
    receiptUrl?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/lunch/expenses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateLunchExpense: async (
    id: string,
    data: {
      title?: string;
      category?: string;
      amount?: number;
      expenseDate?: string;
      paymentMethod?: string;
      paymentReference?: string;
      vendorPayee?: string;
      receiptVoucherNumber?: string;
      termId?: string;
      academicYearId?: string;
      notes?: string;
      receiptUrl?: string;
    }
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/lunch/expenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteLunchExpense: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/lunch/expenses/${id}`, {
      method: 'DELETE',
    });
  },

  getLunchFinancialSummary: async (params?: {
    schoolId?: string;
    termId?: string;
    academicYearId?: string;
  }): Promise<ApiResponse<LunchFinancialSummary>> => {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          query.append(key, String(val));
        }
      });
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch<ApiResponse<LunchFinancialSummary>>(`/lunch/expenses/summary${qs}`);
  },
};

const getStoredConcerns = (): ConcernRecord[] => {
  try {
    const data = safeStorage.getItem('smartshule_concerns') || safeStorage.getItem('smartshule_complaints');
    if (data) return JSON.parse(data);
  } catch {}
  return [];
};
const getStoredComplaints = getStoredConcerns;

const saveStoredConcerns = (items: ConcernRecord[]) => {
  try {
    safeStorage.setItem('smartshule_concerns', JSON.stringify(items));
    safeStorage.setItem('smartshule_complaints', JSON.stringify(items));
  } catch {}
};
const saveStoredComplaints = saveStoredConcerns;

// ==========================================
// LIBRARY MANAGEMENT API CLIENT
// ==========================================

export const libraryApi = {
  getBooks: async (params?: {
    schoolId?: string;
    category?: string;
    gradeLevel?: string;
    condition?: string;
    availableOnly?: boolean;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<ApiResponse<Book[]>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.category) q.append('category', params.category);
    if (params?.gradeLevel) q.append('gradeLevel', params.gradeLevel);
    if (params?.condition) q.append('condition', params.condition);
    if (params?.availableOnly) q.append('availableOnly', 'true');
    if (params?.search) q.append('search', params.search);
    if (params?.limit) q.append('limit', String(params.limit));
    if (params?.offset) q.append('offset', String(params.offset));
    const qs = q.toString();
    return apiFetch<ApiResponse<Book[]>>(`/library/books${qs ? `?${qs}` : ''}`);
  },

  getBook: async (id: string): Promise<ApiResponse<Book>> => {
    return apiFetch<ApiResponse<Book>>(`/library/books/${id}`);
  },

  createBook: async (data: Partial<Book>): Promise<ApiResponse<Book>> => {
    return apiFetch<ApiResponse<Book>>('/library/books', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateBook: async (id: string, data: Partial<Book>): Promise<ApiResponse<Book>> => {
    return apiFetch<ApiResponse<Book>>(`/library/books/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteBook: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/library/books/${id}`, {
      method: 'DELETE',
    });
  },

  getLoans: async (params?: {
    schoolId?: string;
    bookId?: string;
    borrowerId?: string;
    borrowerType?: string;
    status?: string;
    search?: string;
    isOverdue?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<ApiResponse<BookLoan[]>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.bookId) q.append('bookId', params.bookId);
    if (params?.borrowerId) q.append('borrowerId', params.borrowerId);
    if (params?.borrowerType) q.append('borrowerType', params.borrowerType);
    if (params?.status) q.append('status', params.status);
    if (params?.search) q.append('search', params.search);
    if (params?.isOverdue) q.append('isOverdue', 'true');
    if (params?.limit) q.append('limit', String(params.limit));
    if (params?.offset) q.append('offset', String(params.offset));
    const qs = q.toString();
    return apiFetch<ApiResponse<BookLoan[]>>(`/library/loans${qs ? `?${qs}` : ''}`);
  },

  getLoan: async (id: string): Promise<ApiResponse<BookLoan>> => {
    return apiFetch<ApiResponse<BookLoan>>(`/library/loans/${id}`);
  },

  issueBook: async (data: {
    bookId: string;
    borrowerType: 'STUDENT' | 'TEACHER' | 'STAFF';
    borrowerId: string;
    borrowerName: string;
    borrowerAdmissionOrNumber?: string;
    borrowerGradeOrClass?: string;
    dueDate: string;
    issueDate?: string;
    remarks?: string;
    schoolId?: string;
  }): Promise<ApiResponse<BookLoan>> => {
    return apiFetch<ApiResponse<BookLoan>>('/library/loans/issue', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  returnBook: async (
    loanId: string,
    data: {
      returnDate?: string;
      fineAmount?: number;
      finePaid?: boolean;
      remarks?: string;
    }
  ): Promise<ApiResponse<BookLoan>> => {
    return apiFetch<ApiResponse<BookLoan>>(`/library/loans/${loanId}/return`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateLoanStatus: async (
    loanId: string,
    data: {
      status: string;
      fineAmount?: number;
      finePaid?: boolean;
      remarks?: string;
    }
  ): Promise<ApiResponse<BookLoan>> => {
    return apiFetch<ApiResponse<BookLoan>>(`/library/loans/${loanId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteLoan: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/library/loans/${id}`, {
      method: 'DELETE',
    });
  },

  getStats: async (schoolId?: string): Promise<ApiResponse<LibraryStats>> => {
    return apiFetch<ApiResponse<LibraryStats>>(`/library/stats${schoolId ? `?schoolId=${schoolId}` : ''}`);
  },

  // ==========================================
  // ANNOUNCEMENTS & NOTICE BOARD
  // ==========================================
  getAnnouncements: async (params?: Record<string, any>): Promise<ApiResponse<Announcement[]>> => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return apiFetch<ApiResponse<Announcement[]>>(`/announcements${qs}`);
  },

  getAnnouncement: async (id: string): Promise<ApiResponse<Announcement>> => {
    return apiFetch<ApiResponse<Announcement>>(`/announcements/${id}`);
  },

  createAnnouncement: async (data: Partial<Announcement>): Promise<ApiResponse<Announcement>> => {
    return apiFetch<ApiResponse<Announcement>>('/announcements', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateAnnouncement: async (id: string, data: Partial<Announcement>): Promise<ApiResponse<Announcement>> => {
    return apiFetch<ApiResponse<Announcement>>(`/announcements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteAnnouncement: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/announcements/${id}`, {
      method: 'DELETE',
    });
  },

  togglePinAnnouncement: async (id: string): Promise<ApiResponse<Announcement>> => {
    return apiFetch<ApiResponse<Announcement>>(`/announcements/${id}/pin`, {
      method: 'POST',
    });
  },

  acknowledgeAnnouncement: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/announcements/${id}/acknowledge`, {
      method: 'POST',
    });
  },

  // ==========================================
  // STAFF PAYROLL & LEAVE MANAGEMENT
  // ==========================================
  getPayrollStats: async (month?: string): Promise<ApiResponse<any>> => {
    const params = month ? `?month=${month}` : '';
    return apiFetch<ApiResponse<any>>(`/payroll/stats${params}`);
  },

  getPayrolls: async (month?: string): Promise<ApiResponse<PayrollRecord[]>> => {
    const params = month ? `?month=${month}` : '';
    return apiFetch<ApiResponse<PayrollRecord[]>>(`/payroll${params}`);
  },

  generateMonthlyPayroll: async (month: string): Promise<ApiResponse<PayrollRecord[]>> => {
    return apiFetch<ApiResponse<PayrollRecord[]>>('/payroll/generate', {
      method: 'POST',
      body: JSON.stringify({ month }),
    });
  },

  createCustomPayroll: async (data: Partial<PayrollRecord>): Promise<ApiResponse<PayrollRecord>> => {
    return apiFetch<ApiResponse<PayrollRecord>>('/payroll/custom', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  approvePayroll: async (id: string): Promise<ApiResponse<PayrollRecord>> => {
    return apiFetch<ApiResponse<PayrollRecord>>(`/payroll/${id}/approve`, {
      method: 'PATCH',
    });
  },

  markPayrollPaid: async (
    id: string,
    paymentMethod: string,
    reference?: string,
    options?: { amount?: number; paymentDate?: string; fundingAccount?: string; notes?: string }
  ): Promise<ApiResponse<PayrollRecord>> => {
    return apiFetch<ApiResponse<PayrollRecord>>(`/payroll/${id}/pay`, {
      method: 'PATCH',
      body: JSON.stringify({
        paymentMethod,
        reference,
        amount: options?.amount,
        paymentDate: options?.paymentDate,
        fundingAccount: options?.fundingAccount,
        notes: options?.notes,
      }),
    });
  },

  recordSalaryPayment: async (
    id: string,
    data: {
      amount?: number;
      paymentMethod: string;
      paymentReference: string;
      paymentDate?: string;
      fundingAccount?: string;
      voucherNumber?: string;
      notes?: string;
    }
  ): Promise<ApiResponse<{ payroll: PayrollRecord; expense: any }>> => {
    return apiFetch<ApiResponse<{ payroll: PayrollRecord; expense: any }>>(`/payroll/${id}/disburse`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  payPayrollBatch: async (data: {
    month: string;
    paymentMethod: string;
    payrollIds?: string[];
    batchReference?: string;
    paymentDate?: string;
    fundingAccount?: string;
    notes?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/payroll/batch/pay', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  reverseSalaryPayment: async (
    id: string,
    reversalReason: string
  ): Promise<ApiResponse<{ message: string; payroll: PayrollRecord; reversedExpenseVoucher?: string }>> => {
    return apiFetch<ApiResponse<{ message: string; payroll: PayrollRecord; reversedExpenseVoucher?: string }>>(`/payroll/${id}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reversalReason }),
    });
  },

  getPayrollReconciliation: async (month?: string): Promise<ApiResponse<any>> => {
    const params = month ? `?month=${month}` : '';
    return apiFetch<ApiResponse<any>>(`/payroll/reconciliation${params}`);
  },

  deletePayroll: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/payroll/${id}`, {
      method: 'DELETE',
    });
  },

  getStaffLeaveOverview:(document=false):Promise<ApiResponse<import('../types').StaffLeaveOverview>>=>apiFetch(`/staff-leave${document?'?document=report':''}`),
  getEmployeeProfiles:(filters?:{q?:string;status?:string;category?:string}):Promise<ApiResponse<any[]>>=>{const params=new URLSearchParams();Object.entries(filters||{}).forEach(([key,value])=>{if(value)params.set(key,value);});return apiFetch(`/hr/employees${params.size?'?'+params.toString():''}`);},
  getEmployeeProfile:(id:string):Promise<ApiResponse<any>>=>apiFetch(`/hr/employees/${encodeURIComponent(id)}`),
  getEmployeeCandidates:(q=''):Promise<ApiResponse<any[]>>=>apiFetch(`/hr/employees/candidates${q?'?'+new URLSearchParams({q}).toString():''}`),
  createEmployeeDraft:(data:any):Promise<ApiResponse<any>>=>apiFetch('/hr/employees',{method:'POST',body:JSON.stringify(data)}),
  updateEmployeeDraft:(id:string,data:any):Promise<ApiResponse<any>>=>apiFetch(`/hr/employees/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify(data)}),
  getHrCompliance:():Promise<ApiResponse<any[]>>=>apiFetch('/hr/employees/compliance'),
  createHrCompliance:(data:any):Promise<ApiResponse<any>>=>apiFetch('/hr/employees/compliance',{method:'POST',body:JSON.stringify(data)}),
  updateHrCompliance:(id:string,data:any):Promise<ApiResponse<any>>=>apiFetch(`/hr/employees/compliance/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify(data)}),
  withdrawLeave:(id:string):Promise<ApiResponse<StaffLeave>>=>apiFetch(`/staff-leave/${encodeURIComponent(id)}/withdraw`,{method:'PATCH'}),
  saveLeavePolicy:(policy:import('../types').LeavePolicy):Promise<ApiResponse<import('../types').LeavePolicy>>=>apiFetch('/staff-leave/policy',{method:'PUT',body:JSON.stringify(policy)}),
  getLeavePayrollImpact:(month?:string):Promise<ApiResponse<import('../types').LeavePayrollImpact[]>>=>apiFetch(`/staff-leave/payroll-impact${month?'?'+new URLSearchParams({month}):''}`),

  getLeaves: async (teacherId?: string): Promise<ApiResponse<StaffLeave[]>> => {
    const params = teacherId ? `?teacherId=${teacherId}` : '';
    return apiFetch<ApiResponse<StaffLeave[]>>(`/payroll/leaves/list${params}`);
  },

  applyLeave: async (data: any): Promise<ApiResponse<StaffLeave>> => {
    return apiFetch<ApiResponse<StaffLeave>>('/staff-leave/apply', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  reviewLeave: async (id: string, action: 'APPROVE' | 'REJECT' | 'APPROVED' | 'REJECTED', remarks?: string): Promise<ApiResponse<StaffLeave>> => {
    return apiFetch<ApiResponse<StaffLeave>>(`/staff-leave/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ action:action==='APPROVED'?'APPROVE':action==='REJECTED'?'REJECT':action, remarks }),
    });
  },

  getMySalary: async (): Promise<ApiResponse<any[]>> => {
    return apiFetch<ApiResponse<any[]>>('/payroll/my-salary');
  },
  resolveSalaryDispute: (id:string,remarks:string):Promise<ApiResponse<PayrollRecord>> => apiFetch(`/payroll/${encodeURIComponent(id)}/dispute/resolve`,{method:'POST',body:JSON.stringify({remarks})}),

  acknowledgeSalary: async (
    id: string,
    data: { statement?: string; method?: string; signature?: string; expectedAmountPaid?: number; expectedPaymentReference?: string }
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/payroll/${id}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getSalaryAcknowledgementsReport: async (month?: string): Promise<ApiResponse<any>> => {
    const params = month ? `?month=${month}` : '';
    return apiFetch<ApiResponse<any>>(`/payroll/acknowledgements-report${params}`);
  },

  disputeSalary: async (
    id: string,
    reason: string
  ): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/payroll/${id}/dispute`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  // Financial Approvals
  requestFinancialApproval: async (data: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/approvals/request', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  verifyAndExecuteFinancialApproval: async (data: { requestId: string; code: string }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/finance/approvals/verify-and-execute', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getPendingFinancialApprovals: async (schoolId?: string): Promise<ApiResponse<any[]>> => {
    const params = schoolId ? `?schoolId=${schoolId}` : '';
    return apiFetch<ApiResponse<any[]>>(`/finance/approvals/pending${params}`);
  },

  // ==========================================
  // CLINIC & INFIRMARY
  // ==========================================
  getClinicStats: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/clinic/stats');
  },

  getStudentMedicalProfile: async (studentId: string): Promise<ApiResponse<StudentMedicalProfile>> => {
    return apiFetch<ApiResponse<StudentMedicalProfile>>(`/clinic/profile/${studentId}`);
  },

  updateStudentMedicalProfile: async (studentId: string, data: Partial<StudentMedicalProfile>): Promise<ApiResponse<StudentMedicalProfile>> => {
    return apiFetch<ApiResponse<StudentMedicalProfile>>(`/clinic/profile/${studentId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  getClinicVisits: async (studentId?: string, date?: string): Promise<ApiResponse<ClinicVisit[]>> => {
    const params = new URLSearchParams();
    if (studentId) params.append('studentId', studentId);
    if (date) params.append('date', date);
    return apiFetch<ApiResponse<ClinicVisit[]>>(`/clinic/visits?${params.toString()}`);
  },

  logClinicVisit: async (data: any): Promise<ApiResponse<ClinicVisit>> => {
    return apiFetch<ApiResponse<ClinicVisit>>('/clinic/visits', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateClinicVisitStatus: async (id: string, status: string, referredHospitalName?: string): Promise<ApiResponse<ClinicVisit>> => {
    return apiFetch<ApiResponse<ClinicVisit>>(`/clinic/visits/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, referredHospitalName }),
    });
  },

  // ==========================================
  // INVENTORY & FIXED ASSETS
  // ==========================================
  getInventoryStats: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/inventory/stats');
  },

  getInventoryReports: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/inventory/reports');
  },

  getInventoryItems: async (category?: string): Promise<ApiResponse<InventoryItem[]>> => {
    const params = category ? `?category=${category}` : '';
    return apiFetch<ApiResponse<InventoryItem[]>>(`/inventory/items${params}`);
  },

  addInventoryItem: async (data: any): Promise<ApiResponse<InventoryItem>> => {
    return apiFetch<ApiResponse<InventoryItem>>('/inventory/items', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateInventoryItem: async (id: string, data: any): Promise<ApiResponse<InventoryItem>> => {
    return apiFetch<ApiResponse<InventoryItem>>(`/inventory/items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteInventoryItem: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/inventory/items/${id}`, {
      method: 'DELETE',
    });
  },

  getLowStockAlerts: async (): Promise<ApiResponse<InventoryItem[]>> => {
    return apiFetch<ApiResponse<InventoryItem[]>>('/inventory/low-stock');
  },

  // Purchase Requests & Approvals
  getPurchaseRequests: async (filters?: { status?: string; itemId?: string }): Promise<ApiResponse<InventoryPurchaseRequest[]>> => {
    const query = new URLSearchParams();
    if (filters?.status) query.append('status', filters.status);
    if (filters?.itemId) query.append('itemId', filters.itemId);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch<ApiResponse<InventoryPurchaseRequest[]>>(`/inventory/purchase-requests${qs}`);
  },

  createPurchaseRequest: async (data: any): Promise<ApiResponse<InventoryPurchaseRequest>> => {
    return apiFetch<ApiResponse<InventoryPurchaseRequest>>('/inventory/purchase-requests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  approvePurchaseRequest: async (id: string, notes?: string): Promise<ApiResponse<InventoryPurchaseRequest>> => {
    return apiFetch<ApiResponse<InventoryPurchaseRequest>>(`/inventory/purchase-requests/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  },

  rejectPurchaseRequest: async (id: string, reason: string): Promise<ApiResponse<InventoryPurchaseRequest>> => {
    return apiFetch<ApiResponse<InventoryPurchaseRequest>>(`/inventory/purchase-requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  // Goods Received Notes (GRN)
  receiveGoods: async (data: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/inventory/grn', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getGoodsReceivedNotes: async (purchaseRequestId?: string): Promise<ApiResponse<GoodsReceivedNote[]>> => {
    const params = purchaseRequestId ? `?purchaseRequestId=${purchaseRequestId}` : '';
    return apiFetch<ApiResponse<GoodsReceivedNote[]>>(`/inventory/grn${params}`);
  },

  // Supplier Invoices & Accounts Payable
  getSupplierInvoices: async (filters?: { paymentStatus?: string; supplierName?: string }): Promise<ApiResponse<SupplierInvoice[]>> => {
    const query = new URLSearchParams();
    if (filters?.paymentStatus) query.append('paymentStatus', filters.paymentStatus);
    if (filters?.supplierName) query.append('supplierName', filters.supplierName);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch<ApiResponse<SupplierInvoice[]>>(`/inventory/supplier-invoices${qs}`);
  },

  recordSupplierInvoice: async (data: any): Promise<ApiResponse<SupplierInvoice>> => {
    return apiFetch<ApiResponse<SupplierInvoice>>('/inventory/supplier-invoices', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  disburseSupplierPayment: async (id: string, data: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/inventory/supplier-invoices/${id}/pay`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  reverseSupplierPayment: async (id: string, reason: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/inventory/supplier-invoices/${id}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  // Stock Movements & Operations
  issueStock: async (data: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/inventory/issue', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  adjustStock: async (data: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  disposeStock: async (data: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/inventory/dispose', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getStockMovements: async (filters?: { itemId?: string; movementType?: string }): Promise<ApiResponse<StockMovement[]>> => {
    const query = new URLSearchParams();
    if (filters?.itemId) query.append('itemId', filters.itemId);
    if (filters?.movementType) query.append('movementType', filters.movementType);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return apiFetch<ApiResponse<StockMovement[]>>(`/inventory/movements${qs}`);
  },

  recordStockTransaction: async (data: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/inventory/transactions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getStockTransactions: async (itemId?: string): Promise<ApiResponse<StockTransaction[]>> => {
    const params = itemId ? `?itemId=${itemId}` : '';
    return apiFetch<ApiResponse<StockTransaction[]>>(`/inventory/transactions${params}`);
  },

  getFixedAssets: async (category?: string): Promise<ApiResponse<FixedAsset[]>> => {
    const params = category ? `?category=${category}` : '';
    return apiFetch<ApiResponse<FixedAsset[]>>(`/inventory/assets${params}`);
  },

  addFixedAsset: async (data: any): Promise<ApiResponse<FixedAsset>> => {
    return apiFetch<ApiResponse<FixedAsset>>('/inventory/assets', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateFixedAsset: async (id: string, data: any): Promise<ApiResponse<FixedAsset>> => {
    return apiFetch<ApiResponse<FixedAsset>>(`/inventory/assets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteFixedAsset: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/inventory/assets/${id}`, {
      method: 'DELETE',
    });
  },

  // ==========================================
  // DISCIPLINE & CO-CURRICULAR CLUBS
  // ==========================================
  getDisciplineStats: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/discipline/stats');
  },

  getClubs: async (): Promise<ApiResponse<CoCurricularClub[]>> => {
    return apiFetch<ApiResponse<CoCurricularClub[]>>('/discipline/clubs');
  },

  getClub: async (id: string): Promise<ApiResponse<CoCurricularClub>> => {
    return apiFetch<ApiResponse<CoCurricularClub>>(`/discipline/clubs/${id}`);
  },

  createClub: async (data: any): Promise<ApiResponse<CoCurricularClub>> => {
    return apiFetch<ApiResponse<CoCurricularClub>>('/discipline/clubs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  addClubMember: async (clubId: string, studentId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/discipline/clubs/${clubId}/members`, {
      method: 'POST',
      body: JSON.stringify({ studentId }),
    });
  },

  removeClubMember: async (clubId: string, studentId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/discipline/clubs/${clubId}/members/${studentId}`, {
      method: 'DELETE',
    });
  },

  deleteClub: async (id: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/discipline/clubs/${id}`, {
      method: 'DELETE',
    });
  },

  getDisciplineIncidents: async (studentId?: string, type?: string): Promise<ApiResponse<DisciplineIncident[]>> => {
    const params = new URLSearchParams();
    if (studentId) params.append('studentId', studentId);
    if (type) params.append('type', type);
    return apiFetch<ApiResponse<DisciplineIncident[]>>(`/discipline/incidents?${params.toString()}`);
  },

  logDisciplineIncident: async (data: any): Promise<ApiResponse<DisciplineIncident>> => {
    return apiFetch<ApiResponse<DisciplineIncident>>('/discipline/incidents', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getStudentDisciplineProfile: async (studentId: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/discipline/student/${studentId}`);
  },

  // ==========================================
  // MASTER BROADSHEETS
  // ==========================================
  getStreamBroadsheet: async (
    streamId: string,
    termId?: string,
    academicYearId?: string,
    classId?: string,
    examType?: string,
    gradeLevel?: string
  ): Promise<ApiResponse<BroadsheetResult>> => {
    const params = new URLSearchParams();
    params.append('streamId', streamId);
    if (termId) params.append('termId', termId);
    if (academicYearId) params.append('academicYearId', academicYearId);
    if (classId) params.append('classId', classId);
    if (examType) params.append('examType', examType);
    if (gradeLevel) params.append('gradeLevel', gradeLevel);
    return apiFetch<ApiResponse<BroadsheetResult>>(`/broadsheets/stream?${params.toString()}`);
  },

  getBroadsheetAnalytics: async (classId: string, termId?: string, academicYearId?: string): Promise<ApiResponse<{
    classId: string;
    className: string;
    classRankings: any[];
    bestClassesPerSubject: any[];
    bestStudentsPerSubject: any[];
  }>> => {
    const params = new URLSearchParams();
    params.append('classId', classId);
    if (termId) params.append('termId', termId);
    if (academicYearId) params.append('academicYearId', academicYearId);
    return apiFetch<ApiResponse<any>>(`/broadsheets/analytics?${params.toString()}`);
  },

  // Daily Occurrence Book (OB) / Incident Records
  getOccurrences: async (params?: {
    date?: string;
    startDate?: string;
    endDate?: string;
    category?: string;
    severity?: string;
    status?: string;
    studentId?: string;
    teacherId?: string;
    search?: string;
  }): Promise<ApiResponse<OccurrenceRecord[]>> => {
    const q = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val) q.append(key, val);
      });
    }
    const queryStr = q.toString();
    return apiFetch<ApiResponse<OccurrenceRecord[]>>(`/occurrences${queryStr ? `?${queryStr}` : ''}`);
  },

  getOccurrenceDailySummary: async (date?: string): Promise<ApiResponse<OccurrenceDailySummary>> => {
    const q = date ? `?date=${encodeURIComponent(date)}` : '';
    return apiFetch<ApiResponse<OccurrenceDailySummary>>(`/occurrences/daily-summary${q}`);
  },

  getOccurrence: async (id: string): Promise<ApiResponse<OccurrenceRecord>> => {
    return apiFetch<ApiResponse<OccurrenceRecord>>(`/occurrences/${id}`);
  },

  createOccurrence: async (data: any): Promise<ApiResponse<OccurrenceRecord>> => {
    return apiFetch<ApiResponse<OccurrenceRecord>>('/occurrences', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateOccurrenceStatus: async (
    id: string,
    statusData: { status: string; resolutionNotes?: string; resolvedBy?: string }
  ): Promise<ApiResponse<OccurrenceRecord>> => {
    return apiFetch<ApiResponse<OccurrenceRecord>>(`/occurrences/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(statusData),
    });
  },

  updateOccurrence: async (id: string, data: any): Promise<ApiResponse<OccurrenceRecord>> => {
    return apiFetch<ApiResponse<OccurrenceRecord>>(`/occurrences/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteOccurrence: async (id: string): Promise<ApiResponse<{ message: string }>> => {
    return apiFetch<ApiResponse<{ message: string }>>(`/occurrences/${id}`, {
      method: 'DELETE',
    });
  },

  // ==========================================
  // CURRICULUM PROGRESS TRACKER
  // ==========================================
  getCurriculumTrackers: async (params?: {
    schoolId?: string;
    teacherId?: string;
    classRoomId?: string;
    streamId?: string;
    learningAreaId?: string;
    term?: string;
    academicYear?: string;
    status?: string;
    search?: string;
  }): Promise<ApiResponse<CurriculumTracker[]>> => {
    const q = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '') q.append(k, String(v));
      });
    }
    return apiFetch<ApiResponse<CurriculumTracker[]>>(`/curriculum-tracker?${q.toString()}`);
  },

  getCurriculumTrackerById: async (id: string): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>(`/curriculum-tracker/${id}`);
  },

  createCurriculumTracker: async (data: CreateCurriculumTrackerDTO): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>('/curriculum-tracker', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateTrackerWeekPlan: async (
    id: string,
    weekNumber: number,
    data: Partial<CurriculumTrackerWeekItem>
  ): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>(`/curriculum-tracker/${id}/weeks/${weekNumber}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  confirmTrackerWeekCovered: async (
    id: string,
    weekNumber: number,
    data: ConfirmWeekCoveredDTO
  ): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>(`/curriculum-tracker/${id}/weeks/${weekNumber}/confirm-covered`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  submitTrackerWeek: async (
    id: string,
    weekNumber: number,
    data: { lessonsTaught?: number; teacherComment?: string }
  ): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>(`/curriculum-tracker/${id}/weeks/${weekNumber}/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  approveTrackerWeek: async (
    id: string,
    weekNumber: number,
    data: { remarks?: string }
  ): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>(`/curriculum-tracker/${id}/weeks/${weekNumber}/approve`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  returnTrackerWeek: async (
    id: string,
    weekNumber: number,
    data: { reason: string }
  ): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>(`/curriculum-tracker/${id}/weeks/${weekNumber}/return`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  overrideTrackerWeek: async (
    id: string,
    weekNumber: number,
    data: { status: 'EXEMPTED' | 'RESCHEDULED'; reason: string }
  ): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>(`/curriculum-tracker/${id}/weeks/${weekNumber}/override`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateTrackerWeekComment: async (
    id: string,
    weekNumber: number,
    comment: string
  ): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>(`/curriculum-tracker/${id}/weeks/${weekNumber}/comment`, {
      method: 'PUT',
      body: JSON.stringify({ comment }),
    });
  },

  batchUpdateTrackerWeeks: async (
    id: string,
    weeks: Partial<CurriculumTrackerWeekItem>[]
  ): Promise<ApiResponse<CurriculumTracker>> => {
    return apiFetch<ApiResponse<CurriculumTracker>>(`/curriculum-tracker/${id}/batch-weeks`, {
      method: 'PUT',
      body: JSON.stringify({ weeks }),
    });
  },

  getCurriculumSummary: async (params?: {
    schoolId?: string;
    term?: string;
    academicYear?: string;
  }): Promise<ApiResponse<CurriculumSchoolSummary>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.term) q.append('term', params.term);
    if (params?.academicYear) q.append('academicYear', params.academicYear);
    return apiFetch<ApiResponse<CurriculumSchoolSummary>>(`/curriculum-tracker/summary?${q.toString()}`);
  },

  deleteCurriculumTracker: async (id: string): Promise<ApiResponse<{ message: string }>> => {
    return apiFetch<ApiResponse<{ message: string }>>(`/curriculum-tracker/${id}`, {
      method: 'DELETE',
    });
  },

  addCurriculumDailyLog: async (
    trackerId: string,
    data: AddDailyLogDTO
  ): Promise<ApiResponse<{ tracker: CurriculumTracker; log: CurriculumTrackerDailyLog }>> => {
    return apiFetch<ApiResponse<{ tracker: CurriculumTracker; log: CurriculumTrackerDailyLog }>>(`/curriculum-tracker/${trackerId}/daily-logs`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateCurriculumDailyLog: async (
    trackerId: string,
    logId: string,
    data: UpdateDailyLogDTO
  ): Promise<ApiResponse<{ tracker: CurriculumTracker; log: CurriculumTrackerDailyLog }>> => {
    return apiFetch<ApiResponse<{ tracker: CurriculumTracker; log: CurriculumTrackerDailyLog }>>(`/curriculum-tracker/${trackerId}/daily-logs/${logId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  endorseCurriculumDailyLog: async (
    trackerId: string,
    logId: string,
    data: EndorseDailyLogDTO
  ): Promise<ApiResponse<{ tracker: CurriculumTracker; log: CurriculumTrackerDailyLog }>> => {
    return apiFetch<ApiResponse<{ tracker: CurriculumTracker; log: CurriculumTrackerDailyLog }>>(`/curriculum-tracker/${trackerId}/daily-logs/${logId}/endorse`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteCurriculumDailyLog: async (
    trackerId: string,
    logId: string
  ): Promise<ApiResponse<{ message: string }>> => {
    return apiFetch<ApiResponse<{ message: string }>>(`/curriculum-tracker/${trackerId}/daily-logs/${logId}`, {
      method: 'DELETE',
    });
  },

  getCurriculumDailyLogs: async (params?: {
    schoolId?: string;
    teacherId?: string;
    classRoomId?: string;
    learningAreaId?: string;
    date?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }): Promise<ApiResponse<EnrichedDailyLog[]>> => {
    const q = new URLSearchParams();
    if (params?.schoolId) q.append('schoolId', params.schoolId);
    if (params?.teacherId) q.append('teacherId', params.teacherId);
    if (params?.classRoomId) q.append('classRoomId', params.classRoomId);
    if (params?.learningAreaId) q.append('learningAreaId', params.learningAreaId);
    if (params?.date) q.append('date', params.date);
    if (params?.startDate) q.append('startDate', params.startDate);
    if (params?.endDate) q.append('endDate', params.endDate);
    if (params?.search) q.append('search', params.search);
    return apiFetch<ApiResponse<EnrichedDailyLog[]>>(`/curriculum-tracker/daily-logs?${q.toString()}`);
  },
};

export const signatureApi = {
  getMySignature: async (): Promise<ApiResponse<{
    isConfigured: boolean;
    emailVerified: boolean;
    email: string | null;
    profile?: {
      id: string;
      userId: string;
      signatureType: 'DRAWN' | 'TYPED' | 'UPLOADED';
      signatureData: string;
      fontStyle?: string;
      consentGiven: boolean;
      consentGivenAt: string;
      isActive: boolean;
      version: number;
      createdAt: string;
      updatedAt: string;
    };
  }>> => {
    return apiFetch<ApiResponse<any>>('/signatures/me');
  },

  getMySignatureProfile: async (): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/signatures/me');
  },

  saveMySignature: async (payload: {
    signatureType: 'DRAWN' | 'TYPED' | 'UPLOADED';
    signatureData: string;
    fontStyle?: string;
    consentConfirmed: boolean;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/signatures/me', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deactivateMySignature: async (): Promise<ApiResponse<{ message: string }>> => {
    return apiFetch<ApiResponse<any>>('/signatures/me', {
      method: 'DELETE',
    });
  },

  initiateSigningChallenge: async (payload: {
    documentId: string;
    documentType: string;
    documentVersion: string;
    documentTitle: string;
    documentContent: string;
  }): Promise<ApiResponse<{
    challengeId: string;
    documentId: string;
    documentVersion: string;
    documentHash: string;
    expiresAt: string;
    resendAvailableInSeconds: number;
    maskedEmail: string;
    debugOtp?: string;
  }>> => {
    return apiFetch<ApiResponse<any>>('/signatures/challenge', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  verifyAndSignDocument: async (payload: {
    challengeId: string;
    otpCode: string;
    documentId: string;
    documentType: string;
    documentVersion: string;
    documentContent: string;
    auditMetadata?: Record<string, any>;
  }): Promise<ApiResponse<{
    signatureRecord: {
      id: string;
      documentId: string;
      documentType: string;
      documentVersion: string;
      documentHash: string;
      signatureProfileId: string;
      signatureProfileVersion: number;
      signatureDataSnapshot: string;
      signatureType: string;
      signerUserId: string;
      signerName: string;
      signerRole: string;
      signerEmail: string;
      otpChallengeId: string;
      signedAt: string;
    };
  }>> => {
    return apiFetch<ApiResponse<any>>('/signatures/verify-and-sign', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getDocumentSignatures: async (documentId: string): Promise<ApiResponse<any[]>> => {
    return apiFetch<ApiResponse<any[]>>(`/signatures/records/${encodeURIComponent(documentId)}`);
  },

  verifyDocumentIntegrity: async (payload: {
    signatureRecordId: string;
    documentContent: string;
  }): Promise<ApiResponse<{
    isValid: boolean;
    recordedHash: string;
    currentHash: string;
    signatureRecord: any;
  }>> => {
    return apiFetch<ApiResponse<any>>('/signatures/verify-document', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Document Signing Policies & Archive
  getSigningPolicies: async (): Promise<ApiResponse<any[]>> => {
    return apiFetch<ApiResponse<any[]>>('/signatures/policies');
  },

  getSigningPolicy: async (documentType: string): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>(`/signatures/policies/${encodeURIComponent(documentType)}`);
  },

  updateSigningPolicy: async (payload: any): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/signatures/policies', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getSignatureRecords: async (params?: {
    limit?: number;
    offset?: number;
    documentType?: string;
    documentId?: string;
    signerId?: string;
  }): Promise<ApiResponse<any[]>> => {
    const q = new URLSearchParams();
    if (params?.limit) q.set('limit', params.limit.toString());
    if (params?.offset) q.set('offset', params.offset.toString());
    if (params?.documentType) q.set('documentType', params.documentType);
    if (params?.documentId) q.set('documentId', params.documentId);
    if (params?.signerId) q.set('signerId', params.signerId);
    const queryString = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<ApiResponse<any[]>>(`/signatures/records${queryString}`);
  },

  // Bulk Signing Operations
  prepareBulkSigning: async (payload: {
    documentType: string;
    scopeDescription: string;
    items: Array<{
      documentId: string;
      documentTitle: string;
      studentId?: string;
      studentName?: string;
      documentVersion?: string;
      documentContent: string;
    }>;
  }): Promise<ApiResponse<{
    batch: any;
    items: any[];
    summary: { total: number; ready: number; blocked: number };
  }>> => {
    return apiFetch<ApiResponse<any>>('/signatures/bulk/prepare', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  initiateBulkChallenge: async (payload: {
    batchId: string;
    batchDigest: string;
  }): Promise<ApiResponse<{
    challengeId: string;
    batchId: string;
    expiresAt: string;
    resendAvailableInSeconds: number;
    maskedEmail: string;
    debugOtp?: string;
  }>> => {
    return apiFetch<ApiResponse<any>>('/signatures/bulk/challenge', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  executeBulkSigning: async (payload: {
    batchId: string;
    challengeId: string;
    otpCode: string;
  }): Promise<ApiResponse<{
    batch: any;
    items: any[];
    summary: { totalCount: number; signedCount: number; failedCount: number; status: string };
  }>> => {
    return apiFetch<ApiResponse<any>>('/signatures/bulk/execute', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  retryBulkSigning: async (payload: {
    batchId: string;
    challengeId: string;
    otpCode: string;
  }): Promise<ApiResponse<{
    batch: any;
    items: any[];
    summary: { totalCount: number; signedCount: number; failedCount: number; status: string };
  }>> => {
    return apiFetch<ApiResponse<any>>('/signatures/bulk/retry', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getBatchDetails: async (batchId: string): Promise<ApiResponse<{ batch: any; items: any[] }>> => {
    return apiFetch<ApiResponse<any>>(`/signatures/bulk/batches/${encodeURIComponent(batchId)}`);
  },

  getMyBatches: async (): Promise<ApiResponse<any[]>> => {
    return apiFetch<ApiResponse<any[]>>('/signatures/bulk/batches');
  },
};

export const parentConsentApi = {
  getMyConsents: async (): Promise<ApiResponse<{ hasLinkedChildren: boolean; children: any[]; consents: ParentConsentItem[] }>> => {
    return apiFetch<ApiResponse<{ hasLinkedChildren: boolean; children: any[]; consents: ParentConsentItem[] }>>('/parent-consents/my-consents');
  },

  submitConsent: async (data: {
    consentRequestId: string;
    studentId: string;
    decision: 'CONSENTED' | 'DECLINED';
    notes?: string;
    parentName: string;
    parentRelationship?: string;
    parentNationalId?: string;
    parentPhone?: string;
    signatureType?: string;
    signatureData?: string;
  }): Promise<ApiResponse<any>> => {
    return apiFetch<ApiResponse<any>>('/parent-consents/respond', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getAdminRequests: async (): Promise<ApiResponse<ParentConsentRequest[]>> => {
    return apiFetch<ApiResponse<ParentConsentRequest[]>>('/parent-consents/admin/requests');
  },

  createConsentRequest: async (data: Partial<ParentConsentRequest>): Promise<ApiResponse<ParentConsentRequest>> => {
    return apiFetch<ApiResponse<ParentConsentRequest>>('/parent-consents/admin/requests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateConsentRequest: async (id: string, data: Partial<ParentConsentRequest>): Promise<ApiResponse<ParentConsentRequest>> => {
    return apiFetch<ApiResponse<ParentConsentRequest>>(`/parent-consents/admin/requests/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  getConsentResponses: async (id: string): Promise<ApiResponse<{ request: ParentConsentRequest; roster: any[]; summary: any }>> => {
    return apiFetch<ApiResponse<any>>(`/parent-consents/admin/requests/${id}/responses`);
  },
};

// Unified apiService containing core and extended domain endpoints
export const apiService = {
  learnerSupport: <T=any>(path='',options:RequestInit={}):Promise<ApiResponse<T>> => apiFetch(`/learner-support${path}`,options),

  // IABMS enhancement APIs. Financial values are calculated and validated on the server.
  enhancementDashboard: ():Promise<ApiResponse<any>> => apiFetch('/system-enhancements/dashboard'),
  listScholarships: (studentId?:string):Promise<ApiResponse<any[]>> => apiFetch(`/system-enhancements/scholarships${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ''}`),
  createScholarship: (data:any):Promise<ApiResponse<any>> => apiFetch('/system-enhancements/scholarships',{method:'POST',body:JSON.stringify(data)}),
  reviewScholarship: (id:string,status:'APPROVED'|'REJECTED'):Promise<ApiResponse<any>> => apiFetch(`/system-enhancements/scholarships/${encodeURIComponent(id)}/review`,{method:'POST',body:JSON.stringify({status})}),
  listFeePayers: (studentId:string):Promise<ApiResponse<any[]>> => apiFetch(`/system-enhancements/fee-payers/${encodeURIComponent(studentId)}`),
  setFeePayer: (data:any):Promise<ApiResponse<any>> => apiFetch('/system-enhancements/fee-payers',{method:'POST',body:JSON.stringify(data)}),
  listTransportRoutes: ():Promise<ApiResponse<any[]>> => apiFetch('/system-enhancements/transport/routes'),
  createTransportRoute: (data:any):Promise<ApiResponse<any>> => apiFetch('/system-enhancements/transport/routes',{method:'POST',body:JSON.stringify(data)}),
  submitMpesaMessage: (data:any):Promise<ApiResponse<any>> => apiFetch('/system-enhancements/mpesa-submissions',{method:'POST',body:JSON.stringify(data)}),
  listMpesaSubmissions: (status?:string):Promise<ApiResponse<any[]>> => apiFetch(`/system-enhancements/mpesa-submissions${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  reviewMpesaSubmission: (id:string,status:string,remarks?:string):Promise<ApiResponse<any>> => apiFetch(`/system-enhancements/mpesa-submissions/${encodeURIComponent(id)}/review`,{method:'POST',body:JSON.stringify({status,remarks})}),
  listComplianceDocuments: (subjectType?:string,subjectId?:string):Promise<ApiResponse<any[]>> => { const q=new URLSearchParams();if(subjectType)q.set('subjectType',subjectType);if(subjectId)q.set('subjectId',subjectId);return apiFetch(`/system-enhancements/compliance-documents${q.toString()?`?${q}`:''}`); },
  createComplianceDocument: (data:any):Promise<ApiResponse<any>> => apiFetch('/system-enhancements/compliance-documents',{method:'POST',body:JSON.stringify(data)}),
  submitAdmissionApplication: (data:any):Promise<ApiResponse<any>> => apiFetch('/system-enhancements/admission-applications',{method:'POST',body:JSON.stringify(data)}),
  listAdmissionApplications: (status?:string):Promise<ApiResponse<any[]>> => apiFetch(`/system-enhancements/admission-applications${status?`?status=${encodeURIComponent(status)}`:''}`),
  reviewAdmissionApplication: (id:string,status:'APPROVED'|'REJECTED',remarks?:string):Promise<ApiResponse<any>> => apiFetch(`/system-enhancements/admission-applications/${encodeURIComponent(id)}/review`,{method:'POST',body:JSON.stringify({status,remarks})}),
  listAcademicRestrictions: (studentId?:string):Promise<ApiResponse<any[]>> => apiFetch(`/system-enhancements/restrictions${studentId?`?studentId=${encodeURIComponent(studentId)}`:''}`),
  createAcademicRestriction: (data:any):Promise<ApiResponse<any>> => apiFetch('/system-enhancements/restrictions',{method:'POST',body:JSON.stringify(data)}),
  liftAcademicRestriction: (id:string,exception=false):Promise<ApiResponse<any>> => apiFetch(`/system-enhancements/restrictions/${encodeURIComponent(id)}/lift`,{method:'POST',body:JSON.stringify({exception})}),

  downloadWeeklyMonitoring: async(id:string,format:'pdf'|'doc',context:any):Promise<void>=>{
    const query=new URLSearchParams({...Object.fromEntries(Object.entries(context).filter(([,value])=>value!==undefined&&value!=='').map(([key,value])=>[key,String(value)])),format,view:'monitoring'});
    const response=await fetch(`${API_BASE_URL}/curriculum/schemes/${encodeURIComponent(id)}/weekly/export?${query}`,{headers:getHeaders()});
    if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(error.message||'Register download failed.');}
    const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`Weekly_Syllabus_Monitoring_Register.${format==='doc'?'docx':format}`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  },
  getStaffContacts: ():Promise<ApiResponse<StaffContact[]>> => apiFetch('/staff-messages/contacts'),
  getStaffInbox: ():Promise<ApiResponse<StaffInbox>> => apiFetch('/staff-messages/conversations'),
  getStaffMessages: (userId:string,before?:string):Promise<ApiResponse<StaffMessagePage>> => apiFetch(`/staff-messages/conversations/${encodeURIComponent(userId)}${before?'?'+new URLSearchParams({before}):''}`),
  sendStaffMessage: (recipientId:string,body:string):Promise<ApiResponse<StaffMessage>> => apiFetch('/staff-messages/messages',{method:'POST',body:JSON.stringify({recipientId,body})}),
  broadcastToTeachers: (body:string):Promise<ApiResponse<{recipientCount:number;createdAt:string}>> => apiFetch('/staff-messages/broadcast/teachers',{method:'POST',body:JSON.stringify({body})}),
  readStaffMessages: (userId:string,throughId:string):Promise<ApiResponse<{read:boolean}>> => apiFetch(`/staff-messages/conversations/${encodeURIComponent(userId)}/read`,{method:'POST',body:JSON.stringify({throughId})}),
  schemePlanning: async (path:string,options:RequestInit={}):Promise<any> => apiFetch(`/curriculum/schemes/${path}`,options),
  saveSlotReflection: async (id:string,reflection:string,context:{academicYearId:string;termId:string}):Promise<any> => apiFetch(`/curriculum/lesson-plans/${id}/reflection?${new URLSearchParams(context)}`,{method:'PUT',body:JSON.stringify({reflection})}),
  downloadWeeklyScheme: async (id:string,format:'pdf'|'doc',context:{academicYearId:string;termId:string}):Promise<void> => {
    const response=await fetch(`${API_BASE_URL}/curriculum/schemes/${encodeURIComponent(id)}/weekly/export?${new URLSearchParams({...context,format})}`,{headers:{Authorization:`Bearer ${getStoredAuthToken()}`}});
    if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(error.message||'Export access denied.');}
    const blob=await response.blob();const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`Schemes_of_Work.${format==='doc'?'docx':format}`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  },
  planning: async (path:string,options:RequestInit = {}):Promise<any> => apiFetch(`/curriculum/planning/${path}`,options),
  rescheduleLessonPlan: async (id:string,context?:{academicYearId:string;termId:string}):Promise<any> => apiFetch(`/curriculum/lesson-plans/${id}/reschedule${context?'?'+new URLSearchParams(context):''}`,{method:'POST',body:'{}'}),
  archiveSchemeEntry: async (id:string,entryId:string,context:{academicYearId:string;termId:string}):Promise<any> => apiFetch(`/curriculum/schemes/${id}/entries/${entryId}/archive?${new URLSearchParams(context)}`,{method:'POST',body:'{}'}),
  updateSchemeEntry: async (id:string,entryId:string,data:any,context?:{academicYearId:string;termId:string}):Promise<any> => apiFetch(`/curriculum/schemes/${id}/entries/${entryId}${context?'?'+new URLSearchParams(context):''}`,{method:'PUT',body:JSON.stringify(data)}),
  ...coreApiService,
  ...libraryApi,
  ...signatureApi,
  ...parentConsentApi,
};

// Named exports for static binding & resilient importing
export const getAnnouncements = libraryApi.getAnnouncements;
export const getAnnouncement = libraryApi.getAnnouncement;
export const createAnnouncement = libraryApi.createAnnouncement;
export const updateAnnouncement = libraryApi.updateAnnouncement;
export const deleteAnnouncement = libraryApi.deleteAnnouncement;
export const togglePinAnnouncement = libraryApi.togglePinAnnouncement;
export const acknowledgeAnnouncement = libraryApi.acknowledgeAnnouncement;

export const getPayrollStats = libraryApi.getPayrollStats;
export const getPayrolls = libraryApi.getPayrolls;
export const generateMonthlyPayroll = libraryApi.generateMonthlyPayroll;
export const createCustomPayroll = libraryApi.createCustomPayroll;
export const approvePayroll = libraryApi.approvePayroll;
export const markPayrollPaid = libraryApi.markPayrollPaid;
export const deletePayroll = libraryApi.deletePayroll;
export const getLeaves = libraryApi.getLeaves;
export const applyLeave = libraryApi.applyLeave;
export const reviewLeave = libraryApi.reviewLeave;

export const getClinicStats = libraryApi.getClinicStats;
export const getStudentMedicalProfile = libraryApi.getStudentMedicalProfile;
export const updateStudentMedicalProfile = libraryApi.updateStudentMedicalProfile;
export const getClinicVisits = libraryApi.getClinicVisits;
export const logClinicVisit = libraryApi.logClinicVisit;
export const updateClinicVisitStatus = libraryApi.updateClinicVisitStatus;

export const getInventoryStats = libraryApi.getInventoryStats;
export const getInventoryItems = libraryApi.getInventoryItems;
export const addInventoryItem = libraryApi.addInventoryItem;
export const updateInventoryItem = libraryApi.updateInventoryItem;
export const deleteInventoryItem = libraryApi.deleteInventoryItem;
export const getLowStockAlerts = libraryApi.getLowStockAlerts;
export const recordStockTransaction = libraryApi.recordStockTransaction;
export const getStockTransactions = libraryApi.getStockTransactions;
export const getFixedAssets = libraryApi.getFixedAssets;
export const addFixedAsset = libraryApi.addFixedAsset;
export const updateFixedAsset = libraryApi.updateFixedAsset;
export const deleteFixedAsset = libraryApi.deleteFixedAsset;

export const getDisciplineStats = libraryApi.getDisciplineStats;
export const getClubs = libraryApi.getClubs;
export const getClub = libraryApi.getClub;
export const createClub = libraryApi.createClub;
export const addClubMember = libraryApi.addClubMember;
export const removeClubMember = libraryApi.removeClubMember;
export const deleteClub = libraryApi.deleteClub;
export const getDisciplineIncidents = libraryApi.getDisciplineIncidents;
export const logDisciplineIncident = libraryApi.logDisciplineIncident;
export const getStudentDisciplineProfile = libraryApi.getStudentDisciplineProfile;

export const getStreamBroadsheet = libraryApi.getStreamBroadsheet;
export const getBroadsheetAnalytics = libraryApi.getBroadsheetAnalytics;

export const getOccurrences = libraryApi.getOccurrences;
export const getOccurrenceDailySummary = libraryApi.getOccurrenceDailySummary;
export const getOccurrence = libraryApi.getOccurrence;
export const createOccurrence = libraryApi.createOccurrence;
export const updateOccurrenceStatus = libraryApi.updateOccurrenceStatus;
export const updateOccurrence = libraryApi.updateOccurrence;
export const deleteOccurrence = libraryApi.deleteOccurrence;

// Curriculum Progress Tracker named exports
export const getCurriculumTrackers = libraryApi.getCurriculumTrackers;
export const getCurriculumTrackerById = libraryApi.getCurriculumTrackerById;
export const createCurriculumTracker = libraryApi.createCurriculumTracker;
export const updateTrackerWeekPlan = libraryApi.updateTrackerWeekPlan;
export const confirmTrackerWeekCovered = libraryApi.confirmTrackerWeekCovered;
export const submitTrackerWeek = libraryApi.submitTrackerWeek;
export const approveTrackerWeek = libraryApi.approveTrackerWeek;
export const returnTrackerWeek = libraryApi.returnTrackerWeek;
export const overrideTrackerWeek = libraryApi.overrideTrackerWeek;
export const updateTrackerWeekComment = libraryApi.updateTrackerWeekComment;
export const batchUpdateTrackerWeeks = libraryApi.batchUpdateTrackerWeeks;
export const getCurriculumSummary = libraryApi.getCurriculumSummary;
export const deleteCurriculumTracker = libraryApi.deleteCurriculumTracker;
export const addCurriculumDailyLog = libraryApi.addCurriculumDailyLog;
export const updateCurriculumDailyLog = libraryApi.updateCurriculumDailyLog;
export const endorseCurriculumDailyLog = libraryApi.endorseCurriculumDailyLog;
export const deleteCurriculumDailyLog = libraryApi.deleteCurriculumDailyLog;
export const getCurriculumDailyLogs = libraryApi.getCurriculumDailyLogs;

// Inventory Control & Audit named exports
export const getInventoryReports = libraryApi.getInventoryReports;
export const getPurchaseRequests = libraryApi.getPurchaseRequests;
export const createPurchaseRequest = libraryApi.createPurchaseRequest;
export const approvePurchaseRequest = libraryApi.approvePurchaseRequest;
export const rejectPurchaseRequest = libraryApi.rejectPurchaseRequest;
export const receiveGoods = libraryApi.receiveGoods;
export const getGoodsReceivedNotes = libraryApi.getGoodsReceivedNotes;
export const getSupplierInvoices = libraryApi.getSupplierInvoices;
export const recordSupplierInvoice = libraryApi.recordSupplierInvoice;
export const disburseSupplierPayment = libraryApi.disburseSupplierPayment;
export const reverseSupplierPayment = libraryApi.reverseSupplierPayment;
export const issueStock = libraryApi.issueStock;
export const adjustStock = libraryApi.adjustStock;
export const disposeStock = libraryApi.disposeStock;
export const getStockMovements = libraryApi.getStockMovements;

// Digital Signature Vault & OTP named exports
export const getMySignature = signatureApi.getMySignature;
export const saveMySignature = signatureApi.saveMySignature;
export const deactivateMySignature = signatureApi.deactivateMySignature;
export const initiateSigningChallenge = signatureApi.initiateSigningChallenge;
export const verifyAndSignDocument = signatureApi.verifyAndSignDocument;
export const getDocumentSignatures = signatureApi.getDocumentSignatures;
export const verifyDocumentIntegrity = signatureApi.verifyDocumentIntegrity;

// Parent Consent named exports
export const getMyConsents = parentConsentApi.getMyConsents;
export const submitConsent = parentConsentApi.submitConsent;
export const getAdminConsentRequests = parentConsentApi.getAdminRequests;
export const createConsentRequest = parentConsentApi.createConsentRequest;
export const updateConsentRequest = parentConsentApi.updateConsentRequest;
export const getConsentResponses = parentConsentApi.getConsentResponses;

export default apiService;




/** Academic reads must recheck current publication and learner restrictions. */
export function academicRequest<T=any>(endpoint:string,options:RequestInit={}):Promise<{success:boolean;data:T;message?:string}>{
 return apiFetch(`/academic-features${endpoint}`,{cache:'no-store',...options});
}
export async function downloadAcademicFile(id:string,name:string){
 const scope=captureApiRequestScope();
 const response=await fetch(`${API_BASE_URL}/academic-features/files/${encodeURIComponent(id)}`,{headers:getHeaders(),cache:'no-store'});
 if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.message||'This file is not available.');}
 const blob=await response.blob();if(!scope())throw new DOMException('Account or portal changed','AbortError');
 const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export async function downloadSchemeImportTemplate(format:string){
 const response=await fetch(`${API_BASE_URL}/academic-features/scheme-template/${encodeURIComponent(format)}`,{headers:getHeaders(),cache:'no-store'});
 if(!response.ok)throw new Error('The import template could not be downloaded.');
 const url=URL.createObjectURL(await response.blob());const link=document.createElement('a');link.href=url;link.download=`SmartShule-scheme-template.${format}`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
