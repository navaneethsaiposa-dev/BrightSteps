import React, { useState } from 'react';
import { AuthResult, authService } from '../../services/authService';
import {
  AgeGroup,
  AuthDoor,
  GuardianDetails,
  RegistrationInput,
} from '../../types/database';
import { checkPassword, normalizePhone, validateEmail } from '../../services/validation';
import {
  FormError,
  inputClass,
  linkButtonClass,
  NewPasswordFields,
  primaryButtonClass,
  TextField,
} from './AuthFields';

const AGE_GROUPS: AgeGroup[] = ['5-7', '8-10', '11-13', '14-17', '18+'];

export const EMPTY_GUARDIAN: GuardianDetails = {
  name: '',
  email: '',
  phone: '',
  relation: 'Mother',
};

export const GuardianFields: React.FC<{
  value: GuardianDetails;
  onChange: (g: GuardianDetails) => void;
}> = ({ value, onChange }) => (
  <>
    <TextField
      label="Parent or guardian’s full name"
      value={value.name}
      onChange={(name) => onChange({ ...value, name })}
      required
    />
    <div>
      <label htmlFor="guardian-relation" className="block text-sm font-bold text-slate-700 mb-1">
        Relation to the student
      </label>
      <select
        id="guardian-relation"
        value={value.relation}
        onChange={(e) => onChange({ ...value, relation: e.target.value })}
        className={inputClass}
      >
        {['Mother', 'Father', 'Guardian', 'Other family member'].map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
    </div>
    <TextField
      label="Parent’s email"
      type="email"
      hint="We send a second code here. The account opens only after the parent confirms."
      value={value.email}
      onChange={(email) => onChange({ ...value, email })}
      required
    />
    <TextField
      label="Parent’s mobile number"
      type="tel"
      placeholder="98765 43210"
      value={value.phone}
      onChange={(phone) => onChange({ ...value, phone })}
      required
    />
  </>
);

export const RegisterForm: React.FC<{
  door: AuthDoor;
  onRegistered: (input: RegistrationInput, result: AuthResult) => void;
}> = ({ door, onRegistered }) => {
  const [step, setStep] = useState<'details' | 'guardian'>('details');
  const [familyRole, setFamilyRole] = useState<'student' | 'parent'>('student');
  const role = door === 'staff' ? 'teacher' : familyRole;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('8-10');
  const [guardian, setGuardian] = useState<GuardianDetails>(EMPTY_GUARDIAN);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const needsGuardianStep = role === 'student' && step === 'details';

  const checkDetails = async (): Promise<string | null> => {
    if (name.trim().length < 2) return 'Please enter the full name.';
    const emailError = await validateEmail(email);
    if (emailError) return emailError;
    if (phone.trim() && !normalizePhone(phone)) return 'Please enter a valid mobile number.';
    if (!checkPassword(password, { name, email }).ok) {
      return 'Please make the password stronger. Every item in the list must be ticked.';
    }
    if (password !== confirm) return 'The two passwords do not match.';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const detailsError = await checkDetails();
      if (detailsError) {
        setError(detailsError);
        return;
      }
      if (needsGuardianStep) {
        setStep('guardian');
        return;
      }
      const input: RegistrationInput = {
        name,
        email,
        phone,
        password,
        role,
        consentAccepted,
        ageGroup: role === 'student' ? ageGroup : undefined,
        guardian: role === 'student' ? guardian : undefined,
      };
      const result = await authService.register(input);
      if (result.error) setError(result.error);
      else onRegistered(input, result);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {step === 'details' ? (
        <>
          {door === 'family' && (
            <fieldset>
              <legend className="block text-sm font-bold text-slate-700 mb-1">I am a</legend>
              <div className="grid grid-cols-2 gap-2">
                {(['student', 'parent'] as const).map((r) => (
                  <label
                    key={r}
                    className={`touch-target px-4 py-3 rounded-xl border-2 font-extrabold text-center capitalize cursor-pointer ${
                      familyRole === r
                        ? 'border-sky-600 bg-sky-50 text-sky-900'
                        : 'border-slate-300 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      checked={familyRole === r}
                      onChange={() => setFamilyRole(r)}
                      className="mr-2 accent-sky-600"
                    />
                    {r}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <TextField
            label={role === 'student' ? 'Student’s full name' : 'Full name'}
            value={name}
            onChange={setName}
            autoComplete="name"
            required
          />

          {role === 'student' && (
            <div>
              <label htmlFor="age-group" className="block text-sm font-bold text-slate-700 mb-1">
                Age group
              </label>
              <select
                id="age-group"
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
                className={inputClass}
              >
                {AGE_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g} years
                  </option>
                ))}
              </select>
            </div>
          )}

          <TextField
            label={role === 'student' ? 'Student’s email' : 'Email'}
            type="email"
            hint="Use a real email. We send a code to it."
            value={email}
            onChange={setEmail}
            autoComplete="email"
            required
          />
          <TextField
            label={role === 'student' ? 'Student’s mobile number (optional)' : 'Mobile number'}
            type="tel"
            placeholder="98765 43210"
            value={phone}
            onChange={setPhone}
            autoComplete="tel"
            required={role !== 'student'}
          />
          <NewPasswordFields
            password={password}
            confirm={confirm}
            onPassword={setPassword}
            onConfirm={setConfirm}
            name={name}
            email={email}
          />
        </>
      ) : (
        <>
          <h2 className="text-lg font-extrabold text-slate-900">Parent or guardian details</h2>
          <GuardianFields value={guardian} onChange={setGuardian} />
        </>
      )}

      {!needsGuardianStep && (
        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            required
            checked={consentAccepted}
            onChange={(e) => setConsentAccepted(e.target.checked)}
            className="mt-0.5 w-5 h-5 shrink-0 accent-sky-600"
          />
          <span>
            I agree that BrightSteps stores these details and learning progress for educational
            support only.
          </span>
        </label>
      )}

      <FormError message={error} />

      <button type="submit" disabled={busy} className={primaryButtonClass}>
        {busy ? 'Please wait...' : needsGuardianStep ? 'Next: parent details' : 'Create account'}
      </button>
      {step === 'guardian' && (
        <button
          type="button"
          onClick={() => {
            setStep('details');
            setError('');
          }}
          className={linkButtonClass}
        >
          Back to student details
        </button>
      )}
      {door === 'staff' && (
        <p className="text-xs text-slate-600">
          Teacher accounts open after a school admin approves them. Admin accounts cannot be
          created here.
        </p>
      )}
    </form>
  );
};
