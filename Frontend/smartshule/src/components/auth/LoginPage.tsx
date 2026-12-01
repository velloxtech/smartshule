import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { detectDeviceCapabilities, DeviceCapabilities } from '../../services/deviceCapabilityDetector';
import { apiService } from '../../services/api';

interface LoginPageProps {
  onSuccess: () => void;
  onNavigateLanding: () => void;
  onOpenLegalModal?: (tab: 'terms' | 'privacy' | 'cookies' | 'child_protection') => void;
  initialResetToken?: string;
  initialResetEmail?: string;
}

type AuthMode = 'login' | 'forgot_request' | 'forgot_verify' | 'initial_setup';

export const LoginPage: React.FC<LoginPageProps> = ({
  onSuccess,
  onNavigateLanding,
  onOpenLegalModal,
  initialResetToken,
  initialResetEmail,
}) => {
  const { login, loginWithBiometrics, isLoading, error: authError } = useAuth();
  const [authMode, setAuthMode] = useState<AuthMode>('login');

  // Sign-in state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  // Intelligent Biometric Device & Capability State
  const [capabilities, setCapabilities] = useState<DeviceCapabilities | null>(null);
  const [bioLoading, setBioLoading] = useState<boolean>(false);
  const [bioError, setBioError] = useState<string | null>(null);


  // Initial admin setup state (only used if zero admins exist in database)
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const checkStatus = async () => {
      try {
        const res = await apiService.getSetupStatus();
        if (isMounted && res.success && res.data) {
          if (!res.data.hasAdmin) {
            setAuthMode('initial_setup');
          }
        }
      } catch {
        // fallback
      }
    };
    checkStatus();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const tokenFromUrl = initialResetToken || searchParams.get('token') || searchParams.get('resetCode');
      const emailFromUrl = initialResetEmail || searchParams.get('email');

      if (tokenFromUrl) {
        setResetCode(tokenFromUrl);
        if (emailFromUrl) setForgotEmail(emailFromUrl);
        setAuthMode('forgot_verify');
        setForgotSuccess('Secure password reset link verified. Please enter your new password below.');
      }
    } catch {
      // safe fallback
    }
  }, [initialResetToken, initialResetEmail]);


  // Detect device capabilities on component mount
  useEffect(() => {
    let isMounted = true;
    detectDeviceCapabilities()
      .then((caps) => {
        if (isMounted) setCapabilities(caps);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const handleBiometricLogin = async () => {
    setLocalError(null);
    setBioError(null);
    setBioLoading(true);
    try {
      const ok = await loginWithBiometrics(email.trim() || undefined);
      if (ok) {
        onSuccess();
      } else {
        setBioError(authError || 'Biometric prompt was canceled or not recognized.');
      }
    } catch (err: any) {
      setBioError(err.message || 'Biometric authentication failed.');
    } finally {
      setBioLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!email.trim() || !password) {
      setLocalError('Please provide both your registered email/phone and password.');
      return;
    }

    const ok = await login(email.trim(), password);
    if (ok) {
      onSuccess();
    }
  };

  const handleInitialAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    if (!regFirstName.trim() || !regLastName.trim()) {
      setRegError('Please provide both first name and last name.');
      return;
    }
    if (!regEmail.trim() && !regPhone.trim()) {
      setRegError('Please provide an email address or mobile phone number.');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('Password must be at least 6 characters long.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('Passwords do not match.');
      return;
    }
    if (!agreeToTerms) {
      setRegError('Please confirm your agreement to the Terms & Conditions and Data Protection Notice.');
      return;
    }

    setRegLoading(true);
    try {
      const res = await apiService.register({
        firstName: regFirstName.trim(),
        lastName: regLastName.trim(),
        email: regEmail.trim() || undefined,
        phone: regPhone.trim() || undefined,
        password: regPassword,
        role: 'SUPER_ADMIN',
      });

      if (res.success) {
        setRegSuccess('Primary administrator account established! Signing into portal...');
        const cred = regEmail.trim() || regPhone.trim();
        const ok = await login(cred, regPassword);
        if (ok) {
          onSuccess();
        } else {
          setAuthMode('login');
          setEmail(cred);
        }
      }
    } catch (err: any) {
      setRegError(err.message || 'Failed to initialize administrator account.');
    } finally {
      setRegLoading(false);
    }
  };

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotSuccess(null);

    if (!forgotEmail.trim()) {
      setForgotError('Please enter your registered email address or phone number.');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await apiService.forgotPassword(forgotEmail.trim());
      if (res.success) {
        setForgotSuccess(
          res.message ||
            'A 6-digit verification code has been dispatched to your email / SMS. Please check your messages.'
        );
        setAuthMode('forgot_verify');
      }
    } catch (err: any) {
      setForgotError(err.message || 'Failed to request password reset code.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotSuccess(null);

    if (!resetCode.trim() || resetCode.trim().length < 4) {
      setForgotError('Please enter the verification code sent to your email or phone.');
      return;
    }

    if (newResetPassword.length < 6) {
      setForgotError('New password must be at least 6 characters long.');
      return;
    }

    if (newResetPassword !== confirmResetPassword) {
      setForgotError('New password and confirmation do not match.');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await apiService.resetPassword({
        email: forgotEmail.trim(),
        resetCode: resetCode.trim(),
        token: resetCode.trim(),
        newPassword: newResetPassword.trim(),
      });

      if (res.success) {
        setForgotSuccess('Your password has been successfully reset! You can now sign in.');
        setEmail(forgotEmail.trim());
        setPassword(newResetPassword.trim());
        try {
          if (typeof window !== 'undefined' && window.location.search) {
            window.history.replaceState(null, '', window.location.pathname);
          }
        } catch {
          // ignore
        }
        setTimeout(() => {
          setAuthMode('login');
          setResetCode('');
          setNewResetPassword('');
          setConfirmResetPassword('');
        }, 1500);
      }
    } catch (err: any) {
      setForgotError(err.message || 'Invalid or expired verification code. Please try again.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#30030b] via-[#520918] to-[#1e0207] flex flex-col justify-between text-on-surface">
      {/* Top Institutional Header */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-4 flex-wrap">
        <button
          type="button"
          onClick={onNavigateLanding}
          className="flex items-center gap-3 text-white hover:opacity-95 transition-opacity cursor-pointer group"
        >
          <img
            src="/logo.png"
            alt="Grace Seeds School Logo"
            className="w-11 h-11 rounded-2xl object-cover shadow-lg border border-white/20 shrink-0 group-hover:scale-105 transition-transform"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
              const fallback = (e.target as HTMLElement).nextElementSibling;
              if (fallback) (fallback as HTMLElement).style.display = 'flex';
            }}
          />
          <div className="w-11 h-11 rounded-2xl bg-surface-container-lowest text-primary hidden items-center justify-center font-bold shadow-lg shrink-0">
            <span className="material-symbols-outlined text-[26px]">school</span>
          </div>
          <div className="text-left">
            <div className="font-bold text-base sm:text-lg tracking-tight text-white">
              <span>Grace Seeds School</span>
            </div>
            <p className="text-xs text-rose-100 mt-0.5">School portal</p>
          </div>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onNavigateLanding}
            className="flex items-center gap-1.5 text-xs font-bold text-rose-100 hover:text-white bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl transition-all cursor-pointer backdrop-blur-md border border-white/10 shadow-xs"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span>School website</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className={`w-full ${authMode === 'initial_setup' ? 'max-w-xl' : 'max-w-md'} bg-white rounded-3xl shadow-2xl overflow-hidden border border-white/20`}>
          <div className="p-6 sm:p-8">
            <div>
              {/* Form Header */}
              <div className="mb-6">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {authMode === 'login' && 'Sign in'}
                  {authMode === 'forgot_request' && 'Password Recovery'}
                  {authMode === 'forgot_verify' && 'Reset password'}
                  {authMode === 'initial_setup' && 'Primary Administrator Setup'}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {authMode === 'login' &&
                    'Welcome back to your school portal.'}
                  {authMode === 'forgot_request' &&
                    'Provide your registered phone number or email to receive a password reset code.'}
                  {authMode === 'forgot_verify' &&
                    'Enter the verification code dispatched to you and set your new password.'}
                  {authMode === 'initial_setup' &&
                    'Create the first administrator account for your school.'}
                </p>
              </div>

              {/* Feedback Alerts */}
              {authMode === 'login' && (localError || authError) && (
                <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2 animate-in fade-in">
                  <span className="material-symbols-outlined text-[18px] shrink-0 text-red-600">error</span>
                  <span>{localError || authError}</span>
                </div>
              )}

              {authMode !== 'login' && forgotError && (
                <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2 animate-in fade-in">
                  <span className="material-symbols-outlined text-[18px] shrink-0 text-red-600">error</span>
                  <span>{forgotError}</span>
                </div>
              )}

              {forgotSuccess && (
                <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
                  <span className="material-symbols-outlined text-[18px] shrink-0 text-emerald-600">check_circle</span>
                  <span>{forgotSuccess}</span>
                </div>
              )}

            {/* 1. SIGN IN VIEW */}
            {authMode === 'login' && (
              <>
                
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="login-identifier" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Phone number or email
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 material-symbols-outlined text-[18px]">
                        contact_phone
                      </span>
                      <input
                        type="text"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        id="login-identifier"
                        autoComplete="username"
                        placeholder="Phone number or email"
                        className="w-full pl-10 pr-4 py-2.5 bg-surface border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-primary focus:bg-surface focus:ring-1 focus:ring-primary transition-all font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotEmail(email);
                          setForgotError(null);
                          setForgotSuccess(null);
                          setAuthMode('forgot_request');
                        }}
                        className="text-xs text-primary font-bold cursor-pointer hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 material-symbols-outlined text-[18px]">
                        key
                      </span>
                      <input
                        id="login-password"
                        autoComplete="current-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password..."
                        className="w-full pl-10 pr-11 py-2.5 bg-surface border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-primary focus:bg-surface focus:ring-1 focus:ring-primary transition-all font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-600 cursor-pointer p-1"
                        aria-label="Toggle password visibility"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showPassword ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 bg-primary hover:bg-primary-container text-white font-bold rounded-xl text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {isLoading ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                          <span>Signing in…</span>
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-[18px]">login</span>
                          <span>Sign in</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
                {capabilities?.isWebAuthnSupported && (
                  <div className="mt-4">
                    <button
                      type="button"
                      disabled={isLoading || bioLoading}
                      onClick={handleBiometricLogin}
                      className="w-full py-3 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{capabilities.iconName}</span>
                      {bioLoading ? 'Verifying…' : 'Sign in with a passkey'}
                    </button>
                    {bioError && <p role="alert" className="mt-2 text-sm text-red-700">{bioError}</p>}
                  </div>
                )}
              </>
              )}

              {/* 2. FORGOT PASSWORD - REQUEST CODE */}
              {authMode === 'forgot_request' && (
                <form onSubmit={handleRequestResetCode} className="space-y-4 animate-in fade-in">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Registered Email or Mobile Phone
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 material-symbols-outlined text-[18px]">
                        contact_phone
                      </span>
                      <input
                        type="text"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="e.g. 0712345678 or user@graceseeds.ac.ke"
                        className="w-full pl-10 pr-4 py-2.5 bg-surface border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-primary focus:bg-surface"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full py-3 bg-primary hover:bg-primary-container text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {forgotLoading ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                          <span>Dispatching Code...</span>
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-[18px]">send</span>
                          <span>Send 6-Digit Verification Code</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setForgotError(null);
                        setForgotSuccess(null);
                        setAuthMode('login');
                      }}
                      disabled={forgotLoading}
                      className="w-full py-2.5 bg-surface-container-low hover:bg-surface-container text-slate-700 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                      <span>Return to Sign In</span>
                    </button>
                  </div>
                </form>
              )}

              {/* 3. FORGOT PASSWORD - VERIFY CODE & RESET */}
              {authMode === 'forgot_verify' && (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-4 animate-in fade-in">
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-800">
                      <span className="material-symbols-outlined text-[16px]">pin</span>
                      <span>Verification Code Sent</span>
                    </div>
                    <p className="text-[11px] text-amber-800">
                      Enter the code dispatched to <strong className="font-mono">{forgotEmail}</strong>. Valid for 15 minutes.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      6-Digit Verification Code
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 material-symbols-outlined text-[18px]">
                        pin
                      </span>
                      <input
                        type="text"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value.trim())}
                        placeholder="e.g. 123456"
                        className="w-full pl-10 pr-4 py-2.5 bg-surface border border-slate-200 rounded-xl text-sm font-mono text-center tracking-widest text-slate-900 focus:outline-primary focus:bg-surface font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 material-symbols-outlined text-[18px]">
                        lock
                      </span>
                      <input
                        type={showResetPass ? 'text' : 'password'}
                        required
                        value={newResetPassword}
                        onChange={(e) => setNewResetPassword(e.target.value)}
                        placeholder="Minimum 6 characters..."
                        className="w-full pl-10 pr-11 py-2.5 bg-surface border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-primary focus:bg-surface"
                      />
                      <button aria-label={showResetPass ? 'Hide password' : 'Show password'} title={showResetPass ? 'Hide password' : 'Show password'}
                        type="button"
                        onClick={() => setShowResetPass(!showResetPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-600 cursor-pointer p-1"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showResetPass ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 material-symbols-outlined text-[18px]">
                        lock_reset
                      </span>
                      <input
                        type={showResetPass ? 'text' : 'password'}
                        required
                        value={confirmResetPassword}
                        onChange={(e) => setConfirmResetPassword(e.target.value)}
                        placeholder="Confirm password..."
                        className="w-full pl-10 pr-4 py-2.5 bg-surface border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-primary focus:bg-surface"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full py-3 bg-primary hover:bg-primary-container text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {forgotLoading ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                          <span>Updating Password...</span>
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-[18px]">check_circle</span>
                          <span>Set New Password & Sign In</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <button
                        type="button"
                        onClick={() => setAuthMode('forgot_request')}
                        className="text-primary font-bold hover:underline cursor-pointer"
                      >
                        Resend Code
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotError(null);
                          setForgotSuccess(null);
                          setAuthMode('login');
                        }}
                        className="text-slate-600 hover:text-slate-900 font-bold cursor-pointer"
                      >
                        Return to Sign In
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* 4. FIRST-TIME ADMIN PROVISIONING (ONLY WHEN ZERO ADMINS EXIST) */}
              {authMode === 'initial_setup' && (
                <form onSubmit={handleInitialAdminSetup} className="space-y-3.5 animate-in fade-in">
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-800">
                      <span className="material-symbols-outlined text-[18px]">admin_panel_settings</span>
                      <span>Initial System Installation</span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      No administrative account currently exists in the database. Please initialize the primary Super Administrator to manage the school.
                    </p>
                  </div>

                  {regError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px] text-red-600">error</span>
                      <span>{regError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        First Name
                      </label>
                      <input
                        type="text"
                        required
                        value={regFirstName}
                        onChange={(e) => setRegFirstName(e.target.value)}
                        placeholder="e.g. Director"
                        className="w-full px-3 py-2 bg-surface border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Last Name
                      </label>
                      <input
                        type="text"
                        required
                        value={regLastName}
                        onChange={(e) => setRegLastName(e.target.value)}
                        placeholder="e.g. Principal"
                        className="w-full px-3 py-2 bg-surface border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-primary"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Administrator Email
                    </label>
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="e.g. admin@graceseeds.ac.ke"
                      className="w-full px-3 py-2 bg-surface border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Mobile Phone
                    </label>
                    <input
                      type="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="e.g. 0712345678"
                      className="w-full px-3 py-2 bg-surface border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-primary"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 6 chars"
                        className="w-full px-3 py-2 bg-surface border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Confirm
                      </label>
                      <input
                        type="password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full px-3 py-2 bg-surface border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-primary"
                      />
                    </div>
                  </div>

                  <div className="flex items-start gap-2 pt-1 bg-surface p-2.5 rounded-xl border border-slate-200">
                    <input
                      id="agreeTermsSetup"
                      type="checkbox"
                      checked={agreeToTerms}
                      onChange={(e) => setAgreeToTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded text-primary focus:ring-primary cursor-pointer shrink-0"
                    />
                    <label htmlFor="agreeTermsSetup" className="text-[11px] text-slate-700 leading-snug cursor-pointer">
                      I agree to the Terms & Conditions and acknowledge data processing in compliance with the Kenya Data Protection Act, 2019.
                    </label>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={regLoading}
                      className="w-full py-2.5 bg-primary hover:bg-primary-container text-white font-bold rounded-xl text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {regLoading ? 'Initializing Administrator...' : 'Initialize Super Administrator Account'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <p className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600">
              Need an account or help signing in?{' '}
              <a href="tel:+254745436312" className="font-semibold text-primary hover:underline">Contact the school</a>
            </p>
          </div>
        </div>
      </main>

      {/* Institutional Footer */}
      <footer className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 text-center text-xs text-rose-200/80 flex flex-col items-center justify-center gap-2.5">
        <div className="flex items-center flex-wrap justify-center gap-x-4 gap-y-1.5 text-[11px] text-rose-200">
          <button
            type="button"
            onClick={() => onOpenLegalModal?.('terms')}
            className="hover:text-white underline cursor-pointer"
          >
            Terms
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => onOpenLegalModal?.('privacy')}
            className="hover:text-white underline cursor-pointer"
          >
            Privacy
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => onOpenLegalModal?.('cookies')}
            className="hover:text-white underline cursor-pointer"
          >
            Cookies
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => onOpenLegalModal?.('child_protection')}
            className="hover:text-white underline cursor-pointer"
          >
            Child protection
          </button>
        </div>

        <p className="text-[11px] text-rose-100">Grace Seeds School · Powered by Vellox Tech</p>
      </footer>
    </div>
  );
};
