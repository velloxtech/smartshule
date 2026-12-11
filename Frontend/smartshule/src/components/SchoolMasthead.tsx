import React from 'react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { getRoleDisplayName } from '../utils/rbac';

/** School identity shared by the four portal workspaces. Account actions stay in Header. */
export function SchoolMasthead() {
  const { user, activeViewMode, isStaffWithChildren } = useAuth();
  const role = isStaffWithChildren && activeViewMode === 'PARENT' ? UserRole.PARENT : user?.role;
  const parent = role === UserRole.PARENT || role === UserRole.GUARDIAN;
  const teacher = role === UserRole.TEACHER || role === UserRole.CURRICULUM_TEACHER;
  const title = parent ? 'Parents Portal' : teacher ? 'Teachers Portal' : role === UserRole.SUPER_ADMIN ? 'Superadmin Portal' : 'School Management System';
  return (
    <div className="school-masthead no-print">
      <div className="school-masthead-identity">
        <img src="/logo.png" alt="School crest" />
        <div>
          <div className="school-masthead-name">{user?.schoolName || 'Grace Seeds School'}</div>
          <p>The future begins here.</p>
        </div>
      </div>
      <div className="school-masthead-portal">
        <span className="material-symbols-outlined" aria-hidden="true">{parent ? 'family_restroom' : teacher ? 'co_present' : 'school'}</span>
        <span>{title}</span>
      </div>
      <div className="school-masthead-user">
        <span className="school-masthead-avatar material-symbols-outlined" aria-hidden="true">person</span>
        <div><strong>{user?.fullName || user?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'School account'}</strong><span>{parent ? 'Parent / Guardian' : getRoleDisplayName(role)}</span></div>
      </div>
    </div>
  );
}
