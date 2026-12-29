import { createRequestGate } from '../../utils/pageData';
import { DataLoadNotice } from '../common/DataLoadNotice';
import { AssessmentRubricsCard } from '../common/AssessmentRubricsCard';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Student, Teacher, SystemActivity, DashboardSummary, SponsorshipStats } from '../../types';
import { apiService, captureApiRequestScope } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { FacultyAttendanceRosterCard } from './FacultyAttendanceRosterCard';
import { DailyAttendanceOverviewCard } from '../common/DailyAttendanceOverviewCard';

interface DashboardViewProps {
  students: Student[];
  teachers: Teacher[];
  activities: SystemActivity[];
  totalCollectedFee: number;
  onOpenMpesa: () => void;
  onOpenCBCModal: () => void;
  onOpenAdmitModal: () => void;
  onOpenSmsModal: (target?: 'absentee' | 'fee' | 'all') => void;
  onOpenKnecSync?: () => void;
  onOpenExportReport: () => void;
  onOpenUploadMarks?: () => void;
  onNavigateTab: (tabId: any) => void;
}

interface TermClassPerformanceSeries {
  termId: string;
  termName: string;
  color: string;
  byClassId: Record<string, { className: string; averagePercentage: number }>;
}

const ENROLLMENT_COLORS = [
  '#2b9ce3',
  '#8a1538',
  '#631026',
  '#efc120',
  '#99c52b',
  '#cf40a8',
  '#b83280',
  '#f59e0b',
  '#0d9488',
  '#6366f1',
];

const TERM_SERIES_COLORS = ['#7a1228', '#1d70b8', '#22a83a'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  students,
  teachers,
  activities,
  totalCollectedFee,
  onOpenMpesa,
  onOpenCBCModal,
  onOpenAdmitModal,
  onOpenSmsModal,
  onOpenKnecSync,
  onOpenExportReport,
  onOpenUploadMarks,
  onNavigateTab,
}) => {
  const { user } = useAuth();
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [summaryData, setSummaryData] = useState<DashboardSummary | null>(null);
  const [sponsorshipStats, setSponsorshipStats] = useState<SponsorshipStats | null>(null);
  const [classPerformanceSeries, setClassPerformanceSeries] = useState<TermClassPerformanceSeries[]>([]);
  const [availableClasses, setAvailableClasses] = useState<any[]>([]);
  const [selectedPerformanceClassId, setSelectedPerformanceClassId] = useState('');
  const [performanceViewMode, setPerformanceViewMode] = useState<'subject' | 'class'>('subject');
  const [selectedCollectionPeriod, setSelectedCollectionPeriod] = useState<'all' | 'daily' | 'weekly' | 'monthly' | 'termly'>('all');
  const [selectedCollectionClassId, setSelectedCollectionClassId] = useState('all');
  const [todayRegisterMap, setTodayRegisterMap] = useState<Record<string, 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' | 'SICK'>>({});
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [selectedTermId, setSelectedTermId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  const [attendanceError, setAttendanceError] = useState('');
  const [classesError, setClassesError] = useState('');
  const [availablePeriods, setAvailablePeriods] = useState<DashboardSummary['availablePeriods']>();
  const dashboardRequests = useRef(createRequestGate());
  const quickActionRef = useRef<HTMLDivElement>(null);

  const todayIso = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  const [selectedAttendanceDate, setSelectedAttendanceDate] = useState<string>(todayIso);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (quickActionRef.current && !quickActionRef.current.contains(event.target as Node)) {
        setQuickActionOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadDashboardStats = useCallback(async (yearId?: string, termId?: string, targetDate?: string) => {
    const effectiveDate = targetDate || selectedAttendanceDate || todayIso;
    const latest = dashboardRequests.current.begin();
    const currentScope = captureApiRequestScope();
    const current = () => latest() && currentScope();
    setIsLoading(true);
    setSummaryData(null);
    setSponsorshipStats(null);
    setClassPerformanceSeries([]);
    setTodayRegisterMap({});
    setAnalyticsError('');
    setAttendanceError('');
    setClassesError('');
    try {
      const [res, cRes, attRes, spRes] = await Promise.all([
        apiService.getDashboardAnalytics({ yearId, termId, date: effectiveDate }).catch(() => null),
        apiService.getClasses().catch(() => null),
        apiService.getAttendanceReport({ date: effectiveDate,type:'DAILY_MORNING' }).catch(() => null),
        apiService.getSponsorshipStats().catch(() => null),
      ]);

      if (!current()) return;
      setAttendanceError(attRes?.success && attRes.data ? '' : 'Daily attendance could not be loaded.');
      setClassesError(cRes?.success && Array.isArray(cRes.data) ? '' : 'The class list could not be loaded.');
      setAnalyticsError(res?.success && res.data ? '' : 'Could not load assessment results. Please retry.');
      if (spRes?.success && spRes.data) {
        setSponsorshipStats(spRes.data);
      }
      if (res?.success && res.data) {
        const mainSummary = res.data;
        setSummaryData(mainSummary);
        setAvailablePeriods(mainSummary.availablePeriods);
        const resolvedYearId = yearId || mainSummary.academicPeriod?.academicYearId || '';
        const resolvedTermId = termId || mainSummary.academicPeriod?.termId || '';
        if (mainSummary.academicPeriod?.academicYearId && !yearId) {
          setSelectedYearId(mainSummary.academicPeriod.academicYearId);
        }
        if (mainSummary.academicPeriod?.termId && !termId) {
          setSelectedTermId(mainSummary.academicPeriod.termId);
        }

        // Load real class performance for sibling terms of the selected academic year
        const yearTerms = (mainSummary.availablePeriods?.terms || [])
          .filter((t) => !resolvedYearId || t.academicYearId === resolvedYearId)
          .slice(0, 3);
        const buildClassMap = (items?: Array<{classRoomId: string; className: string; averagePercentage: number; scoredAssessments: number}>) => {
          return Object.fromEntries((items || [])
            .filter(item => item.scoredAssessments > 0 && Number.isFinite(item.averagePercentage))
            .map(item => [item.classRoomId, { className: item.className, averagePercentage: item.averagePercentage }]));
        };

        if (yearTerms.length > 0) {
          const siblingResults = await Promise.all(
            yearTerms.map(async (t) => {
              if (t.id === resolvedTermId) {
                return { term: t, summary: mainSummary };
              }
              const sibling = await apiService
                .getDashboardAnalytics({ yearId: resolvedYearId, termId: t.id, date: effectiveDate })
                .catch(() => null);
              return { term: t, summary: sibling?.success ? sibling.data : null };
            })
          );
          if (current()) {
            const loadedSeries: TermClassPerformanceSeries[] = siblingResults
              .map(({ term, summary }, idx) => ({
                termId: term.id,
                termName: term.name,
                color: TERM_SERIES_COLORS[idx % TERM_SERIES_COLORS.length],
                byClassId: buildClassMap(summary?.academicOverview?.classPerformance),
              }))
              .filter((series) => Object.keys(series.byClassId).length > 0);
            setClassPerformanceSeries(loadedSeries);
          }
        } else {
          const fallbackMap = buildClassMap(mainSummary.academicOverview?.classPerformance);
          if (Object.keys(fallbackMap).length > 0) {
            setClassPerformanceSeries([
              {
                termId: resolvedTermId || 'active',
                termName: mainSummary.academicPeriod?.term || 'Current Term',
                color: TERM_SERIES_COLORS[0],
                byClassId: fallbackMap,
              },
            ]);
          }
        }
      }
      if (cRes?.data && Array.isArray(cRes.data)) {
        setAvailableClasses(cRes.data);
      }

      const statusMap: Record<string, 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' | 'SICK'> = {};
      const rawRegisters = attRes?.data?.registers || (Array.isArray(attRes?.data) ? attRes.data : []);

      if (Array.isArray(rawRegisters)) {
        rawRegisters.forEach((reg: any) => {
          const rDate = typeof reg.date === 'string' ? reg.date.split('T')[0] : (reg.date instanceof Date ? reg.date.toISOString().split('T')[0] : '');
          if (rDate && rDate !== effectiveDate) return;
          if (reg.entries && Array.isArray(reg.entries)) {
            reg.entries.forEach((e: any) => {
              if (e.studentId) {
                statusMap[e.studentId] = e.status;
              }
            });
          }
        });
      }
      setTodayRegisterMap(statusMap);
    } catch {
      if (current()) setAnalyticsError('Dashboard records could not be loaded. Please retry.');
    } finally {
      if (current()) setIsLoading(false);
    }
  }, [selectedAttendanceDate, todayIso]);

  useEffect(() => {
    loadDashboardStats(selectedYearId, selectedTermId, selectedAttendanceDate);
    return () => dashboardRequests.current.invalidate();
  }, [loadDashboardStats, selectedYearId, selectedTermId, selectedAttendanceDate]);

  useEffect(() => {
    const handleAttendanceSync = (event?: any) => {
      if (event?.detail?.date && event.detail.date !== selectedAttendanceDate) return;
      loadDashboardStats(selectedYearId, selectedTermId, selectedAttendanceDate);
    };

    window.addEventListener('smartshule:attendance-updated', handleAttendanceSync);
    return () => {
      window.removeEventListener('smartshule:attendance-updated', handleAttendanceSync);
    };
  }, [loadDashboardStats, selectedYearId, selectedTermId, selectedAttendanceDate]);

  const handleYearChange = (yearId: string) => {
    setSelectedYearId(yearId);
    setSelectedTermId('');
  };

  const handleTermChange = (termId: string) => {
    setSelectedTermId(termId);
  };

  // Demographics & Counts
  const totalStudents = summaryData?.counts?.totalStudents ?? students.length;
  const activeStudents = summaryData?.counts?.activeStudents ?? students.filter(s => s.status === 'ACTIVE').length;
  const inactiveStudents = summaryData?.counts?.inactiveStudents ?? Math.max(0, totalStudents - activeStudents);
  const boysCount = summaryData?.counts?.boysCount ?? students.filter((s) => ['Boy', 'Male', 'MALE'].includes(s.gender)).length;
  const girlsCount = summaryData?.counts?.girlsCount ?? students.filter((s) => ['Girl', 'Female', 'FEMALE'].includes(s.gender)).length;

  const totalTeachersCount = summaryData?.counts?.totalTeachers ?? teachers.length;
  const totalNonTeachingStaffCount = summaryData?.counts?.totalNonTeachingStaff ?? 5;

  // Finance
  const currentTotalFee = summaryData?.finance?.totalCollected !== undefined
    ? summaryData.finance.totalCollected
    : totalCollectedFee;
  const feeArrears = summaryData?.finance?.totalArrears !== undefined
    ? summaryData.finance.totalArrears
    : students.reduce((acc, s) => acc + (s.feeBalance || 0), 0);
  const targetFee = summaryData?.finance?.totalInvoiced !== undefined
    ? summaryData.finance.totalInvoiced
    : (currentTotalFee + feeArrears > 0 ? currentTotalFee + feeArrears : students.reduce((acc, s) => acc + (s.totalFee || 0), 0));
  const feePct = summaryData?.finance?.collectionRatePercentage !== undefined
    ? summaryData.finance.collectionRatePercentage
    : (targetFee > 0 ? Math.min(100, Math.round((currentTotalFee / targetFee) * 100)) : 0);

  const totalExpenses = summaryData?.finance?.totalExpenses || 0;
  const netOperatingCash = summaryData?.finance?.netOperatingCash !== undefined
    ? summaryData.finance.netOperatingCash
    : (currentTotalFee - totalExpenses);
  const defaultersCount = summaryData?.finance?.defaultersCount ?? students.filter(s => (s.feeBalance || 0) > 0).length;

  const paymentMethods = summaryData?.finance?.paymentMethods || {
    mpesa: currentTotalFee > 0 ? Math.round(currentTotalFee * 0.7) : 0,
    bank: currentTotalFee > 0 ? Math.round(currentTotalFee * 0.25) : 0,
    cash: currentTotalFee > 0 ? Math.round(currentTotalFee * 0.05) : 0,
    other: 0,
  };
  const unverifiedPaymentsCount = summaryData?.finance?.unverifiedPaymentsCount || 0;
  const unverifiedPaymentsAmount = summaryData?.finance?.unverifiedPaymentsAmount || 0;
  const collectionSummary = summaryData?.finance?.collectionSummary;
  const classCollections = collectionSummary?.byClass || [];
  const selectedClassCollections = selectedCollectionClassId === 'all'
    ? classCollections
    : classCollections.filter((row) => row.classRoomId === selectedCollectionClassId);
  const periodLabels: Record<typeof selectedCollectionPeriod, string> = {
    all: 'All Periods',
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
    termly: 'Termly'
  };

  // Attendance
  const hasRegisterDataToday = useMemo(() => {
    return Object.keys(todayRegisterMap).length > 0 || Boolean(summaryData?.attendanceSummary?.hasData);
  }, [todayRegisterMap, summaryData]);

  const totalPresentToday = useMemo(() => {
    if (Object.keys(todayRegisterMap).length > 0) {
      return Object.values(todayRegisterMap).filter((st) => st === 'PRESENT').length;
    }
    return summaryData?.attendanceSummary?.present ?? 0;
  }, [todayRegisterMap, summaryData]);

  const absentStudentsCount = useMemo(() => {
    if (Object.keys(todayRegisterMap).length > 0) {
      return Object.values(todayRegisterMap).filter((st) => st === 'ABSENT').length;
    }
    return summaryData?.attendanceSummary?.absent ?? 0;
  }, [todayRegisterMap, summaryData]);

  const lateStudentsCount = useMemo(() => {
    if (Object.keys(todayRegisterMap).length > 0) {
      return Object.values(todayRegisterMap).filter((st) => st === 'LATE').length;
    }
    return summaryData?.attendanceSummary?.late ?? 0;
  }, [todayRegisterMap, summaryData]);

  const excusedStudentsCount = useMemo(() => {
    if (Object.keys(todayRegisterMap).length > 0) {
      return Object.values(todayRegisterMap).filter((st) => st === 'EXCUSED').length;
    }
    return summaryData?.attendanceSummary?.excused ?? 0;
  }, [todayRegisterMap, summaryData]);

  const sickStudentsCount=useMemo(()=>Object.keys(todayRegisterMap).length?Object.values(todayRegisterMap).filter(st=>(st as string)==='SICK').length:summaryData?.attendanceSummary?.sick??0,[todayRegisterMap,summaryData]);
  const avgAttendancePct = useMemo(() => {
    if (!hasRegisterDataToday) return 0;
    const totalMarked = Object.keys(todayRegisterMap).length;
    if (totalMarked > 0) {
      return Math.round(((totalPresentToday + lateStudentsCount) / totalMarked) * 100);
    }
    if (summaryData?.attendanceSummary?.presentPercentage !== null && summaryData?.attendanceSummary?.presentPercentage !== undefined) {
      return summaryData.attendanceSummary.presentPercentage;
    }
    return 0;
  }, [hasRegisterDataToday, todayRegisterMap, totalPresentToday, lateStudentsCount, summaryData]);

  // CBC Assessments
  const CBCProf = summaryData?.CBCProficiency;
  const totalAssessments = CBCProf?.totalAssessments || 0;
  const eeAssessments = CBCProf?.exceeding || 0;
  const meAssessments = CBCProf?.meeting || 0;

  const eePct = totalAssessments > 0 ? ((eeAssessments / totalAssessments) * 100).toFixed(1) : '0.0';
  const mePct = totalAssessments > 0 ? ((meAssessments / totalAssessments) * 100).toFixed(1) : '0.0';
  const proficientPct = totalAssessments > 0 ? (Number(eePct) + Number(mePct)).toFixed(0) : '0';

  const academicPeriodLabel = summaryData?.academicPeriod?.term && summaryData?.academicPeriod?.year && summaryData.academicPeriod.term !== 'N/A'
    ? `${summaryData.academicPeriod.term}, ${summaryData.academicPeriod.year}`
    : 'Active Academic Session';

  // Pending Actions
  const pendingApprovals = summaryData?.pendingApprovals || {
    totalActionable: unverifiedPaymentsCount,
    pendingSignaturesCount: 0,
    pendingCorrectionRequestsCount: 0,
    unverifiedPaymentsCount,
    correctionRequests: [],
    unverifiedPayments: [],
  };

  // Grade & Class Cohort Enrolment
  const gradeEnrollmentBreakdown = useMemo(() => {
    if (summaryData?.enrolmentOverview?.classes && summaryData.enrolmentOverview.classes.length > 0) {
      return summaryData.enrolmentOverview.classes;
    }

    const classDataMap = new Map<string, { id: string; name: string; boys: number; girls: number; total: number }>();

    availableClasses.forEach((cls) => {
      classDataMap.set(cls.id, {
        id: cls.id,
        name: cls.name || cls.gradeLevel?.replace(/_/g, ' ') || 'Class',
        boys: 0,
        girls: 0,
        total: 0,
      });
    });

    students.forEach((s) => {
      let key = s.classroomId;
      if (!key || !classDataMap.has(key)) {
        const match = availableClasses.find(
          (c) => c.name?.toLowerCase() === (s.grade || '').toLowerCase()
        );
        key = match ? match.id : (s.grade || 'Unassigned');
      }

      if (!classDataMap.has(key)) {
        classDataMap.set(key, {
          id: key,
          name: s.grade || 'Unassigned',
          boys: 0,
          girls: 0,
          total: 0,
        });
      }

      const entry = classDataMap.get(key)!;
      entry.total += 1;
      if (['Boy', 'Male', 'MALE'].includes(s.gender)) entry.boys += 1;
      else if (['Girl', 'Female', 'FEMALE'].includes(s.gender)) entry.girls += 1;
    });

    return Array.from(classDataMap.values()).filter((c) => c.total > 0 || availableClasses.some((ac) => ac.id === c.id));
  }, [summaryData, students, availableClasses]);

  // Attendance by Grade Level
  const dynamicAttendanceGradeData = useMemo(() => {
    if (!students || students.length === 0) return [];
    const map: Record<string, { present: number; total: number; marked: number; late: number; absent: number; excused: number; sick:number }> = {};

    students.forEach((s) => {
      const g = s.grade || 'Grade 7';
      if (!map[g]) map[g] = { present: 0, total: 0, marked: 0, late: 0, absent: 0, excused: 0, sick:0 };
      map[g].total += 1;

      const statusToday = todayRegisterMap[s.id];
      if (statusToday) {
        map[g].marked += 1;
        if (statusToday === 'PRESENT') {
          map[g].present += 1;
        } else if (statusToday === 'LATE') {
          map[g].late += 1;
        } else if (statusToday === 'ABSENT') {
          map[g].absent += 1;
        } else if (statusToday === 'EXCUSED') {
          map[g].excused += 1;
        } else if((statusToday as string)==='SICK'){map[g].sick+=1;}
      }
    });

    return Object.entries(map).map(([grade, d]) => {
      const isMarked = d.marked > 0;
      const pct = isMarked ? Math.round(((d.present+d.late) / d.marked) * 100) : 0;
      return {
        grade,
        present: d.present,
        attending:d.present+d.late,
        unmarked:Math.max(0,d.total-d.marked),
        total: d.total,
        marked: d.marked,
        isMarked,
        pct,
        late: d.late,
        absent: d.absent,
        excused: d.excused,
        sick:d.sick,
      };
    });
  }, [students, todayRegisterMap]);

  const hasAnyGradeAttendanceLoggedToday = useMemo(() => {
    return dynamicAttendanceGradeData.some(d => d.isMarked);
  }, [dynamicAttendanceGradeData]);

  // Fee Defaulters by Grade
  const dynamicFeeDefaultersByGrade = useMemo(() => {
    if (!students || students.length === 0) return [];
    const map: Record<string, { count: number; totalBalance: number }> = {};
    students.forEach((s) => {
      if ((s.feeBalance || 0) > 0) {
        const g = s.grade || 'Grade 7';
        if (!map[g]) map[g] = { count: 0, totalBalance: 0 };
        map[g].count += 1;
        map[g].totalBalance += s.feeBalance;
      }
    });
    return Object.entries(map).map(([grade, d]) => ({
      grade,
      defaultersCount: d.count,
      totalBalance: d.totalBalance,
      barPct: Math.min(100, Math.round((d.totalBalance / 100000) * 100)),
    }));
  }, [students]);

  // Real System Activities (From SystemLog or Props)
  const systemActivities = useMemo(() => {
    if (summaryData?.recentActivities && summaryData.recentActivities.length > 0) {
      return summaryData.recentActivities.map(l => ({
        id: l.id,
        title: l.action || 'System Event',
        description: l.details,
        timestamp: new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        category: l.category,
        ref: l.actorEmail ? `${l.actorEmail} (${l.actorRole || 'Staff'})` : undefined,
        level: l.level,
        status: l.status,
        icon: l.category === 'FINANCE' ? 'payments' : l.category === 'AUTH' ? 'lock' : l.category === 'ACADEMICS' ? 'menu_book' : 'info',
        badgeColor: l.status === 'FAILED' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
      }));
    }
    return activities.map(a => ({
      ...a,
      category: 'SYSTEM',
      level: 'INFO',
      status: 'SUCCESS'
    }));
  }, [summaryData, activities]);

  // Real Sponsorship Count & Share
  const sponsoredLearnersCount = useMemo(() => {
    if (sponsorshipStats) {
      return sponsorshipStats.activeCount ?? sponsorshipStats.totalSponsoredStudents ?? 0;
    }
    return students.filter((s) => s.sponsorship?.sponsorshipStatus === 'ACTIVE').length;
  }, [sponsorshipStats, students]);

  const sponsoredSharePct = useMemo(() => {
    if (totalStudents <= 0) return '0.0';
    return ((sponsoredLearnersCount / totalStudents) * 100).toFixed(1);
  }, [sponsoredLearnersCount, totalStudents]);

  // Show only classes with numeric assessment results in at least one loaded term.
  const academicChartClasses = useMemo(() => {
    const classesById = new Map<string, string>();
    classPerformanceSeries.forEach(series => {
      Object.entries(series.byClassId).forEach(([classRoomId, result]) => classesById.set(classRoomId, (result as { className: string }).className));
    });
    const ordered = availableClasses
      .filter(classroom => classesById.has(classroom.id))
      .map(classroom => ({ id: classroom.id, name: classroom.name }));
    const includedIds = new Set(ordered.map(classroom => classroom.id));
    const remaining = Array.from(classesById.entries())
      .filter(([id]) => !includedIds.has(id))
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return [...ordered, ...remaining];
  }, [classPerformanceSeries, availableClasses]);

  const classSubjectPerformance = useMemo(() => {
    const rows = summaryData?.academicOverview?.classSubjectPerformance || [];
    const classIds = Array.from(new Set(rows.map(row => row.classRoomId)));
    const selected = selectedPerformanceClassId || classIds[0] || '';
    return rows.filter(row => row.classRoomId === selected).sort((a, b) => a.learningAreaName.localeCompare(b.learningAreaName));
  }, [summaryData, selectedPerformanceClassId]);

  const performanceClasses = useMemo(() => {
    const classes = new Map<string, string>();
    (summaryData?.academicOverview?.classSubjectPerformance || []).forEach((row) => {
      classes.set(row.classRoomId, row.className);
    });
    return Array.from(classes.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [summaryData]);

  useEffect(() => {
    const firstClassId = performanceClasses[0]?.id;
    if (firstClassId && !performanceClasses.some((classroom) => classroom.id === selectedPerformanceClassId)) {
      setSelectedPerformanceClassId(firstClassId);
    }
  }, [performanceClasses, selectedPerformanceClassId]);

  // SVG Donut Data for Learner Enrollment by Class
  const enrollmentDonutData = useMemo(() => {
    const classes = gradeEnrollmentBreakdown.map((cohort, idx) => ({
      ...cohort,
      color: ENROLLMENT_COLORS[idx % ENROLLMENT_COLORS.length],
    }));
    const cohorts = classes.filter((c) => c.total > 0);
    const totalInDonut = cohorts.reduce((acc, c) => acc + c.total, 0);
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let cumulative = 0;

    const slices = cohorts.map((cohort) => {
      const fraction = totalInDonut > 0 ? cohort.total / totalInDonut : 0;
      const strokeLength = fraction * circumference;
      const dashOffset = -cumulative * circumference;
      cumulative += fraction;
      return {
        ...cohort,
        color: cohort.color,
        strokeLength,
        dashOffset,
      };
    });

    return {
      slices,
      classes,
      classCount: classes.length,
      totalInDonut,
      radius,
      circumference,
    };
  }, [gradeEnrollmentBreakdown]);

  // SVG Ring Math for Fee Collection Summary
  const feeRingMath = useMemo(() => {
    const clampedPct = Math.max(0, Math.min(100, Number(feePct) || 0));
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - clampedPct / 100);
    return { clampedPct, radius, circumference, dashOffset };
  }, [feePct]);

  // Live System Notifications (Strictly Derived from Real Database Metrics)
  const systemNotifications = useMemo(() => {
    const items: Array<{
      id: string;
      icon: string;
      iconBg: string;
      title: string;
      subtitle: string;
      actionLabel?: string;
      tab?: string;
      meta: string;
    }> = [];

    if (feeArrears > 0 || defaultersCount > 0) {
      items.push({
        id: 'notif-arrears',
        icon: 'priority_high',
        iconBg: 'bg-rose-600 text-white',
        title: `Outstanding fees for ${defaultersCount} learner${defaultersCount === 1 ? '' : 's'}`,
        subtitle: `Balance: KES ${feeArrears.toLocaleString()}`,
        actionLabel: 'Review',
        tab: 'arrears',
        meta: academicPeriodLabel,
      });
    }

    if (unverifiedPaymentsCount > 0) {
      items.push({
        id: 'notif-unverified',
        icon: 'receipt_long',
        iconBg: 'bg-amber-600 text-white',
        title: `${unverifiedPaymentsCount} forwarded fee receipt${unverifiedPaymentsCount === 1 ? '' : 's'} pending review`,
        subtitle: `KES ${unverifiedPaymentsAmount.toLocaleString()} awaiting verification`,
        actionLabel: 'Verify now',
        tab: 'forwarded-payments',
        meta: 'Action required',
      });
    }

    if (pendingApprovals.pendingSignaturesCount > 0 || pendingApprovals.pendingCorrectionRequestsCount > 0) {
      items.push({
        id: 'notif-approvals',
        icon: 'fact_check',
        iconBg: 'bg-[#7a1228] text-white',
        title: `${pendingApprovals.pendingSignaturesCount + pendingApprovals.pendingCorrectionRequestsCount} director approval item(s) waiting`,
        subtitle: `${pendingApprovals.pendingSignaturesCount} signature(s), ${pendingApprovals.pendingCorrectionRequestsCount} profile correction(s)`,
        actionLabel: 'Inspect',
        tab: pendingApprovals.pendingSignaturesCount > 0 ? 'digital-signature' : 'students-guardians',
        meta: 'Pending',
      });
    }

    if ((summaryData?.academicOverview?.reportCardsCount ?? 0) > 0) {
      items.push({
        id: 'notif-reports',
        icon: 'info',
        iconBg: 'bg-sky-600 text-white',
        title: `${academicPeriodLabel} assessment reports ready (${summaryData?.academicOverview?.reportCardsCount})`,
        subtitle: 'Learner progress reports compiled',
        actionLabel: 'Open reports',
        tab: 'report-cards',
        meta: 'Available',
      });
    }

    if (!hasRegisterDataToday) {
      items.push({
        id: 'notif-attendance',
        icon: 'how_to_reg',
        iconBg: 'bg-indigo-600 text-white',
        title: `Roll call not recorded for ${selectedAttendanceDate}`,
        subtitle: 'Class teachers have not submitted daily morning registers yet',
        actionLabel: 'Open register',
        tab: 'attendance-register',
        meta: 'Today',
      });
    }

    return items;
  }, [
    feeArrears,
    defaultersCount,
    academicPeriodLabel,
    unverifiedPaymentsCount,
    unverifiedPaymentsAmount,
    pendingApprovals,
    summaryData,
    hasRegisterDataToday,
    selectedAttendanceDate,
  ]);

  return (
    <div className="reference-dashboard reference-admin flex flex-col w-full pb-xl space-y-4">
      <DataLoadNotice label="Dashboard" loading={isLoading} error={analyticsError || attendanceError || classesError} onRetry={() => void loadDashboardStats(selectedYearId, selectedTermId, selectedAttendanceDate)} />
      {/* 1. Page Header & Reporting Period Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md py-md bg-surface-container-lowest p-md rounded-2xl shadow-xs border border-outline-variant/30">
        <div className="flex flex-col gap-xs">
          <div className="flex items-center gap-xs font-label-md text-label-md text-on-surface-variant">
            <span
              onClick={() => onNavigateTab('dashboard')}
              className="hover:text-primary cursor-pointer transition-colors"
            >
              Grace Seeds Portal
            </span>
            <span>/</span>
            <span className="text-primary font-semibold">Director Executive Dashboard</span>
          </div>

          <div className="flex items-center gap-sm flex-wrap">
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight font-black">
              {user?.schoolName || 'Grace Seeds School'}
            </h1>
            <div className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
              <span className="font-label-md text-label-md font-bold tracking-wider">
                {academicPeriodLabel}
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold italic">
              <span className="material-symbols-outlined text-[14px]">school</span>
              <span>&quot;The Future Begins Here&quot;</span>
            </div>
          </div>
        </div>

        {/* Header Reporting Period Filter Bar */}
        <div className="flex items-center gap-xs flex-wrap">
          {/* Academic Year Filter */}
          {availablePeriods?.years && availablePeriods.years.length > 0 && (
            <div className="flex items-center gap-1 bg-surface-container-low px-2 py-1 rounded-lg border border-outline-variant/40">
              <span className="material-symbols-outlined text-slate-500 text-[18px]">calendar_today</span>
              <select
                aria-label="Filter by Academic Year"
                value={selectedYearId}
                onChange={(e) => handleYearChange(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                {availablePeriods.years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name} {y.isCurrent ? '(Active Year)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Academic Term Filter */}
          {availablePeriods?.terms && availablePeriods.terms.length > 0 && (
            <div className="flex items-center gap-1 bg-surface-container-low px-2 py-1 rounded-lg border border-outline-variant/40">
              <span className="material-symbols-outlined text-slate-500 text-[18px]">timelapse</span>
              <select
                aria-label="Filter by Academic Term"
                value={selectedTermId}
                onChange={(e) => handleTermChange(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                {availablePeriods.terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.isCurrent ? '(Current Term)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Refresh Button */}
          <button
            onClick={() => loadDashboardStats(selectedYearId, selectedTermId)}
            disabled={isLoading}
            className="p-1.5 rounded-lg bg-surface-container-low text-slate-700 hover:bg-surface-container transition-colors cursor-pointer border border-outline-variant/40"
            title="Refresh Data"
            type="button"
          >
            <span className={`material-symbols-outlined text-[18px] ${isLoading ? 'animate-spin' : ''}`}>
              refresh
            </span>
          </button>

          {/* Export Report */}
          <button
            onClick={onOpenExportReport}
            className="inline-flex items-center gap-xs px-md py-sm rounded-lg bg-surface-container-highest text-on-surface font-label-md text-label-md hover:bg-surface-container transition-all shadow-xs cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span className="hidden sm:inline">Export Report</span>
          </button>

          {/* Upload Assessment Marks */}
          {onOpenUploadMarks && (
            <button
              onClick={onOpenUploadMarks}
              className="inline-flex items-center gap-xs px-md py-sm rounded-lg bg-primary hover:bg-primary-container text-white font-label-md text-label-md font-bold transition-all shadow-xs cursor-pointer"
              type="button"
              title="Upload and record learner assessment marks"
            >
              <span className="material-symbols-outlined text-[18px]">upload_file</span>
              <span className="hidden sm:inline">Upload Marks</span>
            </button>
          )}

          {/* Quick Action Dropdown */}
          <div className="relative" ref={quickActionRef}>
            <button
              onClick={() => setQuickActionOpen((prev) => !prev)}
              className="inline-flex items-center gap-xs px-md py-sm rounded-lg bg-primary text-white font-label-md text-label-md hover:bg-primary-container transition-all shadow-xs cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">bolt</span>
              <span>Quick Actions</span>
              <span className="material-symbols-outlined text-[16px]">expand_more</span>
            </button>

            {quickActionOpen && (
              <div className="absolute right-0 top-full mt-xs w-64 rounded-xl bg-white shadow-lg border border-outline-variant/30 py-xs z-50 animate-in fade-in zoom-in-95 duration-100">
                {onOpenUploadMarks && (
                  <button
                    onClick={() => {
                      setQuickActionOpen(false);
                      onOpenUploadMarks();
                    }}
                    type="button"
                    className="w-full flex items-center gap-sm px-md py-sm text-left bg-white hover:bg-rose-50 transition-colors text-slate-900 font-body-md text-body-md font-semibold cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-primary text-[20px]">upload_file</span>
                    <span>Upload Assessment Marks</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setQuickActionOpen(false);
                    onOpenAdmitModal();
                  }}
                  type="button"
                  className="w-full flex items-center gap-sm px-md py-sm text-left bg-white hover:bg-rose-50 transition-colors text-slate-900 font-body-md text-body-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-primary text-[20px]">person_add</span>
                  <span>Admit New Pupil</span>
                </button>
                <button
                  onClick={() => {
                    setQuickActionOpen(false);
                    onOpenMpesa();
                  }}
                  type="button"
                  className="w-full flex items-center gap-sm px-md py-sm text-left bg-white hover:bg-rose-50 transition-colors text-slate-900 font-body-md text-body-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-primary text-[20px]">payments</span>
                  <span>Record Fee Payment</span>
                </button>
                <button
                  onClick={() => {
                    setQuickActionOpen(false);
                    onNavigateTab('attendance-register');
                  }}
                  type="button"
                  className="w-full flex items-center gap-sm px-md py-sm text-left bg-white hover:bg-rose-50 transition-colors text-slate-900 font-body-md text-body-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-primary text-[20px]">how_to_reg</span>
                  <span>Daily Roll Call Register</span>
                </button>
                <button
                  onClick={() => {
                    setQuickActionOpen(false);
                    onNavigateTab('digital-signature');
                  }}
                  type="button"
                  className="w-full flex items-center gap-sm px-md py-sm text-left bg-white hover:bg-rose-50 transition-colors text-slate-900 font-body-md text-body-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-primary text-[20px]">draw</span>
                  <span>Digital Signature Vault</span>
                </button>
                <button
                  onClick={() => {
                    setQuickActionOpen(false);
                    onOpenSmsModal('fee');
                  }}
                  type="button"
                  className="w-full flex items-center gap-sm px-md py-sm text-left bg-white hover:bg-rose-50 transition-colors text-slate-900 font-body-md text-body-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-rose-700 text-[20px]">sms</span>
                  <span>Send Fee Defaulters SMS</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Director Pending Approvals & Operational Action Hub */}
      {pendingApprovals.totalActionable > 0 && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-primary-fixed via-rose-50/40 to-rose-100/30 border border-primary/80 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-amber-200/60">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold">
                <span className="material-symbols-outlined text-[20px]">priority_high</span>
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                  Executive Action Hub · {pendingApprovals.totalActionable} Items Requiring Director Attention
                </h2>
                <p className="text-xs text-slate-600">
                  Authorizations, profile corrections, and forwarded payment receipts pending review
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 font-black text-xs">
              ACTION REQUIRED
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3">
            {/* Signature Queue */}
            <div
              onClick={() => onNavigateTab('digital-signature')}
              className="p-3 rounded-xl bg-surface-container-lowest border border-amber-200 hover:border-primary/50 hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                  <span className="material-symbols-outlined text-primary text-base">draw</span>
                  Document Signing
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${pendingApprovals.pendingSignaturesCount > 0 ? 'bg-rose-50 text-primary' : 'bg-surface-container-low text-slate-600'}`}>
                  {pendingApprovals.pendingSignaturesCount} Batches
                </span>
              </div>
              <p className="text-xs text-slate-600 my-1.5">
                {pendingApprovals.pendingSignaturesCount > 0
                  ? `${pendingApprovals.pendingSignaturesCount} document signing batch(es) awaiting Director OTP verification`
                  : 'All document batches verified & up to date'}
              </p>
              <div className="flex items-center justify-between text-xs font-bold text-primary pt-1 border-t border-slate-100">
                <span>Open Signing Centre</span>
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </div>
            </div>

            {/* Teacher Correction Requests */}
            <div
              onClick={() => onNavigateTab('teachers-staff')}
              className="p-3 rounded-xl bg-surface-container-lowest border border-amber-200 hover:border-primary hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                  <span className="material-symbols-outlined text-primary text-base">badge</span>
                  Teacher Corrections
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${pendingApprovals.pendingCorrectionRequestsCount > 0 ? 'bg-purple-100 text-purple-800' : 'bg-surface-container-low text-slate-600'}`}>
                  {pendingApprovals.pendingCorrectionRequestsCount} Pending
                </span>
              </div>
              <p className="text-xs text-slate-600 my-1.5">
                {pendingApprovals.pendingCorrectionRequestsCount > 0
                  ? `${pendingApprovals.pendingCorrectionRequestsCount} faculty member(s) submitted profile corrections for approval`
                  : 'No pending faculty profile corrections'}
              </p>
              <div className="flex items-center justify-between text-xs font-bold text-primary pt-1 border-t border-slate-100">
                <span>Review Requests</span>
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </div>
            </div>

            {/* Unverified Forwarded Payments */}
            <div
              onClick={() => onNavigateTab('forwarded-payments')}
              className="p-3 rounded-xl bg-surface-container-lowest border border-amber-200 hover:border-emerald-400 hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                  <span className="material-symbols-outlined text-primary text-base">receipt_long</span>
                  Forwarded Payments
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${unverifiedPaymentsCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-surface-container-low text-slate-600'}`}>
                  {unverifiedPaymentsCount} Notices
                </span>
              </div>
              <p className="text-xs text-slate-600 my-1.5">
                {unverifiedPaymentsCount > 0
                  ? `KES ${unverifiedPaymentsAmount.toLocaleString()} in parent payment notices awaiting accounts verification`
                  : 'All forwarded transactions verified'}
              </p>
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700 pt-1 border-t border-slate-100">
                <span>Open Verification Queue</span>
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Executive Summary KPI Metric Cards (5 Pastel Indicators) */}
      <div className="admin-summary grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        {/* 1. Total Learners */}
        <button
          type="button"
          onClick={() => onNavigateTab('students-guardians')}
          className="rounded-xl bg-white text-slate-900 border border-outline-variant/40 hover:border-[#7a1228]/50 hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between text-left p-0"
        >
          <div className="p-3.5 flex items-center gap-3 w-full">
            <div className="w-12 h-12 rounded-full bg-[#7a1228] text-white flex items-center justify-center shrink-0 shadow-xs">
              <span className="material-symbols-outlined text-[24px]">group</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-black text-2xl text-slate-900 font-data-mono leading-tight">
                {totalStudents}
              </div>
              <div className="text-xs font-semibold text-slate-700 truncate">Total Learners</div>
            </div>
          </div>
          <div className="w-full px-3.5 py-2 bg-[#fdf2f4] border-t border-rose-100 flex items-center justify-between text-xs font-semibold text-emerald-800">
            <span className="truncate">{activeStudents} active</span>
            <span className="font-data-mono text-slate-700 shrink-0">{boysCount}B · {girlsCount}G</span>
          </div>
        </button>

        {/* 2. Teachers */}
        <button
          type="button"
          onClick={() => onNavigateTab('teachers-staff')}
          className="rounded-xl bg-white text-slate-900 border border-outline-variant/40 hover:border-[#1f4478]/50 hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between text-left p-0"
        >
          <div className="p-3.5 flex items-center gap-3 w-full">
            <div className="w-12 h-12 rounded-full bg-[#1f4478] text-white flex items-center justify-center shrink-0 shadow-xs">
              <span className="material-symbols-outlined text-[24px]">co_present</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-black text-2xl text-slate-900 font-data-mono leading-tight">
                {totalTeachersCount}
              </div>
              <div className="text-xs font-semibold text-slate-700 truncate">Teachers</div>
            </div>
          </div>
          <div className="w-full px-3.5 py-2 bg-[#eef2ff] border-t border-indigo-100 flex items-center justify-between text-xs font-semibold text-slate-800">
            <span className="truncate">{totalNonTeachingStaffCount} Support Staff</span>
            <span className="text-[#1f4478] shrink-0">Roster →</span>
          </div>
        </button>

        {/* 3. Sponsored Learners */}
        <button
          type="button"
          onClick={() => onNavigateTab('sponsored-students')}
          className="rounded-xl bg-white text-slate-900 border border-outline-variant/40 hover:border-emerald-600/50 hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between text-left p-0"
        >
          <div className="p-3.5 flex items-center gap-3 w-full">
            <div className="w-12 h-12 rounded-full bg-[#1ea83a] text-white flex items-center justify-center shrink-0 shadow-xs">
              <span className="material-symbols-outlined text-[24px]">volunteer_activism</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-black text-2xl text-slate-900 font-data-mono leading-tight">
                {sponsoredLearnersCount}
              </div>
              <div className="text-xs font-semibold text-slate-700 truncate">Sponsored Learners</div>
            </div>
          </div>
          <div className="w-full px-3.5 py-2 bg-[#e8f8ed] border-t border-emerald-100 flex items-center justify-between text-xs font-semibold text-emerald-900">
            <span className="truncate">≈ {sponsoredSharePct}% of total</span>
            <span className="text-emerald-800 shrink-0">Scholarships →</span>
          </div>
        </button>

        {/* 4. Fees Paid */}
        <button
          type="button"
          onClick={() => onNavigateTab('invoices-mpesa')}
          className="rounded-xl bg-white text-slate-900 border border-outline-variant/40 hover:border-violet-600/50 hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between text-left p-0"
        >
          <div className="p-3.5 flex items-center gap-3 w-full">
            <div className="w-12 h-12 rounded-full bg-[#6d28d9] text-white flex items-center justify-center shrink-0 shadow-xs">
              <span className="material-symbols-outlined text-[24px]">account_balance_wallet</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-black text-lg xl:text-xl text-slate-900 font-data-mono leading-tight truncate">
                KSh {currentTotalFee.toLocaleString()}
              </div>
              <div className="text-xs font-semibold text-slate-700 truncate">Fees Paid</div>
            </div>
          </div>
          <div className="w-full px-3.5 py-2 bg-[#f3e8ff] border-t border-purple-100 flex items-center justify-between text-xs font-semibold text-purple-950">
            <span className="truncate">{feePct}% collected</span>
            <span className="text-purple-900 shrink-0">Ledger →</span>
          </div>
        </button>

        {/* 5. Outstanding Fees */}
        <button
          type="button"
          onClick={() => onNavigateTab('arrears')}
          className="rounded-xl bg-white text-slate-900 border border-outline-variant/40 hover:border-orange-500/50 hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between text-left p-0"
        >
          <div className="p-3.5 flex items-center gap-3 w-full">
            <div className="w-12 h-12 rounded-full bg-[#f97316] text-white flex items-center justify-center shrink-0 shadow-xs">
              <span className="material-symbols-outlined text-[24px]">warning</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-black text-lg xl:text-xl text-slate-900 font-data-mono leading-tight truncate">
                KSh {feeArrears.toLocaleString()}
              </div>
              <div className="text-xs font-semibold text-slate-700 truncate">Outstanding Fees</div>
            </div>
          </div>
          <div className="w-full px-3.5 py-2 bg-[#ffedd5] border-t border-orange-200/70 flex items-center justify-between text-xs font-bold text-[#7a1228]">
            <span>{defaultersCount} Defaulters</span>
            <span className="shrink-0">Take Action →</span>
          </div>
        </button>
      </div>

      {/* 4. Proposed Admin Dashboard Middle Row: Academic Performance, Class Enrollment & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 4a. Academic Performance Overview (5 cols) */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-outline-variant/40 shadow-xs overflow-hidden flex flex-col">
          <div className="bg-[#7a1228] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[20px]">bar_chart</span>
              <h2 className="font-bold text-sm tracking-tight truncate">
                Class Subject Performance
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-md bg-white/15 p-0.5" role="group" aria-label="Performance view">
                <button
                  type="button"
                  onClick={() => setPerformanceViewMode('subject')}
                  className={`px-2 py-1 rounded text-[10px] font-bold ${performanceViewMode === 'subject' ? 'bg-white text-[#7a1228]' : 'text-white hover:bg-white/10'}`}
                >
                  By Subject
                </button>
                <button
                  type="button"
                  onClick={() => setPerformanceViewMode('class')}
                  className={`px-2 py-1 rounded text-[10px] font-bold ${performanceViewMode === 'class' ? 'bg-white text-[#7a1228]' : 'text-white hover:bg-white/10'}`}
                >
                  By Class
                </button>
              </div>
              {performanceViewMode === 'subject' && performanceClasses.length > 0 && (
                <select
                  aria-label="Choose class for subject performance"
                  value={selectedPerformanceClassId || performanceClasses[0].id}
                  onChange={(e) => setSelectedPerformanceClassId(e.target.value)}
                  className="bg-white text-slate-900 text-xs font-bold px-2.5 py-1 rounded-md border border-white/50 focus:outline-none cursor-pointer max-w-[130px]"
                >
                  {performanceClasses.map((classroom) => (
                    <option key={classroom.id} value={classroom.id}>{classroom.name}</option>
                  ))}
                </select>
              )}
              {availablePeriods?.terms && availablePeriods.terms.length > 0 && (
                <select
                  aria-label="Chart Term Filter"
                  value={selectedTermId}
                  onChange={(e) => handleTermChange(e.target.value)}
                  className="bg-white text-slate-900 text-xs font-bold px-2.5 py-1 rounded-md border border-white/50 focus:outline-none cursor-pointer"
                >
                  {availablePeriods.terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {summaryData?.academicPeriod?.year ? `${summaryData.academicPeriod.year} ` : ''}
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between">
            {analyticsError ? (
              <div className="py-8 text-center text-xs text-slate-600 bg-slate-50 rounded-xl border border-slate-200 px-3">
                Academic performance analytics are currently unavailable. Retry the dashboard to load assessment summaries.
              </div>
            ) : performanceViewMode === 'subject' && classSubjectPerformance.length === 0 ? (
              <div className="py-8 px-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 flex flex-col items-center justify-center gap-2 flex-1">
                <span className="material-symbols-outlined text-slate-400 text-[32px]">query_stats</span>
                <p className="text-xs font-semibold text-slate-700">
                  No subject performance has been recorded for this class.
                </p>
                <p className="text-[11px] text-slate-500">
                  Subject averages will appear after numeric assessment marks are saved.
                </p>
                {onOpenUploadMarks && (
                  <button
                    type="button"
                    onClick={onOpenUploadMarks}
                    className="mt-1 px-3 py-1.5 rounded-lg bg-[#7a1228] hover:bg-[#5e0e20] text-white text-xs font-bold cursor-pointer"
                  >
                    Upload Assessment Marks
                  </button>
                )}
              </div>
            ) : performanceViewMode === 'subject' ? (
              <div className="flex flex-col gap-3">
                <div className="text-[11px] font-semibold text-slate-500">Learning-area averages for the selected class</div>
                <div className="space-y-3">
                  {classSubjectPerformance.map((subject) => {
                    const percentage = Math.max(0, Math.min(100, subject.averagePercentage));
                    const barColor = percentage >= 70 ? '#16a34a' : percentage >= 50 ? '#f59e0b' : '#dc2626';
                    return (
                      <div key={subject.learningAreaId} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-800 truncate" title={subject.learningAreaName}>{subject.learningAreaName}</span>
                          <span className="font-data-mono font-bold text-slate-700 shrink-0">{percentage.toFixed(1)}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden" title={`${subject.learningAreaName}: ${percentage.toFixed(1)}%`}>
                          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${percentage}%`, backgroundColor: barColor }} />
                        </div>
                        <div className="text-[10px] text-slate-500">{subject.scoredAssessments} scored assessment{subject.scoredAssessments === 1 ? '' : 's'}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : academicChartClasses.length === 0 ? (
              <div className="py-8 px-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 flex flex-col items-center justify-center gap-2 flex-1">
                <span className="material-symbols-outlined text-slate-400 text-[32px]">query_stats</span>
                <p className="text-xs font-semibold text-slate-700">No class performance marks are available for {academicPeriodLabel}.</p>
                <p className="text-[11px] text-slate-500">Save numeric assessment marks to populate this chart.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-slate-700">
                  {classPerformanceSeries.map((series) => (
                    <span key={series.termId} className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: series.color }} />
                      <span>{series.termName}</span>
                    </span>
                  ))}
                </div>
                <div className="space-y-3">
                  {academicChartClasses.map((classroom) => (
                    <div key={classroom.id} className="space-y-1">
                      <div className="text-xs font-bold text-slate-800 truncate">{classroom.name}</div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 space-y-1">
                          {classPerformanceSeries.map((series) => {
                            const result = series.byClassId[classroom.id];
                            if (!result) return null;
                            const percentage = Math.max(0, Math.min(100, result.averagePercentage));
                            return (
                              <div key={`${classroom.id}-${series.termId}`} className="flex items-center gap-2" title={`${classroom.name} (${series.termName}): ${percentage.toFixed(1)}%`}>
                                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden flex-1">
                                  <div className="h-full rounded-full transition-all duration-300" style={{ width: `${percentage}%`, backgroundColor: series.color }} />
                                </div>
                                <span className="w-12 text-right text-[10px] font-bold font-data-mono text-slate-700">{percentage.toFixed(1)}%</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4b. Learner Enrollment by Class (4 cols) */}
        <div className="lg:col-span-4 rounded-xl bg-white border border-outline-variant/40 shadow-xs overflow-hidden flex flex-col">
          <div className="bg-[#7a1228] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[20px]">pie_chart</span>
              <h2 className="font-bold text-sm tracking-tight truncate">
                Learner Enrollment by Class
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-rose-100 shrink-0">
              {enrollmentDonutData.classCount} classes
            </span>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-center">
            {enrollmentDonutData.slices.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
                No active class enrollments found yet.
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-between gap-4">
                {/* Donut Chart */}
                <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 140 140" className="w-36 h-36 -rotate-90" role="img" aria-label="Active learner enrollment by class donut chart">
                    <circle
                      cx="70"
                      cy="70"
                      r={enrollmentDonutData.radius}
                      fill="transparent"
                      stroke="#f1f5f9"
                      strokeWidth="22"
                    />
                    {enrollmentDonutData.slices.map((slice) => (
                      <circle
                        key={slice.id}
                        cx="70"
                        cy="70"
                        r={enrollmentDonutData.radius}
                        fill="transparent"
                        stroke={slice.color}
                        strokeWidth="22"
                        strokeDasharray={`${slice.strokeLength} ${enrollmentDonutData.circumference}`}
                        strokeDashoffset={slice.dashOffset}
                      >
                        <title>{`${slice.name}: ${slice.total} learners (${slice.boys}B, ${slice.girls}G)`}</title>
                      </circle>
                    ))}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="font-display font-black text-xl text-slate-900 leading-none font-data-mono">
                      {enrollmentDonutData.totalInDonut}
                    </span>
                    <span className="text-[11px] font-bold text-slate-600 mt-0.5">Active</span>
                  </div>
                </div>

                {/* Class Breakdown List */}
                <div className="w-full flex-1 space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {enrollmentDonutData.classes.map((slice) => (
                    <button
                      key={slice.id}
                      type="button"
                      onClick={() => onNavigateTab('classes-streams')}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-white hover:bg-rose-50 text-slate-800 text-xs transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: slice.color }}
                        />
                        <span className="font-semibold truncate">{slice.name}</span>
                      </span>
                      <span className="font-bold font-data-mono text-slate-900 shrink-0">
                        {slice.total}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4c. Quick Actions Panel (3 cols) */}
        <div className="lg:col-span-3 rounded-xl bg-white border border-outline-variant/40 shadow-xs overflow-hidden flex flex-col">
          <div className="bg-[#7a1228] text-white px-4 py-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px]">bolt</span>
            <h2 className="font-bold text-sm tracking-tight">Quick Actions</h2>
          </div>

          <div className="p-3 flex-1 flex flex-col justify-between gap-2">
            <button
              type="button"
              onClick={onOpenAdmitModal}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#fdf2f4] hover:bg-[#fae6ea] text-slate-900 border border-[#f2d0d8] text-left font-semibold text-xs transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[#7a1228] text-[19px]">person_add</span>
              <span>Add New Learner</span>
            </button>
            <button
              type="button"
              onClick={() => (onOpenUploadMarks ? onOpenUploadMarks() : onOpenCBCModal())}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#fdf2f4] hover:bg-[#fae6ea] text-slate-900 border border-[#f2d0d8] text-left font-semibold text-xs transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[#7a1228] text-[19px]">assignment_add</span>
              <span>Record Assessment</span>
            </button>
            <button
              type="button"
              onClick={onOpenMpesa}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#fdf2f4] hover:bg-[#fae6ea] text-slate-900 border border-[#f2d0d8] text-left font-semibold text-xs transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[#7a1228] text-[19px]">credit_card</span>
              <span>Post Fee Payment</span>
            </button>
            <button
              type="button"
              onClick={onOpenExportReport}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#fdf2f4] hover:bg-[#fae6ea] text-slate-900 border border-[#f2d0d8] text-left font-semibold text-xs transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[#7a1228] text-[19px]">analytics</span>
              <span>Generate Reports</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenSmsModal('all')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#fdf2f4] hover:bg-[#fae6ea] text-slate-900 border border-[#f2d0d8] text-left font-semibold text-xs transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[#7a1228] text-[19px]">mail</span>
              <span>Send Message</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('database-backups')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#fdf2f4] hover:bg-[#fae6ea] text-slate-900 border border-[#f2d0d8] text-left font-semibold text-xs transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[#7a1228] text-[19px]">storage</span>
              <span>Backup Data</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4d. Proposed Admin Dashboard Bottom Row: Recent Activities, Fee Collection Summary, System Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Recent Activities (5 cols) */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-outline-variant/40 shadow-xs overflow-hidden flex flex-col">
          <div className="bg-[#7a1228] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">history</span>
              <h2 className="font-bold text-sm tracking-tight">Recent Activities</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('system-logs')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#5e0d1f] hover:bg-[#490917] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <span>View All →</span>
            </button>
          </div>

          <div className="p-4 flex-1 divide-y divide-slate-100">
            {systemActivities.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
                No recent system activities recorded for this session.
              </div>
            ) : (
              systemActivities.slice(0, 4).map((act) => (
                <div key={act.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full ${
                        act.badgeColor || 'bg-rose-100 text-[#7a1228]'
                      } flex items-center justify-center shrink-0`}
                    >
                      <span className="material-symbols-outlined text-[18px]">{act.icon}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-1">
                        {act.title}
                      </p>
                      <p className="text-xs text-slate-600 leading-snug line-clamp-2 mt-0.5">
                        {act.description}
                      </p>
                      {act.ref && (
                        <span className="text-[11px] text-slate-500 block mt-0.5 truncate">
                          {act.ref}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 shrink-0 font-data-mono">
                    {act.timestamp}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Fee Collection Summary (3 cols) */}
        <div className="lg:col-span-3 rounded-xl bg-white border border-outline-variant/40 shadow-xs overflow-hidden flex flex-col">
          <div className="bg-[#7a1228] text-white px-4 py-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px]">savings</span>
            <h2 className="font-bold text-sm tracking-tight">Fee Collection Summary</h2>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-3">
              {/* Green Collection Ring */}
              <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 110 110" className="w-24 h-24 -rotate-90" role="img" aria-label={`Fee collection rate ${feeRingMath.clampedPct}%`}>
                  <circle
                    cx="55"
                    cy="55"
                    r={feeRingMath.radius}
                    fill="transparent"
                    stroke="#e2e8f0"
                    strokeWidth="12"
                  />
                  <circle
                    cx="55"
                    cy="55"
                    r={feeRingMath.radius}
                    fill="transparent"
                    stroke="#22a83a"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={feeRingMath.circumference}
                    strokeDashoffset={feeRingMath.dashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="font-display font-black text-lg text-slate-900 leading-none font-data-mono">
                    {feeRingMath.clampedPct}%
                  </span>
                  <span className="text-[10px] font-bold text-slate-600 mt-0.5 leading-tight">
                    Collection Rate
                  </span>
                </div>
              </div>

              {/* Collected & Expected Breakdown */}
              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-[#22a83a]" />
                    <span>Collected</span>
                  </div>
                  <div className="font-bold text-sm text-slate-900 font-data-mono truncate">
                    KSh {currentTotalFee.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-[#7a1228]" />
                    <span>Expected</span>
                  </div>
                  <div className="font-bold text-sm text-slate-900 font-data-mono truncate">
                    KSh {targetFee.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-2">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold text-slate-700">Collection periods</span>
                <select
                  aria-label="Choose collection period"
                  value={selectedCollectionPeriod}
                  onChange={(e) => setSelectedCollectionPeriod(e.target.value as typeof selectedCollectionPeriod)}
                  className="bg-[#fbe8ec] text-[#7a1228] text-[10px] font-bold px-2 py-1 rounded-md border border-rose-200 focus:outline-none cursor-pointer"
                >
                  {Object.entries(periodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              {selectedCollectionPeriod === 'all' ? (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['Daily', collectionSummary?.daily ?? 0],
                    ['Weekly', collectionSummary?.weekly ?? 0],
                    ['Monthly', collectionSummary?.monthly ?? 0],
                    ['Termly', collectionSummary?.termly ?? currentTotalFee],
                  ].map(([label, amount]) => (
                    <div key={String(label)} className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2">
                      <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</div>
                      <div className="mt-0.5 text-xs font-black font-data-mono text-slate-900 truncate">
                        KSh {Number(amount).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{periodLabels[selectedCollectionPeriod]} Collection</div>
                  <div className="mt-0.5 text-base font-black font-data-mono text-slate-900">KSh {Number(collectionSummary?.[selectedCollectionPeriod] ?? 0).toLocaleString()}</div>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-2">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold text-slate-700">Collection by class</span>
                <select
                  aria-label="Choose collection class"
                  value={selectedCollectionClassId}
                  onChange={(e) => setSelectedCollectionClassId(e.target.value)}
                  className="bg-[#fbe8ec] text-[#7a1228] text-[10px] font-bold px-2 py-1 rounded-md border border-rose-200 focus:outline-none cursor-pointer max-w-[135px]"
                >
                  <option value="all">All Classes</option>
                  {classCollections.map((row) => <option key={row.classRoomId} value={row.classRoomId}>{row.className}</option>)}
                </select>
              </div>
              {selectedClassCollections.length === 0 ? (
                <div className="rounded-lg bg-slate-50 px-2.5 py-2 text-[10px] text-slate-500 text-center">
                  No class collection records available.
                </div>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {selectedClassCollections.map((row) => {
                    const periodCollected = selectedCollectionPeriod === 'all'
                      ? row.collected
                      : row[selectedCollectionPeriod];
                    return (
                    <div key={row.classRoomId} className="rounded-lg border border-slate-100 bg-white px-2.5 py-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-800 truncate" title={row.className}>{row.className}</span>
                        <span className="text-[10px] font-bold text-[#7a1228] font-data-mono shrink-0">{row.collectionRatePercentage}%</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-data-mono">
                        <span className="text-emerald-700">KSh {periodCollected.toLocaleString()}</span>
                        <span className="text-rose-700">Bal. KSh {row.balance.toLocaleString()}</span>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('arrears')}
              className="w-full rounded-lg bg-[#fbe8ec] hover:bg-[#f7d8df] border border-rose-200 px-3 py-2 text-center transition-colors cursor-pointer"
            >
              <span className="text-[11px] font-semibold text-slate-700 block">Balance</span>
              <span className="font-display font-black text-base text-[#7a1228] font-data-mono">
                KSh {feeArrears.toLocaleString()}
              </span>
            </button>
          </div>
        </div>

        {/* System Notifications (4 cols) */}
        <div className="lg:col-span-4 rounded-xl bg-white border border-outline-variant/40 shadow-xs overflow-hidden flex flex-col">
          <div className="bg-[#7a1228] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              <h2 className="font-bold text-sm tracking-tight truncate">System Notifications</h2>
              <span className="px-1.5 py-0.5 rounded-full bg-[#e11d48] text-white text-[11px] font-black font-data-mono leading-none">
                {systemNotifications.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('system-logs')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#5e0d1f] hover:bg-[#490917] text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <span>View All →</span>
            </button>
          </div>

          <div className="p-4 flex-1 divide-y divide-slate-100">
            {systemNotifications.length === 0 ? (
              <div className="py-6 flex items-center gap-3 text-xs text-emerald-800 bg-emerald-50 rounded-xl px-3 border border-emerald-200">
                <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[16px]">check</span>
                </span>
                <span className="font-semibold">All monitored school checks are up to date.</span>
              </div>
            ) : (
              systemNotifications.slice(0, 4).map((notif) => (
                <div key={notif.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-full ${notif.iconBg} flex items-center justify-center shrink-0 mt-0.5`}
                    >
                      <span className="material-symbols-outlined text-[16px]">{notif.icon}</span>
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 leading-snug">{notif.title}</p>
                      <p className="text-[11px] text-slate-600 leading-snug mt-0.5">{notif.subtitle}</p>
                      {notif.tab && notif.actionLabel && (
                        <button
                          type="button"
                          onClick={() => onNavigateTab(notif.tab)}
                          className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-bold text-[#1d4ed8] bg-white hover:bg-blue-50 px-1.5 py-0.5 rounded cursor-pointer"
                        >
                          <span>{notif.actionLabel} →</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 shrink-0">{notif.meta}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 5. Live Faculty Attendance & Compound Geofence Roster */}
      <FacultyAttendanceRosterCard onNavigateTab={onNavigateTab} />

      {/* 5b. Director Executive Daily Attendance & Absentee Oversight */}
      <DailyAttendanceOverviewCard
        onNavigateTab={onNavigateTab}
        title="Director Executive Daily Roll Call & Management Attendance Oversight"
        theme="maroon"
      />

      {/* 6. Primary Analytic Row: Attendance Breakdown & CBC Rubrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-md my-sm">
        {/* Attendance Breakdown */}
        {attendanceError ? <div className="lg:col-span-7 rounded-xl border border-outline-variant bg-white p-6"><h2 className="text-lg font-bold">Daily attendance by grade</h2><p className="mt-3 text-sm text-on-surface-variant">Attendance figures are unavailable. Retry the dashboard to load the saved registers.</p></div> : <div className="lg:col-span-7 rounded-xl bg-surface-container-lowest p-lg shadow-xs flex flex-col justify-between border border-outline-variant/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm pb-md">
            <div>
              <div className="flex items-center gap-xs">
                <span className="material-symbols-outlined text-primary text-[20px]">how_to_reg</span>
                <h2 className="font-headline-md text-headline-md text-on-surface font-semibold">
                  Daily Attendance by Grade Level
                </h2>
              </div>
              <p className="font-label-md text-label-md text-on-surface-variant mt-0.5">
                Real-time teacher-logged roll calls for {selectedAttendanceDate === todayIso ? `today (${todayIso})` : selectedAttendanceDate}
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
              <input
                type="date"
                value={selectedAttendanceDate}
                onChange={(e) => setSelectedAttendanceDate(e.target.value)}
                className="px-2.5 py-1 text-xs font-semibold bg-surface-container-low border border-outline-variant/50 rounded-lg text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                title="Select attendance date"
              />
              <button
                onClick={() => onNavigateTab('attendance-register')}
                className="px-sm py-xs rounded-lg bg-primary text-white font-label-md text-label-md hover:bg-primary-container transition-colors cursor-pointer"
                type="button"
              >
                Open Roll Call Register
              </button>
            </div>
          </div>

          {/* Attendance Rows */}
          <div className="flex flex-col gap-sm">
            {!hasAnyGradeAttendanceLoggedToday ? (
              <div className="py-8 text-center text-xs text-on-surface-variant bg-surface-container-low rounded-xl">
                Attendance not yet recorded for {selectedAttendanceDate === todayIso ? 'today' : selectedAttendanceDate}. Teachers mark roll call via the portal.
              </div>
            ) : (
              dynamicAttendanceGradeData.map((item) => (
                <div key={item.grade} className="flex items-center gap-md">
                  <div className="w-24 shrink-0 flex flex-col">
                    <span className="font-body-md text-body-md font-semibold text-on-surface">
                      {item.grade}
                    </span>
                    <span className="font-label-md text-label-md text-on-surface-variant">
                      {item.isMarked ? `${item.attending} / ${item.marked} attending` : `0 / ${item.total}`}
                    </span>
                  </div>
                  <div className="flex-1 flex flex-col gap-xs">
                    <div role="img" aria-label={`${item.grade}: ${item.present} present, ${item.late} late, ${item.absent} absent, ${item.excused} excused, ${item.sick} sick, ${item.unmarked} not recorded`} className="w-full h-3 rounded-full bg-surface-container-high overflow-hidden flex">
                      {[{count:item.present,label:'Present',color:'bg-success'},{count:item.late,label:'Late',color:'bg-amber-500'},{count:item.absent,label:'Absent',color:'bg-error'},{count:item.excused,label:'Excused',color:'bg-violet-500'},{count:item.sick,label:'Sick',color:'bg-blue-500'},{count:item.unmarked,label:'Not recorded',color:'bg-slate-300'}].map(part=><span key={part.label} title={`${part.label}: ${part.count}`} className={`${part.color} h-full`} style={{width:`${item.total?part.count*100/item.total:0}%`}}/>)}
                    </div>
                  </div>
                  <div className="w-16 text-right shrink-0">
                    <span className={`font-data-mono text-data-mono font-semibold ${item.isMarked ? 'text-success' : 'text-slate-400'}`}>
                      {item.isMarked ? `${item.pct.toFixed(1)}%` : 'Pending'}
                    </span>
                  </div>
                  <span
                    className={`px-xs py-0.5 rounded font-label-md text-label-md shrink-0 ${
                      !item.isMarked
                        ? 'bg-surface-container-low text-slate-500'
                        : item.late > 0
                        ? 'bg-amber-100 text-amber-900 font-medium'
                        : 'bg-emerald-50 text-emerald-800 font-medium'
                    }`}
                  >
                    {!item.isMarked ? 'Pending' : item.late > 0 ? `${item.late} Late` : 'No late entries'}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Attendance Footer Stats */}
          <div className="mt-md pt-sm bg-surface-container-low p-sm rounded-lg flex flex-wrap items-center justify-between gap-xs">
            <div className="flex flex-wrap items-center gap-xs text-on-surface-variant font-label-md text-label-md">
              <span className="w-3 h-3 rounded bg-success"></span> Present ({totalPresentToday})
              <span className="w-3 h-3 rounded bg-amber-500 ml-sm"></span> Late ({lateStudentsCount})
              <span className="ml-sm">Attendance rate: {avgAttendancePct}% (Present + Late)</span>
              <span className="w-3 h-3 rounded bg-error ml-sm"></span> Absent ({absentStudentsCount})
              <span className="w-3 h-3 rounded bg-violet-500 ml-sm"></span> Excused ({excusedStudentsCount})
              <span className="w-3 h-3 rounded bg-blue-500 ml-sm"></span> Sick ({sickStudentsCount})
              <span className="w-3 h-3 rounded bg-slate-300 ml-sm"></span> Not recorded
            </div>
            <span className="font-label-md text-label-md text-on-surface">
              Total Absent Today: <strong className="text-error font-bold">{absentStudentsCount}</strong>
            </span>
          </div>
        </div>}

        <div className="lg:col-span-5 [&>*]:h-full">
          <AssessmentRubricsCard summaryData={summaryData} loading={isLoading} error={analyticsError} onRetry={() => loadDashboardStats(selectedYearId, selectedTermId, selectedAttendanceDate)} />
        </div>
      </div>

      {/* 7. Secondary Analytic Row: Finance Streams */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-md my-sm">
        {/* Finance Streams (Full Width) - Real Ledger Data, No Fake Multipliers */}
        <div className="lg:col-span-12 rounded-xl bg-surface-container-lowest p-lg shadow-xs flex flex-col justify-between border border-outline-variant/30">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm pb-md">
              <div>
                <div className="flex items-center gap-xs">
                  <span className="material-symbols-outlined text-primary text-[20px]">payments</span>
                  <h2 className="font-headline-md text-headline-md text-on-surface font-semibold">
                    Fee Collection Streams & Pending Balances
                  </h2>
                </div>
                <p className="font-label-md text-label-md text-on-surface-variant mt-0.5">
                  Direct M-Pesa (Paybill 522533) & KCB Bank Fee Settlements
                </p>
              </div>
              <div className="flex items-center gap-xs">
                <button
                  onClick={() => onNavigateTab('invoices-mpesa')}
                  className="px-sm py-xs rounded-lg bg-primary text-white font-label-md text-label-md hover:bg-primary-container transition-colors cursor-pointer"
                  type="button"
                >
                  View Finance Ledger
                </button>
              </div>
            </div>

            {/* Real Financial Channels Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                  <span className="material-symbols-outlined text-base">phone_android</span>
                  M-Pesa Collections
                </span>
                <div className="text-lg font-black font-data-mono text-emerald-950 mt-1">
                  KES {paymentMethods.mpesa.toLocaleString()}
                </div>
                <span className="text-[10px] text-emerald-700">
                  {currentTotalFee > 0 ? Math.round((paymentMethods.mpesa / currentTotalFee) * 100) : 0}% of collections
                </span>
              </div>

              <div className="p-3 rounded-xl bg-primary-fixed/70 border border-primary">
                <span className="text-[11px] font-bold uppercase tracking-wider text-on-primary-fixed flex items-center gap-1">
                  <span className="material-symbols-outlined text-base">account_balance</span>
                  Bank Settlements
                </span>
                <div className="text-lg font-black font-data-mono text-on-primary-fixed mt-1">
                  KES {paymentMethods.bank.toLocaleString()}
                </div>
                <span className="text-[10px] text-primary">
                  {currentTotalFee > 0 ? Math.round((paymentMethods.bank / currentTotalFee) * 100) : 0}% of collections
                </span>
              </div>

              <div className="p-3 rounded-xl bg-primary-fixed/70 border border-primary">
                <span className="text-[11px] font-bold uppercase tracking-wider text-on-primary-fixed flex items-center gap-1">
                  <span className="material-symbols-outlined text-base">point_of_sale</span>
                  Cash & Other Inflows
                </span>
                <div className="text-lg font-black font-data-mono text-on-primary-fixed mt-1">
                  KES {(paymentMethods.cash + paymentMethods.other).toLocaleString()}
                </div>
                <span className="text-[10px] text-primary">
                  Direct receipts & deposits
                </span>
              </div>
            </div>

            {/* Operating Balance Bar */}
            <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-slate-900 block">
                  Net Operating Cash Position
                </span>
                <span className="text-xs text-slate-600">
                  Verified Inflows (KES {currentTotalFee.toLocaleString()}) less Approved Expenses (KES {totalExpenses.toLocaleString()})
                </span>
              </div>
              <div className="text-right">
                <span className={`text-base font-black font-data-mono ${netOperatingCash >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  KES {netOperatingCash.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Highest Outstanding Fee Balances */}
          <div className="mt-md">
            <div className="flex items-center justify-between mb-xs">
              <span className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider block font-bold">
                Highest Outstanding Fee Balances by Class
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('arrears')}
                className="text-xs font-semibold text-primary bg-white hover:underline px-1.5 py-0.5 rounded cursor-pointer"
              >
                View All Defaulters →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-sm">
              {dynamicFeeDefaultersByGrade.length === 0 ? (
                <div className="col-span-1 md:col-span-3 py-6 text-center text-xs text-on-surface-variant bg-surface-container-low rounded-xl">
                  No fee defaulters recorded this term.
                </div>
              ) : (
                dynamicFeeDefaultersByGrade.slice(0, 3).map((fd) => (
                  <div
                    key={fd.grade}
                    onClick={() => onNavigateTab('arrears')}
                    className="p-sm rounded-lg bg-surface-container-low flex flex-col hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-body-md text-body-md font-semibold text-on-surface">
                        {fd.grade}
                      </span>
                      <span className="font-label-md text-label-md text-error font-medium">
                        {fd.defaultersCount} Defaulters
                      </span>
                    </div>
                    <span className="font-headline-md text-headline-md font-bold text-on-surface mt-xs">
                      KES {fd.totalBalance.toLocaleString()}
                    </span>
                    <div className="w-full bg-surface-container h-1.5 rounded-full mt-xs overflow-hidden">
                      <div
                        className={fd.barPct > 25 ? 'bg-error h-full' : 'bg-warning-container h-full'}
                        style={{ width: `${fd.barPct}%` }}
                      ></div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 8. Institution Operational Banner */}
      <div className="mt-sm p-md rounded-xl bg-primary text-on-primary shadow-xs flex flex-col md:flex-row items-center justify-between gap-md">
        <div className="flex items-center gap-md">
          <div className="w-12 h-12 rounded-lg bg-on-primary/10 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-success-fixed text-[28px]">
              verified
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline-md text-headline-md font-semibold tracking-tight text-on-primary">
              Grace Seeds School Director Operations Portal
            </span>
            <span className="font-body-md text-body-md text-on-primary/80 mt-0.5">
              All CBC assessments, attendance registers, and fee collection summaries reflect actual database records in accordance with Ministry of Education standards.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
