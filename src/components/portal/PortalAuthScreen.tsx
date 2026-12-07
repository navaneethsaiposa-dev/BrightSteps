import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';
import { dataService } from '../../services/dataService';
import { UserRole } from '../../types/database';

const googleOAuthEnabled = import.meta.env.VITE_GOOGLE_OAUTH_ENABLED === 'true';

export const PortalAuthScreen: React.FC = () => {
  const { signIn, signInDemo, register, setScreen } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('teacher@brightsteps.edu');
  const [password, setPassword] = useState('brightsteps-demo');
  const [role, setRole] = useState<UserRole>('parent');
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    try { window.sessionStorage.setItem('brightsteps_requested_role', role); } catch { /* storage may be unavailable */ }
    if (!supabase) {
      setError('Google sign-in is unavailable because BrightSteps cloud authentication is not configured.');
      return;
    }
    if (!googleOAuthEnabled) {
      setError('Google sign-in is not enabled yet. The project administrator must finish the Google OAuth setup in Supabase and enable it in the production deployment.');
      return;
    }
    setBusy(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/?auth=google`,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (oauthError) setError(oauthError.message);
    } catch {
      setError('Could not start Google sign-in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await signIn(email, password);
        if (res.error) {
          setError(res.error);
        } else if (res.user?.role === 'student') {
          setScreen('student_dashboard');
        } else {
          setScreen('portal_dashboard');
        }
      } else {
        const res = await register({
          name,
          email,
          password,
          role,
          consentAccepted,
        });
        if (res.error) {
          setError(res.error);
        } else {
          setScreen(role === 'student' ? 'student_dashboard' : 'portal_dashboard');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={() => setScreen('welcome')}
        className="touch-target px-4 py-2.5 rounded-2xl bg-white border border-slate-300 hover:bg-slate-50 font-bold text-sm flex items-center gap-2 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Welcome
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Login / Register Card */}
        <div className="bs-surface bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                Welcome to BrightSteps
              </h1>
              <p className="text-sm text-slate-600 font-medium">
                Simple and secure access for every learner •{' '}
                {dataService.isCloudMode() ? 'Supabase Cloud Auth' : 'Local Persistent Mode'}
              </p>
            </div>
          </div>

          <section className="space-y-3" aria-labelledby="role-choice-title">
            <div>
              <h2 id="role-choice-title" className="text-lg font-extrabold text-slate-900">
                Who is using BrightSteps?
              </h2>
              <p className="text-sm text-slate-600">Choose your role to continue.</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { value: 'student' as UserRole, label: 'Student', detail: 'I want to learn', Icon: UserCheck },
                { value: 'teacher' as UserRole, label: 'Teacher', detail: 'I teach students', Icon: GraduationCap },
                { value: 'parent' as UserRole, label: 'Parent', detail: 'I support a learner', Icon: Users },
              ]).map(({ value, label, detail, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={role === value}
                  onClick={() => { setRole(value); setError(''); }}
                  className={`min-h-28 rounded-2xl border-2 p-3 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors ${
                    role === value
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                  }`}
                >
                  <Icon className="w-7 h-7" aria-hidden="true" />
                  <span className="font-extrabold text-sm">{label}</span>
                  <span className="text-[11px] leading-tight">{detail}</span>
                </button>
              ))}
            </div>
          </section>

          <div className="flex rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm cursor-pointer ${
                mode === 'login' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm cursor-pointer ${
                mode === 'register' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
              }`}
            >
              Create Account
            </button>
          </div>

          {mode === 'login' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={busy || !dataService.isCloudMode() || !googleOAuthEnabled}
                className="w-full touch-target py-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-base flex items-center justify-center gap-3 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span aria-hidden="true" className="w-7 h-7 rounded-full bg-white text-sky-700 flex items-center justify-center text-lg font-black">G</span>
                Continue with Google
              </button>
              {!googleOAuthEnabled && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3" role="status">
                  Google sign-in is the primary option, but the project owner must finish the one-time Google provider setup before it can be activated.
                </p>
              )}
              {role !== 'parent' && (
                <p className="text-xs text-slate-600 text-center">
                  Your selected role does not grant permissions by itself. A teacher or student account must already be approved by a BrightSteps administrator.
                </p>
              )}
              <div className="flex items-center gap-3 text-xs font-bold text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                OR USE EMAIL AND PASSWORD
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Ms. Ananya Rao"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    Account Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="teacher">Teacher / Educator</option>
                    <option value="parent">Parent / Caregiver</option>
                    <option value="student">Student</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-sky-500"
              />
            </div>

            {mode === 'register' && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-sky-600"
                />
                <span>
                  I confirm caregiver/educator consent to store minimal learning progress data
                  for educational support only.
                </span>
              </label>
            )}

            {error && (
              <div
                className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-semibold"
                role="alert"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full touch-target py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-base cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign In to Portal' : 'Register & Continue'}
            </button>
          </form>
          {mode === 'login' && (
            <p className="text-xs text-slate-500 text-center">Google is used only to confirm identity; BrightSteps does not access Gmail messages. Your selected role must match the role assigned to your account.</p>
          )}
        </div>

        {/* Instant Demo Access + Privacy Summary */}
        <div className="space-y-5">
          <div className="bs-surface bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              Quick Demo Role Access
            </h2>
            <p className="text-sm text-slate-600">
              Explore role-scoped dashboards using clearly labelled demonstration accounts:
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => signInDemo('teacher')}
                className="w-full touch-target p-4 rounded-2xl border-2 border-sky-200 hover:border-sky-500 bg-sky-50/70 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <GraduationCap className="w-7 h-7 text-sky-700 shrink-0" />
                  <div>
                    <p className="font-extrabold text-slate-900">Demo Teacher Login</p>
                    <p className="text-xs text-slate-600">
                      Manage assigned students, lessons, difficulty & analytics
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-sky-600 text-white text-xs font-bold">
                  Enter
                </span>
              </button>

              <button
                type="button"
                onClick={() => signInDemo('parent')}
                className="w-full touch-target p-4 rounded-2xl border-2 border-emerald-200 hover:border-emerald-500 bg-emerald-50/70 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Users className="w-7 h-7 text-emerald-700 shrink-0" />
                  <div>
                    <p className="font-extrabold text-slate-900">Demo Parent Login</p>
                    <p className="text-xs text-slate-600">
                      Monitor linked child’s progress, scores & activity history
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold">
                  Enter
                </span>
              </button>

              <button
                type="button"
                onClick={() => signInDemo('student')}
                className="w-full touch-target p-4 rounded-2xl border-2 border-amber-200 hover:border-amber-500 bg-amber-50/70 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <UserCheck className="w-7 h-7 text-amber-700 shrink-0" />
                  <div>
                    <p className="font-extrabold text-slate-900">Demo Student View</p>
                    <p className="text-xs text-slate-600">
                      Access learning activities & rewards only
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-600 text-white text-xs font-bold">
                  Enter
                </span>
              </button>
            </div>
          </div>

          <div className="bs-surface bg-slate-50 rounded-3xl border border-slate-200 p-5 space-y-2.5 text-sm text-slate-700">
            <div className="flex items-center gap-2 font-extrabold text-slate-900">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Child Safety & Privacy Controls
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Teachers only access students assigned to them.
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Parents only view their linked child’s learning records.
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Zero public student endpoints and minimal personal fields.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
