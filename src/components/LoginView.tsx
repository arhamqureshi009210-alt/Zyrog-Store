import React, { useState } from 'react';
import {
  Lock,
  User,
  Mail,
  Shield,
  KeyRound,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  LogIn,
  UserPlus,
  ShieldCheck,
} from 'lucide-react';
import { authApi, AuthUser } from '../api/auth';
import { signInWithGooglePopup, clearGoogleAuthSession } from '../firebase/auth';
import { ZyrogLogo } from './ZyrogLogo';

interface LoginViewProps {
  needsInitialSetup: boolean;
  onLoginSuccess: (user: AuthUser) => void;
  onBackToStore?: () => void;
  businessName?: string;
}

export const LoginView: React.FC<LoginViewProps> = ({
  needsInitialSetup,
  onLoginSuccess,
  onBackToStore,
}) => {
  const isSetupMode = needsInitialSetup;
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isForcingPasswordChange, setIsForcingPasswordChange] = useState(false);
  const [pendingUser, setPendingUser] = useState<AuthUser | null>(null);
  const [changePasswordForm, setChangePasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });

  // Always start empty — never prefill credentials in client state
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setIsGoogleLoading(true);
    try {
      const googleRes = await signInWithGooglePopup();
      const loginRes = await authApi.googleCustomerLogin(googleRes.idToken);
      onLoginSuccess(loginRes.user);
    } catch (err: any) {
      await clearGoogleAuthSession();
      const msg = err?.message || 'Google Sign-In failed.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMessage('Google Sign-In popup was closed before completing authentication.');
      } else if (msg.includes('popup-blocked')) {
        setErrorMessage('Sign-In popup was blocked by your browser. Please allow popups and try again.');
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (changePasswordForm.newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }

    if (changePasswordForm.newPassword !== changePasswordForm.confirmPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authApi.changePassword({
        newPassword: changePasswordForm.newPassword,
        confirmPassword: changePasswordForm.confirmPassword,
      });

      const updatedUser: AuthUser = res.user || {
        ...pendingUser!,
        mustChangePassword: false,
      };

      onLoginSuccess(updatedUser);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update password.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      if (isSetupMode) {
        if (!formData.fullName.trim()) throw new Error('Full Name is required.');
        if (!formData.email.trim() || !formData.email.includes('@')) {
          throw new Error('A valid email address is required.');
        }
        if (formData.password.length < 8) {
          throw new Error('Password must be at least 8 characters long.');
        }
        if (formData.password !== formData.confirmPassword) {
          throw new Error('Passwords do not match.');
        }

        const res = await authApi.setupInitialAdmin({
          fullName: formData.fullName.trim(),
          email: formData.email.trim(),
          password: formData.password,
          confirmPassword: formData.confirmPassword,
        });

        onLoginSuccess(res.user);
      } else {
        if (!formData.email.trim()) throw new Error('Username or email is required.');
        if (!formData.password) throw new Error('Password is required.');

        if (authMode === 'register') {
          if (!formData.fullName.trim()) throw new Error('Full Name is required.');
          if (!formData.email.trim() || !formData.email.includes('@')) {
            throw new Error('A valid email address is required.');
          }
          if (formData.password.length < 8) {
            throw new Error('Password must be at least 8 characters long.');
          }
          const res = await authApi.registerCustomer({
            fullName: formData.fullName.trim(),
            email: formData.email.trim(),
            password: formData.password,
          });
          onLoginSuccess(res.user);
          return;
        }

        const res = await authApi.login({
          email: formData.email.trim(),
          password: formData.password,
        });

        if (res.mustChangePassword || res.user?.mustChangePassword) {
          setPendingUser(res.user);
          setIsForcingPasswordChange(true);
          return;
        }

        onLoginSuccess(res.user);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#13060a] text-[#fff0f3] flex items-center justify-center p-4 font-sans">
      <div className="max-w-md w-full bg-[#1d0b11] border border-[#ffccd5]/15 p-6 sm:p-8 shadow-2xl">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center p-2 bg-white border border-[#ffccd5]/35 mb-3">
            <ZyrogLogo size={76} showText={true} />
          </div>
          <p className="text-[10px] font-mono text-[#ff8fa3] uppercase tracking-[0.26em] mt-1">
            Boutique Portal Access
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 text-[11px] bg-[#2b1019] border border-[#ffccd5]/15 text-[#ffccd5]">
            <Shield className="w-3.5 h-3.5 text-[#ff8fa3]" />
            <span>
              {isForcingPasswordChange
                ? 'Security Password Update Required'
                : isSetupMode
                ? 'Create Admin Account'
                : 'Secured Authentication'}
            </span>
          </div>
        </div>

        {/* View Header */}
        <div className="mb-5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-serif text-2xl font-medium text-[#fff0f3]">
              {isForcingPasswordChange
                ? 'Set New Password'
                : isSetupMode
                ? 'Initial Setup'
                : authMode === 'register'
                ? 'Create Account'
                : 'Sign In'}
            </h1>
            {onBackToStore && (
              <button
                type="button"
                onClick={onBackToStore}
                className="text-[11px] text-[#ffb3c1] hover:text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Store</span>
              </button>
            )}
          </div>
          <p className="text-xs text-[#e0a8b4] mt-1">
            {isForcingPasswordChange
              ? 'Please choose a strong password before continuing.'
              : isSetupMode
              ? 'Create the initial system administrator account.'
              : authMode === 'register'
              ? 'Create a customer account to track orders.'
              : 'Enter your authorized username and password to continue.'}
          </p>
        </div>

        {!isSetupMode && !isForcingPasswordChange && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#13060a] border border-[#ffccd5]/12 mb-5">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setErrorMessage(null);
              }}
              className={`py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                authMode === 'signin'
                  ? 'bg-[#800f2f] text-[#fff0f3]'
                  : 'text-[#e0a8b4] hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setFormData({ fullName: '', email: '', password: '', confirmPassword: '' });
                setErrorMessage(null);
              }}
              className={`py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                authMode === 'register'
                  ? 'bg-[#800f2f] text-[#fff0f3]'
                  : 'text-[#e0a8b4] hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Register</span>
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mb-5 p-3.5 bg-[#3d0a1a] border border-[#ff4d6d]/50 text-[#ffccd5] text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#ff758f] shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isForcingPasswordChange ? (
          <form onSubmit={handlePasswordChangeSubmit} className="space-y-4">
            <div className="p-3 bg-[#2b1019] border border-[#ff8fa3]/25 text-[#ffccd5] text-xs flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#ff8fa3] shrink-0 mt-0.5" />
              <span>Minimum 8 characters required.</span>
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#ffb3c1] mb-1.5">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#ff8fa3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  placeholder="Min 8 characters"
                  value={changePasswordForm.newPassword}
                  onChange={(e) =>
                    setChangePasswordForm({ ...changePasswordForm, newPassword: e.target.value })
                  }
                  className="w-full bg-[#13060a] border border-[#ffccd5]/20 focus:border-[#ff8fa3] pl-10 pr-10 py-2.5 text-sm text-white placeholder-[#e0a8b4]/45 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#ffccd5]/70 hover:text-white p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#ffb3c1] mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#ff8fa3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  value={changePasswordForm.confirmPassword}
                  onChange={(e) =>
                    setChangePasswordForm({ ...changePasswordForm, confirmPassword: e.target.value })
                  }
                  className="w-full bg-[#13060a] border border-[#ffccd5]/20 focus:border-[#ff8fa3] pl-10 pr-10 py-2.5 text-sm text-white placeholder-[#e0a8b4]/45 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#ffccd5]/70 hover:text-white p-1"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-[#a4133c] hover:bg-[#c9184a] disabled:opacity-50 text-[#fff0f3] font-semibold text-xs uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {isLoading ? (
                <span className="inline-block animate-spin border-2 border-white border-t-transparent rounded-full w-4 h-4" />
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save &amp; Continue</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              {(isSetupMode || authMode === 'register') && (
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#ffb3c1] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#ff8fa3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="Your full name"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="w-full bg-[#13060a] border border-[#ffccd5]/20 focus:border-[#ff8fa3] pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#e0a8b4]/45 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#ffb3c1] mb-1.5">
                  {authMode === 'register' ? 'Email Address' : 'Username or Email'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#ff8fa3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    placeholder={authMode === 'register' ? 'you@example.com' : 'Enter username'}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full bg-[#13060a] border border-[#ffccd5]/20 focus:border-[#ff8fa3] pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#e0a8b4]/45 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#ffb3c1] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#ff8fa3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={isSetupMode || authMode === 'register' ? 'new-password' : 'current-password'}
                    placeholder="Enter password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full bg-[#13060a] border border-[#ffccd5]/20 focus:border-[#ff8fa3] pl-10 pr-10 py-2.5 text-sm text-white placeholder-[#e0a8b4]/45 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#ffccd5]/70 hover:text-white p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isSetupMode && (
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#ffb3c1] mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#ff8fa3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      placeholder="Confirm password"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      className="w-full bg-[#13060a] border border-[#ffccd5]/20 focus:border-[#ff8fa3] pl-10 pr-10 py-2.5 text-sm text-white placeholder-[#e0a8b4]/45 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#ffccd5]/70 hover:text-white p-1"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || isGoogleLoading}
                className="w-full mt-2 py-3 px-4 bg-[#a4133c] hover:bg-[#c9184a] disabled:opacity-50 text-[#fff0f3] font-semibold text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isLoading ? (
                  <span className="inline-block animate-spin border-2 border-white border-t-transparent rounded-full w-4 h-4" />
                ) : isSetupMode ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Create Admin Account</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>{authMode === 'register' ? 'Create Account' : 'Sign In'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {!isSetupMode && (
              <div className="mt-5 pt-4 border-t border-[#ffccd5]/12 space-y-2.5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isLoading || isGoogleLoading}
                  className="w-full py-2.5 px-4 bg-[#fff0f3] hover:bg-white disabled:opacity-50 text-[#590d22] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  {isGoogleLoading ? (
                    <span className="inline-block animate-spin border-2 border-[#590d22] border-t-transparent rounded-full w-4 h-4" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                  )}
                  <span>Continue with Google</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
