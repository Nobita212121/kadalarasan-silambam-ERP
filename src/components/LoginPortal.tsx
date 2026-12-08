import { Award, Eye, EyeOff, Lock, Phone, ShieldCheck, UserCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { AuthUser } from '../types';
import { ACADEMY_BANNER_PATH, AcademyLogo } from './AcademyLogo';

interface LoginPortalProps {
  onLoginSuccess: (user: AuthUser) => void;
  initialNotice?: string | null;
}

export function LoginPortal({ onLoginSuccess, initialNotice = null }: LoginPortalProps) {
  const [portalMode, setPortalMode] = useState<'admin' | 'student'>('admin');
  const [username, setUsername] = useState('');
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialNotice);
  const [bannerError, setBannerError] = useState(false);
  const [showTestInfo, setShowTestInfo] = useState(false);

  useEffect(() => {
    if (initialNotice) {
      setError(initialNotice);
    }
  }, [initialNotice]);

  const handlePortalSwitch = (mode: 'admin' | 'student') => {
    setPortalMode(mode);
    setError(null);
    setPassword('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (portalMode === 'admin') {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/admin/login', {
          method: 'POST',
          body: JSON.stringify({ username: username.trim(), password }),
        });
        setAuthToken(res.token);
        onLoginSuccess(res.user);
      } else {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/student/login', {
          method: 'POST',
          body: JSON.stringify({ studentId: studentId.trim(), password }),
        });
        setAuthToken(res.token);
        onLoginSuccess(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillSampleAdmin = () => {
    setPortalMode('admin');
    setUsername('moorthi');
    setPassword('Kadalarasan@2026');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Heritage Showcase Panel */}
      <div className="lg:col-span-6 bg-navy-900 text-white relative overflow-hidden flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        {!bannerError && (
          <img
            src={ACADEMY_BANNER_PATH}
            alt="Silambam martial arts training at Kadalarasan Academy"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-br from-navy-950/95 via-navy-900/90 to-navy-800/85" />

        <div className="relative z-10 flex items-center gap-4">
          <AcademyLogo size="lg" className="border-white/20" />
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white text-balance leading-snug">
              Kadalarasan Silambam Sports &amp; Martial Arts Academy
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Traditional Silambam Training &amp; Digital Academy ERP
            </p>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 space-y-6 max-w-xl">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
              Leadership &amp; Legacy
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold font-display text-white leading-tight text-balance">
              Master Moorthi — Nearly 30 Years of Silambam Mastery
            </h2>
            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              Dedicated to preserving authentic Tamil Silambam discipline, agility, and competitive excellence for over five successful years.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-white/10 border border-white/15 rounded-xl p-4">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
                <Award className="w-4 h-4 shrink-0" />
                Champion
              </div>
              <div className="text-sm font-semibold text-white mt-1.5">
                3-Time International Silambam Champion
              </div>
            </div>

            <div className="bg-white/10 border border-white/15 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-300">Coaching Experience</div>
              <div className="text-xl font-bold text-white tabular-nums mt-1">~30 Years</div>
              <div className="text-xs text-slate-300 mt-0.5">Master Moorthi</div>
            </div>

            <div className="bg-white/10 border border-white/15 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-300">Academy Milestone</div>
              <div className="text-xl font-bold text-white tabular-nums mt-1">5+ Years</div>
              <div className="text-xs text-slate-300 mt-0.5">Established Excellence</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5 text-sm text-slate-300">
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Academy Contact:</span>
            <span className="font-mono font-semibold text-white tabular-nums">9840161381</span>
          </div>
          <div className="text-xs text-slate-400">
            Attendance · Student Records · Monthly Fee Receipts
          </div>
        </div>
      </div>

      {/* Right Dual Login Portal */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-12 bg-white">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-navy-900 font-display">
              Sign in to Academy Portal
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Select your portal below to access management tools or student records.
            </p>
          </div>

          {/* Independent Portal Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => handlePortalSwitch('admin')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[44px] ${
                portalMode === 'admin'
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Administrator Login
            </button>
            <button
              type="button"
              onClick={() => handlePortalSwitch('student')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[44px] ${
                portalMode === 'student'
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              Student Login
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {portalMode === 'admin' ? (
              <div>
                <label htmlFor="admin-username" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Administrator Username
                </label>
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter admin username"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900 focus:border-navy-900 min-h-[44px]"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="student-id" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Student ID
                </label>
                <input
                  id="student-id"
                  type="text"
                  autoComplete="username"
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value.toUpperCase())}
                  placeholder="e.g. KSS-2026-001"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900 focus:border-navy-900 min-h-[44px]"
                />
              </div>
            )}

            <div>
              <label htmlFor="portal-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="portal-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 pr-11 rounded-lg border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900 focus:border-navy-900 min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 min-h-[46px]"
            >
              <Lock className="w-4 h-4" />
              {loading
                ? 'Verifying Credentials...'
                : portalMode === 'admin'
                ? 'Sign In as Administrator'
                : 'Sign In to Student Portal'}
            </button>
          </form>

          {/* Testing Credentials & Student Account Guide */}
          <div className="border border-slate-200 rounded-xl bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Sample Credentials &amp; Account Setup
              </span>
              <button
                type="button"
                onClick={() => setShowTestInfo((p) => !p)}
                className="text-xs font-semibold text-navy-900 hover:underline whitespace-nowrap"
              >
                {showTestInfo ? 'Hide Details' : 'View Details'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={fillSampleAdmin}
                className="py-2 px-3 text-xs font-medium bg-white border border-slate-200 hover:border-navy-900 text-slate-700 hover:text-navy-900 rounded-lg transition-colors"
              >
                Fill Primary Admin Credentials
              </button>
            </div>

            {showTestInfo && (
              <div className="text-xs text-slate-600 space-y-2 pt-2 border-t border-slate-200">
                <div>
                  <span className="font-semibold text-slate-800">Primary Admin Login:</span>{' '}
                  Username <code className="font-mono text-navy-900">moorthi</code> · Password{' '}
                  <code className="font-mono text-navy-900">Kadalarasan@2026</code>
                </div>
                <div>
                  <span className="font-semibold text-slate-800">Second Admin Login:</span>{' '}
                  Username <code className="font-mono text-navy-900">purushoth</code> · Password{' '}
                  <code className="font-mono text-navy-900">purushoth2107</code>
                </div>
                <p className="text-slate-500">
                  Student accounts are created inside the Students tab by an administrator, which assigns a unique Student ID (starting at <code className="font-mono text-navy-900">KSS-{new Date().getFullYear()}-001</code>) and sets their login password.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
