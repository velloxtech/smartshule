import {ResponsiveTable} from '../common/ResponsiveData';
import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Student, Teacher } from '../../types';
import { resolveGradeName } from '../../utils/formatters';
import { hasPrimaryContact } from '../../utils/learnerDirectory';
import { StationeryRequirementsModal } from '../modals/StationeryRequirementsModal';

interface AdmissionsDashboardViewProps {
  students: Student[];
  teachers: Teacher[];
  onOpenAdmitModal: () => void;
  onOpenOnboardTeacher: () => void;
  onNavigateTab: (tabId: any) => void;
}

export const AdmissionsDashboardView: React.FC<AdmissionsDashboardViewProps> = ({
  students,
  teachers,
  onOpenAdmitModal,
  onOpenOnboardTeacher,
  onNavigateTab,
}) => {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [isRequirementsOpen, setIsRequirementsOpen] = useState(false);

  const totalLearners = students.length;
  const boysCount = students.filter((s) => ['MALE', 'Boy'].includes(s.gender)).length;
  const girlsCount = students.filter((s) => ['FEMALE', 'Girl'].includes(s.gender)).length;
  const contactsRecorded = students.filter(hasPrimaryContact).length;
  const learnerName = (student: Student) => student.name?.trim() || [student.firstName, student.middleName, student.lastName].filter(Boolean).join(' ').trim() || 'Name not recorded';

  const filteredStudents = students.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      learnerName(s).toLowerCase().includes(q) ||
      s.admNo?.toLowerCase().includes(q) ||
      s.firstName?.toLowerCase().includes(q) ||
      s.lastName?.toLowerCase().includes(q) ||
      s.admissionNumber?.toLowerCase().includes(q) ||
      s.guardianPhone?.toLowerCase().includes(q) ||
      s.guardianName?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Admissions Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary-container via-primary to-maroon-light p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-white/20 text-white border border-white/30">
                Registrar & Admissions Desk
              </span>
              <span className="flex items-center gap-1 text-xs text-on-primary font-medium">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse"></span>
                Intake Portal Live
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Learner Admissions & Staff Onboarding Command
            </h1>
            <p className="mt-1 text-sm text-on-primary max-w-xl">
              Processing student enrollments, guardian records verification, classroom stream allocations, and teacher onboarding.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => setIsRequirementsOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs shadow-md flex items-center gap-2 transition-all cursor-pointer border border-white/30"
            >
              <span className="material-symbols-outlined text-[18px]">menu_book</span>
              <span>2027 Requirements List</span>
            </button>
            <button
              onClick={onOpenAdmitModal}
              className="px-4 py-2.5 rounded-xl bg-white text-on-primary-fixed font-bold text-xs hover:bg-white/95 shadow-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">person_add</span>
              <span>Admit New Learner</span>
            </button>
            <button
              onClick={onOpenOnboardTeacher}
              className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white font-bold text-xs shadow-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">badge</span>
              <span>Onboard Teacher</span>
            </button>
          </div>
        </div>
      </div>

      {/* Intake & Demographics Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="text-xs font-bold uppercase tracking-wider">Total Enrolled Learners</span>
            <span className="material-symbols-outlined text-primary text-[20px]">school</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-on-surface">{totalLearners}</div>
            <div className="text-[11px] text-primary font-semibold mt-1">
              Learners in the current school directory
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="text-xs font-bold uppercase tracking-wider">Gender Ratio</span>
            <span className="material-symbols-outlined text-primary text-[20px]">wc</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-on-surface">
              {boysCount}B : {girlsCount}G
            </div>
            <div className="text-[11px] text-on-surface-variant mt-1">
              {totalLearners > 0 ? `${Math.round((boysCount / totalLearners) * 100)}% Boys · ${Math.round((girlsCount / totalLearners) * 100)}% Girls` : 'No learners yet'}
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="text-xs font-bold uppercase tracking-wider">Primary Contacts Recorded</span>
            <span className="material-symbols-outlined text-primary text-[20px]">contact_phone</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-emerald-700">{contactsRecorded}</div>
            <div className="text-[11px] text-on-surface-variant mt-1">
              With a contact phone number
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="text-xs font-bold uppercase tracking-wider">Teaching Staff Roster</span>
            <span className="material-symbols-outlined text-primary text-[20px]">badge</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-on-surface">{teachers.length}</div>
            <div className="text-[11px] text-emerald-700 font-semibold mt-1">
              Teaching staff in the school directory
            </div>
          </div>
        </div>
      </div>

      {/* Recent Admissions Directory */}
      <div className="p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-on-surface">Recent Student Admissions</h2>
            <p className="text-xs text-on-surface-variant">
              Complete records of newly registered CBE learners and guardian contact points.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-[18px]">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search learner, admission # or contact..."
              aria-label="Search admissions by learner, admission number or guardian"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-outline-variant/50 text-xs focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="py-12 text-center text-xs text-on-surface-variant flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-outline text-[36px]">group_off</span>
            <span className="font-semibold text-sm text-on-surface">No Students Found</span>
            <span>Click &ldquo;Admit New Learner&rdquo; to process your first student intake.</span>
          </div>
        ) : (
          <ResponsiveTable className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-container-low text-on-surface-variant uppercase text-[10px] font-bold border-b border-outline-variant/30">
                <tr>
                  <th className="py-3 px-4">Adm #</th>
                  <th className="py-3 px-4">Learner Name</th>
                  <th className="py-3 px-4">Gender</th>
                  <th className="py-3 px-4">Grade & Stream</th>
                  <th className="py-3 px-4">Guardian Contact</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20">
                {filteredStudents.slice(0, 8).map((student) => (
                  <tr key={student.id} className="hover:bg-surface-container-lowest transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-on-primary-fixed">
                      {student.admissionNumber || student.admNo || 'Not recorded'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-on-surface">
                      {learnerName(student)}
                    </td>
                    <td className="py-3 px-4 text-on-surface-variant">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        ['MALE', 'Boy'].includes(student.gender) ? 'bg-blue-50 text-blue-800' : ['FEMALE', 'Girl'].includes(student.gender) ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {['MALE', 'Boy'].includes(student.gender) ? 'Boy' : ['FEMALE', 'Girl'].includes(student.gender) ? 'Girl' : 'Not recorded'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-on-surface font-medium">
                      {resolveGradeName(student.gradeLevel || student.grade)}
                      {student.stream && <span className="mt-1 block text-[11px] font-normal text-on-surface-variant">{student.stream}</span>}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-on-surface font-semibold">{student.guardianName && !['--', 'N/A'].includes(student.guardianName) ? student.guardianName : 'Contact not recorded'}</div>
                      <div className="text-on-surface-variant text-[11px]">{hasPrimaryContact(student) ? student.guardianPhone : 'No phone recorded'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${student.status?.toUpperCase() === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`} >
                        {student.status || 'Not recorded'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>

      {/* Admissions Quick Actions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          onClick={() => onNavigateTab('students-guardians')}
          className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 hover:border-primary hover:shadow-sm transition-all cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-xl bg-primary-fixed text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[26px]">badge</span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-on-surface">Learners & Guardians</h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Full student demographic and guardian directory
            </p>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('teachers-staff')}
          className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 hover:border-primary hover:shadow-sm transition-all cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-xl bg-primary-fixed text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[26px]">person_pin</span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-on-surface">Teachers & Staff Roster</h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Manage teacher assignments & employee credentials
            </p>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('classes-streams')}
          className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 hover:border-primary hover:shadow-sm transition-all cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-xl bg-primary-fixed text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[26px]">meeting_room</span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-on-surface">Classes & Streams</h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Stream capacity and classroom allocations
            </p>
          </div>
        </div>
      </div>

      {/* Grace Seeds Stationery & Booklist Requirements Modal */}
      <StationeryRequirementsModal
        isOpen={isRequirementsOpen}
        onClose={() => setIsRequirementsOpen(false)}
      />
    </div>
  );
};
