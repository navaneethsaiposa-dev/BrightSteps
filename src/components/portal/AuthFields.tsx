import React, { useEffect, useId, useState } from 'react';
import { Check, Circle, Eye, EyeOff } from 'lucide-react';
import { checkPassword } from '../../services/validation';

export const inputClass =
  'w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-sky-500';

export const primaryButtonClass =
  'w-full touch-target py-3.5 rounded-2xl bg-sky-700 hover:bg-sky-800 text-white font-extrabold text-base cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';

export const linkButtonClass =
  'touch-target text-sm font-bold text-sky-700 hover:underline cursor-pointer disabled:text-slate-500 disabled:no-underline disabled:cursor-not-allowed';

interface TextFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}

export const TextField: React.FC<TextFieldProps> = ({ label, hint, onChange, ...rest }) => {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-slate-700 mb-1">
        {label}
      </label>
      <input
        id={id}
        {...rest}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={inputClass}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-slate-600 mt-1">
          {hint}
        </p>
      )}
    </div>
  );
};

export const PasswordField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
}> = ({ label, value, onChange, autoComplete }) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-slate-700 mb-1">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} pr-14`}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-0 top-0 h-full w-12 flex items-center justify-center text-slate-600 cursor-pointer"
        >
          {visible ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );
};

const BAR_COLOURS = ['bg-slate-300', 'bg-rose-600', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-700'];

/** New password + confirmation, with a live checklist of what is still missing. */
export const NewPasswordFields: React.FC<{
  password: string;
  confirm: string;
  onPassword: (v: string) => void;
  onConfirm: (v: string) => void;
  name?: string;
  email?: string;
}> = ({ password, confirm, onPassword, onConfirm, name, email }) => {
  const check = checkPassword(password, { name, email });
  return (
    <div className="space-y-4">
      <PasswordField
        label="Create a password"
        value={password}
        onChange={onPassword}
        autoComplete="new-password"
      />
      {password && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="flex-1 grid grid-cols-4 gap-1" aria-hidden="true">
              {[1, 2, 3, 4].map((n) => (
                <span
                  key={n}
                  className={`h-2 rounded-full ${n <= check.score ? BAR_COLOURS[check.score] : 'bg-slate-200'}`}
                />
              ))}
            </div>
            <span className="text-xs font-extrabold text-slate-700" role="status">
              {check.label}
            </span>
          </div>
          <ul className="grid sm:grid-cols-2 gap-x-3 gap-y-1 text-xs font-semibold">
            {check.rules.map((r) => (
              <li
                key={r.id}
                className={`flex items-center gap-1.5 ${r.passed ? 'text-emerald-700' : 'text-slate-600'}`}
              >
                {r.passed ? (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 shrink-0" />
                )}
                {r.label}
                <span className="sr-only">{r.passed ? '(done)' : '(needed)'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <PasswordField
        label="Type the password again"
        value={confirm}
        onChange={onConfirm}
        autoComplete="new-password"
      />
      {confirm && confirm !== password && (
        <p className="text-xs font-bold text-rose-700">The two passwords do not match yet.</p>
      )}
    </div>
  );
};

export const FormError: React.FC<{ message: string }> = ({ message }) =>
  message ? (
    <div
      className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-semibold"
      role="alert"
    >
      {message}
    </div>
  ) : null;

/** Shown only when no email can be sent (local development without Supabase). */
export const TestCodeNotice: React.FC<{ code?: string }> = ({ code }) =>
  code ? (
    <div className="p-3 rounded-xl bg-violet-50 border border-violet-300 text-violet-950 text-sm">
      <strong>Test mode: no email was sent.</strong> Connect Supabase to send real emails. Your
      test code is <strong className="font-mono text-base">{code}</strong>
    </div>
  ) : null;

export const CodeField: React.FC<{ value: string; onChange: (v: string) => void }> = ({
  value,
  onChange,
}) => (
  <TextField
    label="Code from the email"
    value={value}
    onChange={(v) => onChange(v.replace(/\D/g, ''))}
    inputMode="numeric"
    autoComplete="one-time-code"
    required
    minLength={6}
    maxLength={10}
    autoFocus
  />
);

/** "Send again" button that waits between requests. */
export const ResendButton: React.FC<{ onResend: () => Promise<void> }> = ({ onResend }) => {
  const [wait, setWait] = useState(60);
  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);
  return (
    <button
      type="button"
      disabled={wait > 0}
      onClick={async () => {
        setWait(60);
        await onResend();
      }}
      className={linkButtonClass}
    >
      {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
    </button>
  );
};
