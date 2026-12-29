import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  Lock,
  MailCheck,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AuthResult, authService } from '../../services/authService';
import { checkPassword } from '../../services/validation';
import {
  AuthDoor,
  GuardianDetails,
  RegistrationInput,
  UserProfile,
  UserRole,
} from '../../types/database';
import {
  CodeField,
  FormError,
  linkButtonClass,
  NewPasswordFields,
  PasswordField,
  primaryButtonClass,
  ResendButton,
  TestCodeNotice,
  TextField,
} from './AuthFields';
import { EMPTY_GUARDIAN, GuardianFields, RegisterForm } from './RegisterForm';

type View =
  | 'login'
  | 'register'
  | 'verify_email'
  | 'verify_guardian'
  | 'change_guardian'
  | 'await_approval'
  | 'reset_request'
  | 'reset_confirm';

const DEMO_ROLES: Record<AuthDoor, Array<{ role: UserRole; label: string; text: string }>> = {
  family: [
    { role: 'student', label: 'Demo Student', text: 'Learning activities and rewards' },
    { role: 'parent', label: 'Demo Parent', text: 'Progress, scores and activity history' },
  ],
  staff: [
    { role: 'teacher', label: 'Demo Teacher', text: 'Students, lessons, difficulty and analytics' },
    { role: 'admin', label: 'Demo Admin', text: 'Approve teachers and manage every account' },
  ],
};

const DEMO_ICONS: Record<UserRole, React.ReactNode> = {
  student: <UserCheck className="w-7 h-7 text-amber-700 shrink-0" />,
  parent: <Users className="w-7 h-7 text-emerald-700 shrink-0" />,
  teacher: <GraduationCap className="w-7 h-7 text-sky-700 shrink-0" />,
  admin: <ShieldCheck className="w-7 h-7 text-violet-700 shrink-0" />,
};

export const PortalAuthScreen: React.FC = () => {
  const { enterAs, signInDemo, setScreen, authDoor, openAuth } = useApp();
  const [view, setView] = useState<View>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [testCode, setTestCode] = useState<string>();
  const [registration, setRegistration] = useState<RegistrationInput>();
  const [pendingUser, setPendingUser] = useState<UserProfile>();
  const [guardian, setGuardian] = useState<GuardianDetails>(EMPTY_GUARDIAN);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const show = (next: View) => {
    setView(next);
    setCode('');
    setError('');
    setNotice('');
    setTestCode(undefined);
  };

  const switchDoor = (door: AuthDoor) => {
    openAuth(door);
    setPassword('');
    show('login');
  };

  /** Moves to whatever this account still needs, or into the app. */
  const proceed = async (result: AuthResult) => {
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.next === 'verify_email') {
      show('verify_email');
      setTestCode(result.testCode);
    } else if (result.next === 'verify_guardian' && result.user) {
      setPendingUser(result.user);
      show('verify_guardian');
      const sent = await authService.sendGuardianCode(result.user);
      setTestCode(sent.testCode);
      if (sent.error) setError(sent.error);
    } else if (result.next === 'await_approval') {
      show('await_approval');
    } else if (result.next === 'enter' && result.user) {
      await enterAs(result.user);
    }
  };

  const run = (action: () => Promise<void>) => async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await action();
    } catch {
      setError('Something went wrong. Please check your internet and try again.');
    } finally {
      setBusy(false);
    }
  };

  const resend = (send: () => Promise<AuthResult>) => async () => {
    setError('');
    const res = await send();
    setTestCode(res.testCode);
    if (res.error) setError(res.error);
    else setNotice('We sent a new code. The old one no longer works.');
  };

  const handleLogin = run(async () => {
    setRegistration(undefined);
    await proceed(await authService.signIn(email, password, authDoor));
  });

  const handleVerifyEmail = run(async () =>
    proceed(await authService.verifyEmail(email, code, registration))
  );

  const handleVerifyGuardian = run(async () => {
    if (pendingUser) await proceed(await authService.verifyGuardian(pendingUser, code));
  });

  const handleChangeGuardian = run(async () => {
    if (!pendingUser) return;
    const res = await authService.changeGuardian(pendingUser, guardian);
    if (res.user) {
      setPendingUser(res.user);
      show('verify_guardian');
      setTestCode(res.testCode);
    }
    if (res.error) setError(res.error);
  });

  const handleResetRequest = run(async () => {
    const res = await authService.requestPasswordReset(email);
    if (res.error) {
      setError(res.error);
      return;
    }
    setPassword('');
    setConfirm('');
    show('reset_confirm');
    setTestCode(res.testCode);
  });

  const handleResetConfirm = run(async () => {
    if (!checkPassword(password, { email }).ok) {
      setError('Please make the password stronger. Every item in the list must be ticked.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    const res = await authService.resetPassword(email, code, password);
    if (res.error) {
      setError(res.error);
      return;
    }
    setPassword('');
    show('login');
    setNotice('Password saved. Please sign in.');
  });

  const cancel = async () => {
    await authService.signOut();
    setPendingUser(undefined);
    setRegistration(undefined);
    setPassword('');
    show('login');
  };

  const isEntry = view === 'login' || view === 'register';
  const canRegister = authService.canRegister();
  const title = authDoor === 'family' ? 'Student & Parent' : 'Admin & Teacher';

  const noticeBox = notice && (
    <div
      role="status"
      className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-sm font-semibold"
    >
      {notice}
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={() => setScreen('welcome')}
        className="touch-target px-4 py-2.5 rounded-2xl bg-white text-slate-900 border border-slate-300 hover:bg-slate-50 font-bold text-sm flex items-center gap-2 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Welcome
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="bs-surface bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              {isEntry ? <Lock className="w-6 h-6" /> : <MailCheck className="w-6 h-6" />}
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
          </div>

          {isEntry && (
            <div className="flex rounded-2xl bg-slate-100 p-1">
              {(['login', 'register'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => {
                    setPassword('');
                    show(v);
                  }}
                  className={`touch-target flex-1 rounded-xl font-bold text-sm cursor-pointer ${
                    view === v ? 'bg-white shadow-xs text-slate-900' : 'text-slate-700'
                  }`}
                >
                  {v === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              ))}
            </div>
          )}

          {view === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              {noticeBox}
              <TextField
                label="Email"
                type="email"
                value={email}
                onChange={setEmail}
                autoComplete="email"
                required
              />
              <PasswordField
                label="Password"
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
              />
              <FormError message={error} />
              <button type="submit" disabled={busy} className={primaryButtonClass}>
                {busy ? 'Please wait...' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => show('reset_request')}
                className={linkButtonClass}
              >
                Forgot password, or first time for a parent?
              </button>
            </form>
          )}

          {view === 'register' &&
            (canRegister ? (
              <RegisterForm
                key={authDoor}
                door={authDoor}
                onRegistered={(input, result) => {
                  setRegistration(input);
                  setEmail(input.email);
                  proceed(result);
                }}
              />
            ) : (
              <p className="text-sm font-semibold text-slate-700">
                Registration is closed until email verification is set up. You can still try the
                demo accounts.
              </p>
            ))}

          {view === 'verify_email' && (
            <form onSubmit={handleVerifyEmail} className="space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Check your email</h2>
              <p className="text-sm text-slate-700">
                We sent a code to <strong className="break-all">{email}</strong>. If you cannot see
                it, look in Spam.
              </p>
              <TestCodeNotice code={testCode} />
              {noticeBox}
              <CodeField value={code} onChange={setCode} />
              <FormError message={error} />
              <button type="submit" disabled={busy} className={primaryButtonClass}>
                {busy ? 'Please wait...' : 'Verify email'}
              </button>
              <div className="flex flex-wrap justify-between gap-2">
                <ResendButton onResend={resend(() => authService.resendEmailCode(email))} />
                <button type="button" onClick={cancel} className={linkButtonClass}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          {view === 'verify_guardian' && pendingUser && (
            <form onSubmit={handleVerifyGuardian} className="space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Now ask your parent</h2>
              <p className="text-sm text-slate-700">
                We sent a code to {pendingUser.guardian_name} at{' '}
                <strong className="break-all">{pendingUser.guardian_email}</strong>. The parent
                should type it here.
              </p>
              <TestCodeNotice code={testCode} />
              {noticeBox}
              <CodeField value={code} onChange={setCode} />
              <p className="text-sm text-slate-700">
                By entering this code, the parent or guardian allows {pendingUser.name} to use
                BrightSteps.
              </p>
              <FormError message={error} />
              <button type="submit" disabled={busy} className={primaryButtonClass}>
                {busy ? 'Please wait...' : 'Confirm as parent'}
              </button>
              <div className="flex flex-wrap justify-between gap-2">
                <ResendButton
                  key={pendingUser.guardian_email}
                  onResend={resend(() => authService.sendGuardianCode(pendingUser))}
                />
                <button
                  type="button"
                  onClick={() => {
                    setGuardian({
                      name: pendingUser.guardian_name || '',
                      email: pendingUser.guardian_email || '',
                      phone: pendingUser.guardian_phone || '',
                      relation: pendingUser.guardian_relation || 'Guardian',
                    });
                    show('change_guardian');
                  }}
                  className={linkButtonClass}
                >
                  Wrong parent email?
                </button>
                <button type="button" onClick={cancel} className={linkButtonClass}>
                  Finish later
                </button>
              </div>
            </form>
          )}

          {view === 'change_guardian' && (
            <form onSubmit={handleChangeGuardian} className="space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Correct the parent details</h2>
              <GuardianFields value={guardian} onChange={setGuardian} />
              <FormError message={error} />
              <button type="submit" disabled={busy} className={primaryButtonClass}>
                {busy ? 'Please wait...' : 'Save and send code'}
              </button>
            </form>
          )}

          {view === 'await_approval' && (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Email verified</h2>
              <p className="text-sm text-slate-700">
                A school admin must approve your teacher account. After that you can sign in here.
              </p>
              <button type="button" onClick={() => show('login')} className={primaryButtonClass}>
                Back to Sign In
              </button>
            </div>
          )}

          {view === 'reset_request' && (
            <form onSubmit={handleResetRequest} className="space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Set a new password</h2>
              <p className="text-sm text-slate-700">
                Enter your email and we will send a code. Parents who confirmed a student already
                have an account and can set their first password here.
              </p>
              <TextField
                label="Email"
                type="email"
                value={email}
                onChange={setEmail}
                autoComplete="email"
                required
              />
              <FormError message={error} />
              <button type="submit" disabled={busy} className={primaryButtonClass}>
                {busy ? 'Please wait...' : 'Send code'}
              </button>
              <button type="button" onClick={() => show('login')} className={linkButtonClass}>
                Back to Sign In
              </button>
            </form>
          )}

          {view === 'reset_confirm' && (
            <form onSubmit={handleResetConfirm} className="space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Set a new password</h2>
              <p className="text-sm text-slate-700">
                If <strong className="break-all">{email}</strong> has an account, we sent a code to
                it.
              </p>
              <TestCodeNotice code={testCode} />
              <CodeField value={code} onChange={setCode} />
              <NewPasswordFields
                password={password}
                confirm={confirm}
                onPassword={setPassword}
                onConfirm={setConfirm}
                email={email}
              />
              <FormError message={error} />
              <button type="submit" disabled={busy} className={primaryButtonClass}>
                {busy ? 'Please wait...' : 'Save password'}
              </button>
              <button type="button" onClick={cancel} className={linkButtonClass}>
                Cancel
              </button>
            </form>
          )}

          {isEntry && (
            <p className="pt-4 border-t border-slate-200 text-sm text-slate-700">
              {authDoor === 'family' ? 'School staff? ' : 'Student or parent? '}
              <button
                type="button"
                onClick={() => switchDoor(authDoor === 'family' ? 'staff' : 'family')}
                className={linkButtonClass}
              >
                {authDoor === 'family' ? 'Admin & Teacher login' : 'Student & Parent login'}
              </button>
            </p>
          )}
        </div>

        <div className="space-y-5">
          {/* Sample accounts exist only in the browser database, never in the cloud */}
          {authService.isTestMode() && isEntry && (
            <div className="bs-surface bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
              <h2 className="text-lg font-extrabold text-slate-900">Try a demo account</h2>
              {DEMO_ROLES[authDoor].map((d) => (
                <button
                  key={d.role}
                  type="button"
                  onClick={() => signInDemo(d.role)}
                  className="w-full touch-target p-4 rounded-2xl border-2 border-slate-200 hover:border-sky-500 bg-slate-50 text-left flex items-center gap-3 cursor-pointer"
                >
                  {DEMO_ICONS[d.role]}
                  <span>
                    <span className="block font-extrabold text-slate-900">{d.label}</span>
                    <span className="block text-xs text-slate-600">{d.text}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="bs-surface bg-slate-50 rounded-3xl border border-slate-200 p-5 space-y-2.5 text-sm text-slate-700">
            <h2 className="flex items-center gap-2 font-extrabold text-slate-900">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              How we keep children safe
            </h2>
            <ul className="space-y-1.5">
              {[
                'Every email is checked with a code.',
                'A parent must confirm each student account.',
                'An admin must approve each teacher.',
                'Teachers and parents see only their own students.',
              ].map((text) => (
                <li key={text} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-600 shrink-0" />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
