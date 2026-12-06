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
  const [role, setRole] = useState<UserRole>('teacher');
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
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
                Teacher & Parent Portal
              </h1>
              <p className="text-sm text-slate-600 font-medium">
                Secure role-based access •{' '}
                {dataService.isCloudMode() ? 'Supabase Cloud Auth' : 'Local Persistent Mode'}
              </p>
            </div>
          </div>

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
                className="w-full touch-target py-3 rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-extrabold flex items-center justify-center gap-3 disabled:opacity-50"
              >
                <span aria-hidden="true" className="text-xl font-black text-sky-700">G</span>
                {googleOAuthEnabled ? 'Continue with Google' : 'Google sign-in setup required'}
              </button>
              <div className="flex items-center gap-3 text-xs font-bold text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                OR SIGN IN WITH EMAIL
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
            <p className="text-xs text-slate-500 text-center">New Google accounts start with Parent / Caregiver access. Teacher and student roles require administrator approval. Google is used for sign-in identity only; BrightSteps does not request Gmail inbox access. {!googleOAuthEnabled && 'Google sign-in will become available after the OAuth provider is configured.'}</p>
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
