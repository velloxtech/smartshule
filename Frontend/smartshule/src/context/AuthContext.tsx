import {safeStorage} from '../utils/safeStorage';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthUser, UserRole } from '../types';
import { apiService, setAuthToken, setApiPortalView, captureApiRequestScope } from '../services/api';
import { biometricService } from '../services/biometricService';

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  activeViewMode: 'STAFF' | 'TEACHER' | 'PARENT' | 'CURRICULUM_TEACHER';
  setActiveViewMode: (mode: 'STAFF' | 'TEACHER' | 'PARENT' | 'CURRICULUM_TEACHER') => void;
  isStaffWithChildren: boolean;
  enrolledChildrenCount: number;
  login: (email: string, password: string) => Promise<boolean>;
  loginWithBiometrics: (identifier?: string) => Promise<boolean>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateUser: (updated: Partial<AuthUser>) => void;
  error: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(()=>safeStorage.getItem('smartshule_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeViewMode, setActiveViewModeState] = useState<'STAFF' | 'TEACHER' | 'PARENT' | 'CURRICULUM_TEACHER'>('STAFF');

  const isStaffRole = user?.role && ![UserRole.PARENT, UserRole.GUARDIAN, UserRole.STUDENT].includes(user.role);
  // Only staff/teachers who the system has explicitly recognised as having an admitted/enrolled child in the school
  const hasEnrolledChildren = Boolean(
    user?.hasEnrolledChildren ||
    (user?.enrolledChildIds && user.enrolledChildIds.length > 0)
  );
  const isStaffWithChildren = Boolean(isStaffRole && hasEnrolledChildren);
  const hasCurriculumRole = user?.additionalRoles?.includes(UserRole.CURRICULUM_TEACHER) || user?.role === UserRole.CURRICULUM_TEACHER;
  const hasTeacherWorkspace = user?.role === UserRole.HEAD_TEACHER;

  const enrolledChildrenCount = user?.enrolledChildIds?.length || (hasEnrolledChildren ? 1 : 0);

  // If the active view was set to PARENT but this user is not recognized as having children, revert to STAFF
  useEffect(() => {
    if (!isStaffWithChildren && activeViewMode === 'PARENT') {
      setActiveViewModeState('STAFF');
      setApiPortalView('STAFF');
    }
  }, [isStaffWithChildren, activeViewMode]);

  useEffect(() => {
    if (!hasCurriculumRole && activeViewMode === 'CURRICULUM_TEACHER') {
      setActiveViewModeState('STAFF');
      setApiPortalView('STAFF');
    }
  }, [hasCurriculumRole, activeViewMode]);

  useEffect(() => {
    if (!hasTeacherWorkspace && activeViewMode === 'TEACHER') {
      setActiveViewModeState('STAFF');
      setApiPortalView('STAFF');
    }
  }, [hasTeacherWorkspace, activeViewMode]);

  const setActiveViewMode = (mode: 'STAFF' | 'TEACHER' | 'PARENT' | 'CURRICULUM_TEACHER') => {
    const next = mode === 'PARENT' ? (isStaffWithChildren ? 'PARENT' : 'STAFF')
      : mode === 'TEACHER' ? (hasTeacherWorkspace ? 'TEACHER' : 'STAFF')
      : mode === 'CURRICULUM_TEACHER' ? (hasCurriculumRole ? 'CURRICULUM_TEACHER' : 'STAFF') : 'STAFF';
    setApiPortalView(next);
    setActiveViewModeState(next);
  };

  useEffect(() => {
    const expireSession = () => {
      setUser(null);
      setToken(null);
      setApiPortalView('STAFF');
      setActiveViewModeState('STAFF');
      setError('Your session has expired. Please sign in again.');
    };
    window.addEventListener('smartshule:session-expired', expireSession);
    return () => window.removeEventListener('smartshule:session-expired', expireSession);
  }, []);

  const hydrateTeacherPhoto = async (account: AuthUser): Promise<AuthUser> => {
    const teacherRoles = [UserRole.TEACHER, UserRole.CURRICULUM_TEACHER, UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER];
    if (!teacherRoles.includes(account.role)) return account;
    try {
      const profile = await apiService.getMyTeacherProfile();
      const profilePhotoUrl = profile.data?.profilePhotoUrl;
      return profilePhotoUrl ? { ...account, profilePhotoUrl } : account;
    } catch {
      return account;
    }
  };

  const refreshProfile = async () => {
    const isCurrentScope = captureApiRequestScope();
    try {
      const res = await apiService.getProfile();
      if (!isCurrentScope()) return;
      if (res.success && res.data) {
        setUser(await hydrateTeacherPhoto(res.data));
      }
    } catch {
      if (!isCurrentScope()) return;
      // If token expired or invalid, clear auth
      setUser(null);
      setAuthToken(null);
      setToken(null);
    }
  };

  useEffect(() => {
    async function initAuth() {
      setIsLoading(true);
      try{
      setApiPortalView('STAFF');
      const savedToken = safeStorage.getItem('smartshule_token');
      if (savedToken) {
        setAuthToken(savedToken);
        setToken(savedToken);
        await refreshProfile();
      } else {
        setUser(null);
        setToken(null);
      }
      }catch{setError('Could not restore your session. Please sign in again.');}
      finally{setIsLoading(false);}
    }

    initAuth();
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    setAuthToken(null);
    setUser(null);
    setToken(null);
    setApiPortalView('STAFF');
    setActiveViewModeState('STAFF');
    try {
      const res = await apiService.login(email, password);
      if (res.success && res.data) {
        setUser(await hydrateTeacherPhoto(res.data.user));
        setToken(res.data.accessToken);
        setIsLoading(false);
        return true;
      }
      setError(res.message || 'Login failed');
      setIsLoading(false);
      return false;
    } catch (err: any) {
      setError(err.message || 'Network error during login');
      setIsLoading(false);
      return false;
    }
  };


  const loginWithBiometrics = async (identifier?: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    setAuthToken(null);
    setUser(null);
    setToken(null);
    setApiPortalView('STAFF');
    setActiveViewModeState('STAFF');
    try {
      const res = await biometricService.loginWithBiometrics(identifier);
      if (res.success && res.data) {
        // Biometric login returns the same account payload as password login,
        // but older/authenticator responses may not include teacher profile
        // fields. Reload the persisted teacher profile before rendering so a
        // profile photo survives every login method.
        setUser(await hydrateTeacherPhoto(res.data.user));
        setToken(res.data.accessToken);
        setIsLoading(false);
        return true;
      }
      setError(res.error || 'Biometric authentication was not completed.');
      setIsLoading(false);
      return false;
    } catch (err: any) {
      setError(err.message || 'Error during biometric authentication');
      setIsLoading(false);
      return false;
    }
  };

  const logout = () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setApiPortalView('STAFF');
    setActiveViewModeState('STAFF');
  };

  const updateUser = (updated: Partial<AuthUser>) => {
    setUser((prev) => (prev ? { ...prev, ...updated } : null));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user,
        activeViewMode,
        setActiveViewMode,
        isStaffWithChildren,
        enrolledChildrenCount,
        login,
        loginWithBiometrics,
        logout,
        refreshProfile,
        updateUser,
        error,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
