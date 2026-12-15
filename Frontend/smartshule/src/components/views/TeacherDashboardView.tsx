import {TeacherLearnerRoster} from '../common/TeacherLearnerRoster';
import React, { useState, useEffect, lazy, Suspense } from 'react';
import { isPackagedClient } from '../../utils/runtime';
const LearnerProfileModal=lazy(()=>import('../modals/LearnerProfileModal').then(module=>({default:module.LearnerProfileModal})));
import type { TeacherAuthorizedContext } from '../../services/api';
import { apiService, captureApiRequestScope } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Student, TimetableSlot, SchemeOfWork, LessonPlan } from '../../types';
const EditTeacherProfileModal=lazy(()=>import('../modals/EditTeacherProfileModal').then(module=>({default:module.EditTeacherProfileModal})));
import { resolveGradeName, resolveStreamName } from '../../utils/formatters';
import { TeacherGeofenceClockInCard } from './TeacherGeofenceClockInCard';
import {teacherDashboardCohorts} from '../../utils/teacherDashboardCohorts';

interface TeacherDashboardViewProps {
  onNavigateTab: (tabId: any) => void;
  onOpenUploadMarks: (student?: Student) => void;
  onOpenNewLessonPlan: () => void;
  onOpenNewScheme: () => void;
  refreshTrigger?: number;
}

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  onNavigateTab,
  onOpenUploadMarks,
  onOpenNewLessonPlan,
  onOpenNewScheme,
  refreshTrigger = 0,
}) => {
  const { user } = useAuth();
  const web = !isPackagedClient();
  const [authorized, setAuthorized] = useState<TeacherAuthorizedContext | null>(null);
  const [assignmentRefresh, setAssignmentRefresh] = useState(0);
  useEffect(() => {
    if (!web) return;
    const refresh = () => { if (document.visibilityState === 'visible') setAssignmentRefresh(n=>n+1); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); window.clearInterval(timer); };
  }, [web]);
  const [classError, setClassError] = useState('');
  const [profileStudent, setProfileStudent] = useState<Student | null>(null);
  const cohortOptions = teacherDashboardCohorts(authorized?.assignedClasses || []);
  const selected = cohortOptions[0];
  const canViewSelectedRoster = !web || selected?.isClassTeacher===true;


  const [teacherProfile, setTeacherProfile] = useState<any>(null);
  const [myStudents, setMyStudents] = useState<Student[]>([]);
  const [todayRegister, setTodayRegister] = useState<any>(null);
  const [mySlots, setMySlots] = useState<TimetableSlot[]>([]);
  const [timetableUnavailable,setTimetableUnavailable]=useState(false);
  const [mySchemes, setMySchemes] = useState<SchemeOfWork[]>([]);
  const [myLessonPlans, setMyLessonPlans] = useState<LessonPlan[]>([]);
  const [myAssessmentsCount, setMyAssessmentsCount] = useState<number>(0);
  const [notices, setNotices] = useState<any[]>([]);
  const [areaPerformance, setAreaPerformance] = useState<Array<{ name: string; pct: number; count: number }>>([]);
  const [currentContext, setCurrentContext] = useState<any>(null);
  const [schoolInfo, setSchoolInfo] = useState<any>(null);
  const [resolvedAssignedClass, setResolvedAssignedClass] = useState<string>('Assigned Subject Teacher');
  const [loading, setLoading] = useState(true);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [profileUpdateMessage, setProfileUpdateMessage] = useState('');
  const [liveNow, setLiveNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setLiveNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const todayDate = new Date().toISOString().split('T')[0];

  const getSchoolLogoBase64 = async (customUrl?: string): Promise<string | null> => {
    const urlsToTry = [customUrl, '/logo.png', '/logo.jpg'].filter(Boolean) as string[];
    for (const url of urlsToTry) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const blob = await res.blob();
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (base64 && base64.startsWith('data:image')) {
          return base64;
        }
      } catch {
        // try next fallback
      }
    }
    return null;
  };

  useEffect(() => {
    let cancelled = false;
    const isCurrentScope = captureApiRequestScope();
    const isStale = () => cancelled || !isCurrentScope();
    async function loadTeacherData() {
      setLoading(true);
      setTimetableUnavailable(false);
      setClassError('');
      setMyStudents([]);
      try {
        // 1. Teacher Profile, Academic Context, Classes and School Info
        const [profileRes, ctxRes, classesRes, schoolRes] = await Promise.all([
          apiService.getMyTeacherProfile().catch(() => null),
          apiService.getCurrentContext().catch(() => null),
          apiService.getClasses().catch(() => null),
          apiService.getSchool().catch(() => null),
        ]);
        if(isStale())return;
        const profile = profileRes?.data || null;
        setTeacherProfile(profile);
        const ctx = ctxRes?.data || null;
        setCurrentContext(ctx);
        if (schoolRes?.data) setSchoolInfo(schoolRes.data);

        // Fetch streams from database to build exact class and stream maps
        const classList = classesRes?.data || [];
        const classMap = new Map<string, string>();
        const streamMap = new Map<string, string>();
        const allStreams: any[] = [];

        for (const c of classList) {
          if (isStale()) return;
          const cName = c.name || resolveGradeName(c.gradeLevel);
          classMap.set(c.id, cName);
          try {
            const strRes = await apiService.getStreamsByClass(c.id);
            if (isStale()) return;
            if (strRes?.success && Array.isArray(strRes.data)) {
              for (const s of strRes.data) {
                const sName = resolveStreamName(s.id, s.name);
                const fullStreamName = `${cName} - ${sName}`;
                streamMap.set(s.id, fullStreamName);
                allStreams.push({ ...s, classRoom: c, fullStreamName });
              }
            }
          } catch {
            // continue
          }
        }

        let assignedStreamId: string | undefined;
        if (isStale()) return;
        let assignedClassId: string | undefined;
        let hasAssignment = true;
        let canViewClassRoster = !web;
        if (web) {
          const contextRes = await apiService.getTeacherAuthorizedContext(ctx?.currentYear?.id, ctx?.currentTerm?.id);
          if (isStale()) return;
          const context = contextRes.data;
          setAuthorized(context);
          const choices = teacherDashboardCohorts(context.assignedClasses);
          const chosen = choices[0];
          hasAssignment = Boolean(chosen);
          canViewClassRoster = chosen?.isClassTeacher===true;
          assignedStreamId = chosen?.streamId || undefined;
          assignedClassId = chosen?.classId;
          setResolvedAssignedClass(chosen?.label || 'No active class assignment');
        } else {
        // Determine assigned stream IDs from DB profile or classTeacherId assignment
        let assignedStreamIds: string[] = Array.isArray(profile?.assignedClassStreamIds)
          ? profile.assignedClassStreamIds
          : [];

        if (assignedStreamIds.length === 0 && profile?.id) {
          const matchingStream = allStreams.find((s) => s.classTeacherId === profile.id);
          if (matchingStream) {
            assignedStreamIds = [matchingStream.id];
          }
        }

        // Enforce strict 1-class assignment limit: resolve only the first assigned class/stream
        let resolvedClassName = 'Assigned Subject Teacher';
        if (assignedStreamIds.length > 0) {
          const primaryStreamId = assignedStreamIds[0];
          resolvedClassName = streamMap.get(primaryStreamId) || classMap.get(primaryStreamId) || resolveStreamName(primaryStreamId) || 'Assigned Classroom';
        }
        setResolvedAssignedClass(resolvedClassName);

        assignedStreamId = assignedStreamIds[0];
        }
        const teacherId = profile?.id;
        const termId = ctx?.currentTerm?.id;

        // 2. Parallel data fetching
        const [stRes, regRes, ttRes, schRes, lpRes, formRes, sumRes, annRes] = await Promise.all([
          hasAssignment&&canViewClassRoster ? apiService.getStudents({ classroomId:assignedClassId, streamId:assignedStreamId, academicYearId:web?ctx?.currentYear?.id:undefined, termId:web?ctx?.currentTerm?.id:undefined }).catch(error=>{if(!cancelled)setClassError('Your assignments are loaded, but the class learner roster could not be loaded. '+(error.message||''));return null;}) : Promise.resolve(null),
          canViewClassRoster&&assignedStreamId ? apiService.getDailyRegister(assignedStreamId, todayDate).catch(() => null) : Promise.resolve(null),
          teacherId ? apiService.getTeacherTimetable(teacherId, termId,web?ctx?.currentYear?.id:undefined).catch(() => {if(!cancelled)setTimetableUnavailable(true);return null;}) : Promise.resolve(null),
          teacherId ? apiService.getSchemes({ teacherId }).catch(() => null) : Promise.resolve(null),
          teacherId ? apiService.getLessonPlans({ teacherId }).catch(() => null) : Promise.resolve(null),
          apiService.listFormatives().catch(() => null),
          apiService.listSummatives().catch(() => null),
          apiService.getAnnouncements().catch(() => null),
        ]);

        if (isStale()) return;
        if (stRes?.data && Array.isArray(stRes.data)) {
          const mapped: Student[] = stRes.data.map((s: any) => ({
            id: s.id,
            admNo: s.admissionNumber || s.admNo || '--',
            upi: s.upiNumber || s.upi || '--',
            nemis: s.upiNumber || s.nemis || '--',
            name: s.name || `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Learner',
            gender: s.gender === 'FEMALE' || s.gender === 'Girl' ? 'Girl' : 'Boy',
            grade: resolveGradeName(s.gradeLevel || s.grade),
            stream: streamMap.get(s.streamId) || resolveStreamName(s.streamId, s.stream?.name || s.streamName) || '--',
            guardianName: s.guardian ? `${s.guardian.firstName || ''} ${s.guardian.lastName || ''}`.trim() : (s.guardianName || '--'),
            guardianPhone: s.guardian?.phone || s.guardianPhone || '--',
            feeBalance: s.feeBalance || 0,
            totalFee: s.totalFee || 0,
            attendanceRate: s.attendanceRate ?? 0,
            CBCRating: s.CBCRating || '--',
            status: s.status === 'ACTIVE' || s.status === 'Active' ? 'Active' : (s.status || 'Active'),
            classroomId: s.classroomId,
            streamId: s.streamId,
            gradeLevel: s.gradeLevel,
          }));
          setMyStudents(mapped);
        } else {
          setMyStudents([]);
        }

        if (regRes?.data) {
          setTodayRegister(regRes.data);
        } else {
          setTodayRegister(null);
        }

        if (ttRes?.data && Array.isArray(ttRes.data)) {
          setMySlots(ttRes.data);
        } else {
          setMySlots([]);
        }

        if (schRes?.data && Array.isArray(schRes.data)) {
          setMySchemes(schRes.data);
        } else {
          setMySchemes([]);
        }

        if (lpRes?.data && Array.isArray(lpRes.data)) {
          setMyLessonPlans(lpRes.data);
        } else {
          setMyLessonPlans([]);
        }

        const formativesList = Array.isArray(formRes?.data) ? formRes.data : [];
        const summativesList = Array.isArray(sumRes?.data) ? sumRes.data : [];
        const totalAssessments = formativesList.length + summativesList.length;
        setMyAssessmentsCount(totalAssessments);

        const areaMap = new Map<string, { name: string; total: number; positive: number }>();
        const levelWeight: Record<string, number> = { EE: 100, ME: 75, AE: 50, BE: 25 };
        for (const item of [...formativesList, ...summativesList]) {
          const areaName = item.learningAreaName || item.name || item.learningAreaId || 'Learning Area';
          const level = item.performanceLevel || item.overallPerformanceLevel;
          const entry = areaMap.get(areaName) || { name: areaName, total: 0, positive: 0 };
          entry.total += 1;
          if (level && levelWeight[level]) {
            entry.positive += levelWeight[level];
          } else {
            entry.positive += 75;
          }
          areaMap.set(areaName, entry);
        }
        setAreaPerformance(
          Array.from(areaMap.values())
            .slice(0, 4)
            .map((a) => ({
              name: a.name,
              count: a.total,
              pct: Math.round(a.positive / Math.max(1, a.total)),
            }))
        );
        setNotices(Array.isArray(annRes?.data) ? annRes.data.slice(0, 3) : []);
      } catch (err) {
        if (!cancelled) {
          setClassError(err instanceof Error ? err.message : 'Could not load your assigned class.');
          if (web) {setAuthorized(null);setResolvedAssignedClass('');}
        }
        console.error('Error loading teacher dashboard data:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTeacherData();
    return () => { cancelled = true; };
  }, [todayDate, refreshTrigger, web, assignmentRefresh]);

  const currentTeacherUser = teacherProfile?.user || user;
  const teacherName = currentTeacherUser ? `${currentTeacherUser.firstName} ${currentTeacherUser.lastName}` : 'Teacher';
  const tscNumber = teacherProfile?.tscNumber || 'TSC Pending / Optional';
  const qualification = teacherProfile?.qualification;
  const specialization = teacherProfile?.specialization?.length
    ? teacherProfile.specialization.join(', ')
    : 'CBC Educator';
  const assignedClass = resolvedAssignedClass;

  // Calculate Roll Call status
  const totalInClass = myStudents.length;
  const registerEntries = todayRegister?.entries || [];
  const hasRegisterToday = registerEntries.length > 0;
  const presentCount = registerEntries.filter((e: any) => e.status === 'PRESENT' || e.status === 'LATE').length;
  const attendancePct = hasRegisterToday && totalInClass > 0
    ? Math.round((presentCount / totalInClass) * 100)
    : 0;

  const boysCount = myStudents.filter((s) => s.gender === 'Boy').length;
  const girlsCount = myStudents.filter((s) => s.gender === 'Girl').length;
  const absentCount = hasRegisterToday ? Math.max(0, totalInClass - presentCount) : 0;
  const onTrackCount = myStudents.filter((s) => s.CBCRating === 'EE' || s.CBCRating === 'ME').length;
  const needsSupportCount = myStudents.filter((s) => s.CBCRating === 'AE' || s.CBCRating === 'BE').length;

  const weekdayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const todayWeekday = weekdayNames[new Date().getDay()];
  const todaySlots = mySlots.filter((s) => String(s.dayOfWeek || '').toUpperCase() === todayWeekday);
  const displayedSlots = (todaySlots.length > 0 ? todaySlots : mySlots).slice(0, 4);
  const nowHHMM = liveNow.toTimeString().slice(0, 5);
  const formattedTodayHeader = liveNow.toLocaleDateString('en-KE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const formattedCurrentTime = liveNow.toLocaleTimeString('en-KE', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const downloadRosterPDF = async () => {
    if (myStudents.length === 0) {
      alert('No learners available in this roster to download.');
      return;
    }
    const pdfModules=await Promise.all([import('jspdf'),import('jspdf-autotable')]).catch(()=>null);
    if(!pdfModules){alert('Could not load PDF export. Check your connection and try again.');return;}
    const [{default:jsPDF},{default:autoTable}]=pdfModules;
    const logoBase64 = await getSchoolLogoBase64(schoolInfo?.logoUrl);
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const schoolName = schoolInfo?.name || 'Grace Seeds School';
    const motto = schoolInfo?.motto || 'The Future Begins Here';

    doc.setFillColor(122, 18, 40);
    doc.rect(0, 0, 210, 5, 'F');

    let curY = 14;
    if (logoBase64) {
      try {
        doc.addImage(logoBase64, 'PNG', 14, curY, 18, 18);
      } catch {
        // fallback
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(122, 18, 40);
    doc.text(schoolName, 36, curY + 6);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`"${motto}"`, 36, curY + 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('Ministry of Education CBC Official Class Register & Emergency Roster', 36, curY + 16);

    curY += 24;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, curY, 196, curY);

    curY += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(17, 24, 39);
    doc.text(`CLASS LEARNER ROSTER · ${assignedClass.toUpperCase()}`, 14, curY);

    curY += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(55, 65, 81);
    const termLabel = currentContext?.currentTerm?.name ? `${currentContext.currentTerm.name}` : 'Term 1';
    const yearLabel = currentContext?.currentYear?.year ? `${currentContext.currentYear.year}` : new Date().getFullYear().toString();
    doc.text(`Educator: Tr. ${teacherName} (${tscNumber}) · Academic Period: ${termLabel}, ${yearLabel}`, 14, curY);

    curY += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(122, 18, 40);
    doc.text(
      `Total Enrolled: ${totalInClass} Learners (${boysCount} Boys · ${girlsCount} Girls) · Roll Call: ${
        hasRegisterToday ? `${attendancePct}% Present (${presentCount}/${totalInClass})` : 'Not Marked Today'
      }`,
      14,
      curY
    );

    curY += 4;

    const tableRows = myStudents.map((st, idx) => [
      (idx + 1).toString(),
      st.name,
      st.admNo,
      st.upi,
      st.gender,
      st.guardianName,
      st.guardianPhone,
    ]);

    autoTable(doc, {
      startY: curY,
      head: [['#', 'Learner Name', 'Adm #', 'UPI / NEMIS', 'Gender', 'Guardian / Contact', 'Emergency Phone']],
      body: tableRows,
      theme: 'grid',
      headStyles: {
        fillColor: [122, 18, 40],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
        halign: 'left',
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [31, 41, 55],
        cellPadding: 2.5,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 42, fontStyle: 'bold' },
        2: { cellWidth: 20, halign: 'center' },
        3: { cellWidth: 26, halign: 'center' },
        4: { cellWidth: 16, halign: 'center' },
        5: { cellWidth: 46 },
        6: { cellWidth: 24, halign: 'center' },
      },
      margin: { left: 14, right: 14 },
    });

    const lastTable = (doc as any).lastAutoTable;
    let finalY = (lastTable && lastTable.finalY ? lastTable.finalY : 200) + 10;
    if (finalY + 30 > 285) {
      doc.addPage('a4', 'portrait');
      finalY = 20;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Certified by Class Teacher: Tr. ${teacherName} ___________________________   Date: ${new Date().toLocaleDateString()}`, 14, finalY);
    doc.text('Approved by Principal / Head Teacher: ___________________________   Official Rubber Stamp: [                ]', 14, finalY + 8);

    doc.setFontSize(7.5);
    doc.text(`Grace Seeds School · Generated on ${new Date().toLocaleString()} · Confidential Pedagogical Document`, 105, 290, { align: 'center' });

    doc.save(`Grace_Seeds_School_Roster_${assignedClass.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="reference-dashboard reference-teacher space-y-6 pb-12">

      {profileUpdateMessage && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          {profileUpdateMessage}
        </p>
      )}

      {/* Burgundy Teacher Welcome Header Strip */}
      <div className="rounded-2xl bg-primary px-4 py-3.5 text-white shadow-sm sm:px-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-2xs">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">home</span>
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                  Welcome, Tr. {teacherName}!
                </h1>
                {teacherProfile?.tscNumber && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold font-data-mono text-primary">
                    TSC: {teacherProfile.tscNumber}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-rose-100 flex flex-wrap items-center gap-2">
                <span>{assignedClass}</span>
                <span>·</span>
                <span>{formattedTodayHeader}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">schedule</span>
                  <span>{formattedCurrentTime}</span>
                </span>
                {currentContext?.currentTerm?.name && (
                  <>
                    <span>·</span>
                    <span className="font-semibold text-white">
                      {currentContext.currentTerm.name}
                      {currentContext.currentYear?.year ? `, ${currentContext.currentYear.year}` : ''}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditProfileOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary-fixed transition-colors cursor-pointer"
              title="Edit your teacher profile, contact information, or learning areas"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit_note</span>
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('attendance-register')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary-fixed transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">how_to_reg</span>
              <span>Take Roll Call</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenUploadMarks()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary-fixed transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">grade</span>
              <span>Upload Marks</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Pastel Teacher KPI Cards */}
      <div className={`teacher-summary grid grid-cols-1 sm:grid-cols-2 ${canViewSelectedRoster ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
        {canViewSelectedRoster && (
          <button
            type="button"
            onClick={() => onNavigateTab('students-guardians')}
            className="rounded-2xl border border-rose-200 bg-primary-fixed p-4 text-left shadow-xs hover:border-primary transition-all cursor-pointer flex items-center gap-3.5"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">groups</span>
            </span>
            <div className="min-w-0">
              <div className="text-2xl font-black font-data-mono text-primary leading-none">{totalInClass}</div>
              <div className="mt-1 text-xs font-bold text-on-surface truncate">Learners in {assignedClass}</div>
              <div className="text-[11px] text-on-surface-variant">{boysCount} Boys · {girlsCount} Girls</div>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigateTab('timetable')}
          className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-left shadow-xs hover:border-indigo-400 transition-all cursor-pointer flex items-center gap-3.5"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-700 text-white">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">event_note</span>
          </span>
          <div className="min-w-0">
            <div className="text-2xl font-black font-data-mono text-indigo-950 leading-none">
              {todaySlots.length > 0 ? todaySlots.length : mySlots.length}
            </div>
            <div className="mt-1 text-xs font-bold text-indigo-950">
              {todaySlots.length > 0 ? 'Lessons Today' : 'Weekly Lessons'}
            </div>
            <div className="text-[11px] text-indigo-800">
              {timetableUnavailable ? 'Timetable unavailable' : `${mySlots.length} total weekly slots`}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('attendance-register')}
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-left shadow-xs hover:border-emerald-400 transition-all cursor-pointer flex items-center gap-3.5"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">check_circle</span>
          </span>
          <div className="min-w-0">
            <div className="text-2xl font-black font-data-mono text-emerald-950 leading-none">
              {hasRegisterToday ? `${attendancePct}%` : 'Pending'}
            </div>
            <div className="mt-1 text-xs font-bold text-emerald-950">Attendance (Today)</div>
            <div className="text-[11px] text-emerald-800">
              {hasRegisterToday ? `${presentCount}/${totalInClass} Present` : 'Tap to take roll call'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('assessment-tools')}
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left shadow-xs hover:border-amber-400 transition-all cursor-pointer flex items-center gap-3.5"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-700 text-white">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">assignment_turned_in</span>
          </span>
          <div className="min-w-0">
            <div className="text-2xl font-black font-data-mono text-amber-950 leading-none">{myAssessmentsCount}</div>
            <div className="mt-1 text-xs font-bold text-amber-950">CBC Assessments</div>
            <div className="text-[11px] text-amber-900">
              {mySchemes.length} Schemes · {myLessonPlans.length} Plans
            </div>
          </div>
        </button>
      </div>

      {/* 2-Column Main Row: My Class Overview + Today's Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* My Class Overview with Attendance Donut */}
        <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden flex flex-col">
          <div className="bg-primary px-4 py-2.5 text-white flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">menu_book</span>
              <span>My Class Overview – {assignedClass}</span>
            </h2>
            {canViewSelectedRoster && (
              <span className="text-xs font-semibold text-rose-100">{totalInClass} Learners</span>
            )}
          </div>
          <div className="p-4 sm:p-5 flex-1 grid grid-cols-1 sm:grid-cols-[1.2fr_auto] gap-4 items-center">
            <dl className="divide-y divide-outline-variant/25 text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="font-semibold text-on-surface">Total Learners</dt>
                <dd className="font-bold font-data-mono text-on-surface">{totalInClass}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="font-semibold text-on-surface">Present Today</dt>
                <dd className="font-bold font-data-mono text-emerald-700">
                  {hasRegisterToday ? `${presentCount} (${attendancePct}%)` : 'Not marked'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="font-semibold text-on-surface">Absent Today</dt>
                <dd className="font-bold font-data-mono text-primary">
                  {hasRegisterToday ? `${absentCount} (${100 - attendancePct}%)` : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="font-semibold text-on-surface">On Track (EE / ME)</dt>
                <dd className="font-bold font-data-mono text-emerald-700">{onTrackCount}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="font-semibold text-on-surface">Needs Support (AE / BE)</dt>
                <dd className="font-bold font-data-mono text-amber-800">{needsSupportCount}</dd>
              </div>
            </dl>

            <div className="flex flex-col items-center justify-center">
              <div className="relative h-28 w-28">
                <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="50" cy="50" r="38" fill="none" stroke="#e2e8f0" strokeWidth="11" />
                  {hasRegisterToday && (
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke="#15803d"
                      strokeWidth="11"
                      strokeLinecap="round"
                      strokeDasharray={238.76}
                      strokeDashoffset={238.76 * (1 - attendancePct / 100)}
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-lg font-black font-data-mono text-emerald-800 leading-none">
                    {hasRegisterToday ? `${attendancePct}%` : '—'}
                  </span>
                  <span className="mt-1 text-[11px] font-bold text-emerald-900">
                    {hasRegisterToday ? 'Present' : 'Unmarked'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Today's Activities / My Teaching Schedule */}
        <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="bg-primary px-4 py-2.5 text-white flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">calendar_today</span>
                <span>{todaySlots.length > 0 ? "Today's Activities" : 'My Teaching Schedule'}</span>
              </h2>
              <span className="text-xs font-semibold text-rose-100">
                {todaySlots.length > 0 ? `${todaySlots.length} period(s) today` : 'KICD Curriculum'}
              </span>
            </div>

            <div className="p-4 space-y-2.5">
              {displayedSlots.length > 0 ? (
                displayedSlots.map((s) => {
                  const isToday = String(s.dayOfWeek || '').toUpperCase() === todayWeekday;
                  const statusLabel = !isToday
                    ? String(s.dayOfWeek || 'Scheduled').slice(0, 3)
                    : s.endTime && s.endTime <= nowHHMM
                    ? 'Completed'
                    : s.startTime && s.startTime <= nowHHMM
                    ? 'In Progress'
                    : 'Pending';
                  const pillStyle =
                    statusLabel === 'Completed'
                      ? 'bg-emerald-700 text-white'
                      : statusLabel === 'In Progress'
                      ? 'bg-sky-700 text-white'
                      : 'bg-surface-container text-on-surface border border-outline-variant/40';
                  return (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant/25 bg-surface-container-low px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="rounded-lg bg-primary-fixed px-2 py-1 font-data-mono font-bold text-primary whitespace-nowrap">
                          {s.startTime} – {s.endTime}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-on-surface truncate">
                            {s.learningAreaName || s.label || `Period ${s.periodNumber}`}
                          </p>
                          <p className="text-[11px] text-on-surface-variant truncate">
                            P{s.periodNumber} · {s.roomName || 'Classroom'}
                          </p>
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${pillStyle}`}>
                        {statusLabel}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="py-8 text-center text-on-surface-variant text-xs space-y-1">
                  <span className="material-symbols-outlined text-3xl text-outline" aria-hidden="true">event_busy</span>
                  <p className="font-semibold text-on-surface">No timetable periods scheduled</p>
                  <p className="text-[11px]">
                    {web
                      ? 'Ask the administrator to check your timetable lesson assignments.'
                      : 'Click "Edit Timetable" to assign learning area slots.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="px-4 pb-4 flex items-center justify-between gap-2">
            <span className="text-[11px] text-on-surface-variant">KICD Curriculum Compliant</span>
            <button
              type="button"
              onClick={() => onNavigateTab('timetable')}
              className="ui-button ui-button-primary"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_view_week</span>
              <span>{web ? 'View Full Schedule' : 'Edit Timetable'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3-Column Bottom Row: Quick Links, Latest Notices, Performance Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Quick Links (6-tile grid + planning shortcuts) */}
        <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden flex flex-col">
          <div className="bg-primary px-4 py-2.5 text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">apps</span>
            <h3 className="text-sm font-bold">Quick Links</h3>
          </div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 flex-1">
            {[
              { label: 'Create Lesson Plan', icon: 'post_add', onClick: () => onOpenNewLessonPlan() },
              { label: 'Assessment Tools', icon: 'assignment_turned_in', onClick: () => onNavigateTab('assessment-tools') },
              { label: 'Take Attendance', icon: 'how_to_reg', onClick: () => onNavigateTab('attendance-register') },
              { label: 'Syllabus Coverage', icon: 'fact_check', onClick: () => onNavigateTab('curriculum-tracker') },
              { label: 'Scheme of Work', icon: 'edit_calendar', onClick: () => onOpenNewScheme() },
              { label: 'Occurrence Book', icon: 'event_note', onClick: () => onNavigateTab('occurrence-records') },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="rounded-xl border border-primary/20 bg-primary-fixed hover:bg-primary-fixed-dim p-3 text-center flex flex-col items-center justify-center gap-1.5 text-on-surface transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">{item.icon}</span>
                <span className="text-[11px] font-bold leading-tight">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Latest Notices */}
        <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden flex flex-col">
          <div className="bg-primary px-4 py-2.5 text-white flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">campaign</span>
              <span>Latest Notices</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('announcements')}
              className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary-fixed cursor-pointer"
            >
              View All →
            </button>
          </div>
          <div className="p-4 flex-1 space-y-2.5">
            {notices.length > 0 ? (
              notices.map((notice: any) => {
                const d = notice.createdAt ? new Date(notice.createdAt) : null;
                const day = d && !isNaN(d.getTime()) ? String(d.getDate()).padStart(2, '0') : '—';
                const month = d && !isNaN(d.getTime()) ? d.toLocaleString('en-US', { month: 'short' }) : '';
                return (
                  <div
                    key={notice.id}
                    className="flex items-start gap-3 rounded-xl border border-outline-variant/25 bg-surface-container-low p-2.5 text-xs"
                  >
                    <div className="w-11 shrink-0 rounded-lg bg-primary px-1.5 py-1 text-center text-white">
                      <div className="text-sm font-extrabold leading-none">{day}</div>
                      <div className="text-[10px] uppercase">{month || 'Info'}</div>
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-on-surface line-clamp-1">{notice.title}</p>
                      <p className="text-[11px] text-on-surface-variant line-clamp-2">{notice.content}</p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-xs text-on-surface-variant">
                No school notices published yet.
              </div>
            )}
          </div>
        </div>

        {/* Performance Snapshot */}
        <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden flex flex-col">
          <div className="bg-primary px-4 py-2.5 text-white flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">bar_chart</span>
              <span>Performance Snapshot</span>
            </h3>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-primary">This Term</span>
          </div>
          <div className="p-4 flex-1 space-y-3">
            {areaPerformance.length > 0 ? (
              areaPerformance.map((area) => (
                <div key={area.name} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-on-surface truncate">{area.name}</span>
                    <span className="font-bold font-data-mono text-primary shrink-0">{area.pct}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${area.pct}%` }} />
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-on-surface-variant space-y-2">
                <p>No assessment scores logged yet for this term.</p>
                <button
                  type="button"
                  onClick={() => onOpenUploadMarks()}
                  className="ui-button ui-button-secondary"
                >
                  Upload Marks
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* My Schemes of Work & Lesson Plans Widget */}
      <div className="bg-surface-container-lowest rounded-2xl shadow-xs border border-outline-variant/40 overflow-hidden flex flex-col justify-between">
        <div className="bg-primary px-4 py-2.5 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">assignment</span>
            <h3 className="font-bold text-sm">My Curriculum Work Plans</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('schemes-lesson-plans')}
            className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary-fixed flex items-center gap-1 cursor-pointer"
          >
            <span>View All</span>
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">arrow_forward</span>
          </button>
        </div>
        <div className="p-4 sm:p-5">
          <div className="space-y-3">
            {mySchemes.length > 0 || myLessonPlans.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {mySchemes.slice(0, 2).map((scheme) => (
                  <div
                    key={scheme.id}
                    className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/25 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-on-surface truncate pr-2">{scheme.title}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        scheme.status === 'APPROVED'
                          ? 'bg-success-container text-on-success-container'
                          : scheme.status === 'SUBMITTED'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-surface-container text-outline'
                      }`}>
                        {scheme.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-on-surface-variant flex items-center justify-between">
                      <span>{scheme.entries?.length || 0} Week Entries</span>
                      <span className="font-data-mono">{scheme.id}</span>
                    </div>
                  </div>
                ))}

                {myLessonPlans.slice(0, 2).map((plan) => (
                  <div
                    key={plan.id}
                    className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/25 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-on-surface truncate pr-2">
                        Lesson: {plan.strand}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary-fixed text-on-primary-fixed">
                        {plan.durationMinutes} Mins
                      </span>
                    </div>
                    <div className="text-[11px] text-on-surface-variant flex items-center justify-between">
                      <span>Sub-strand: {plan.subStrand}</span>
                      <span className="font-data-mono">{plan.lessonDate}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-on-surface-variant text-xs space-y-1">
                <span className="material-symbols-outlined text-3xl text-outline" aria-hidden="true">note_add</span>
                <p className="font-semibold text-on-surface">No schemes or lesson plans prepared yet</p>
                <p className="text-[11px]">Click below to create your first CBC syllabus scheme.</p>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-surface-container flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onOpenNewScheme()}
              className="font-bold text-primary hover:underline cursor-pointer"
            >
              + New Scheme
            </button>
            <button
              type="button"
              onClick={() => onOpenNewLessonPlan()}
              className="font-bold text-primary hover:underline cursor-pointer"
            >
              + New Lesson Plan
            </button>
          </div>
        </div>
      </div>


      {canViewSelectedRoster&&<><div id="teacher-class-roster" className="scroll-mt-24" />
      {/* Class Learners Table (Partial Details Only: No Fees, No Financial Invoices) */}
      <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-container pb-3">
          <div>
            <h3 className="font-bold text-base text-on-surface">
              My Class Learner Roster · {assignedClass}
            </h3>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <button
              onClick={downloadRosterPDF}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
              title="Download official Class Learner Roster as PDF"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>Download Roster (PDF)</span>
            </button>
            <span className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-bold">
              {myStudents.length} Active Learners
            </span>
          </div>
        </div>

        {myStudents.length > 0 ? (
          <TeacherLearnerRoster students={myStudents} onGrade={onOpenUploadMarks}
            onProfile={student=>web ? setProfileStudent(student) : onNavigateTab('students-guardians')} />
        ) : (
          <div className="py-12 text-center text-on-surface-variant text-xs space-y-2">
            <span className="material-symbols-outlined text-4xl text-outline">group_off</span>
            <p className="font-bold text-sm text-on-surface">No learners found in this stream</p>
            <p className="text-xs text-outline">All learners must be registered under your assigned stream.</p>
          </div>
        )}
      </div>

      </>}

      <Suspense fallback={<p role="status">Opening profile…</p>}>{web && profileStudent && <LearnerProfileModal isOpen={Boolean(profileStudent)} student={profileStudent} onClose={()=>setProfileStudent(null)} onGradeStudent={onOpenUploadMarks} />}
      {/* Edit Profile Modal */}
      <TeacherGeofenceClockInCard teacherName={teacherName} compact={true} />

      {isEditProfileOpen && <EditTeacherProfileModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        teacherProfile={teacherProfile}
        onProfileUpdated={(updated) => {
          if (updated?.updated) {
            setTeacherProfile((previous: any) => ({ ...previous, ...updated }));
            setProfileUpdateMessage('Profile updated successfully.');
            window.setTimeout(() => setProfileUpdateMessage(''), 3000);
          }
        }}
      />}</Suspense>
    </div>
  );
};
