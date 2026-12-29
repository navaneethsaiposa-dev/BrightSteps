import React, { useState } from 'react';
import {
  Check,
  Edit3,
  Play,
  Sliders,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { validateEmail } from '../../services/validation';
import { MODULE_METADATA } from '../../data/seedLessons';
import {
  AgeGroup,
  DifficultyLevel,
  LearningRecord,
  ModuleCategory,
  StudentProfile,
} from '../../types/database';
import { VisualIllustration } from '../common/VisualIllustration';

interface StudentManagerPanelProps {
  isTeacher: boolean;
  records: LearningRecord[];
}

const AVATARS: StudentProfile['avatar'][] = ['owl', 'bear', 'bunny', 'star', 'fox', 'panda'];
const AGE_GROUPS: AgeGroup[] = ['5-7', '8-10', '11-13', '14-17', '18+'];
const ALL_MODULES = Object.keys(MODULE_METADATA) as ModuleCategory[];

export const StudentManagerPanel: React.FC<StudentManagerPanelProps> = ({
  isTeacher,
  records,
}) => {
  const {
    currentUser,
    students,
    createStudentProfile,
    updateStudentProfile,
    deleteStudentProfile,
    updateStudentDifficulty,
    assignModules,
    selectActiveStudent,
    setScreen,
    attempt,
  } = useApp();

  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentProfile | null>(null);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<StudentProfile['avatar']>('owl');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('8-10');
  const [level, setLevel] = useState<DifficultyLevel>('beginner');
  const [supportNotes, setSupportNotes] = useState('');
  const [caregiverContact, setCaregiverContact] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [preferred, setPreferred] = useState<ModuleCategory[]>(['alphabets', 'numbers']);
  const [assigned, setAssigned] = useState<ModuleCategory[]>(ALL_MODULES);
  const [adaptiveEnabled, setAdaptiveEnabled] = useState(true);

  const openCreateForm = () => {
    setEditingStudent(null);
    setName('');
    setAvatar('owl');
    setAgeGroup('8-10');
    setLevel('beginner');
    setSupportNotes('');
    setCaregiverContact('');
    setLoginEmail('');
    setFormError('');
    setPreferred(['alphabets', 'numbers']);
    setAssigned(ALL_MODULES);
    setAdaptiveEnabled(true);
    setShowForm(true);
  };

  const openEditForm = (s: StudentProfile) => {
    setEditingStudent(s);
    setName(s.name);
    setAvatar(s.avatar);
    setAgeGroup(s.age_group);
    setLevel(s.learning_level);
    setSupportNotes(s.support_notes);
    setCaregiverContact(s.caregiver_contact || '');
    setLoginEmail(s.login_email || '');
    setFormError('');
    setPreferred(s.preferred_activities);
    setAssigned(s.assigned_modules);
    setAdaptiveEnabled(s.adaptive_enabled);
    setShowForm(true);
  };

  const toggleItem = (list: ModuleCategory[], setter: (v: ModuleCategory[]) => void, cat: ModuleCategory) => {
    setter(list.includes(cat) ? list.filter((c) => c !== cat) : [...list, cat]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) return;

    const trimmedLoginEmail = loginEmail.trim().toLowerCase();
    const emails = editingStudent?.user_id ? [] : [trimmedLoginEmail, caregiverContact.trim()];
    for (const email of emails.filter(Boolean)) {
      const emailError = await validateEmail(email);
      if (emailError) {
        setFormError(`${email}: ${emailError}`);
        return;
      }
    }

    if (editingStudent) {
      const saved = await attempt(() => updateStudentProfile(
        {
          ...editingStudent,
          name: name.trim(),
          avatar,
          age_group: ageGroup,
          learning_level: level,
          support_notes: supportNotes,
          caregiver_contact: caregiverContact,
          preferred_activities: preferred,
          assigned_modules: assigned.length > 0 ? assigned : ALL_MODULES,
          adaptive_enabled: adaptiveEnabled,
          login_email: trimmedLoginEmail,
        }
      ));
      if (!saved) return;
      setStatusMessage(`Updated profile for "${name.trim()}".`);
    } else {
      const res = await createStudentProfile(
        {
          name: name.trim(),
          avatar,
          age_group: ageGroup,
          learning_level: level,
          support_notes: supportNotes,
          caregiver_contact: caregiverContact,
          preferred_activities: preferred,
          assigned_modules: assigned.length > 0 ? assigned : ALL_MODULES,
          adaptive_enabled: adaptiveEnabled,
          login_email: trimmedLoginEmail,
          teacher_id: currentUser?.role === 'teacher' ? currentUser.id : null,
          parent_id: null,
          user_id: null,
          is_demo: false,
        }
      );
      if (res.error) {
        setFormError(res.error);
        return;
      }
      setStatusMessage(
        trimmedLoginEmail
          ? `Created "${name.trim()}". Ask them to register with ${trimmedLoginEmail} to link their login.`
          : `Created "${name.trim()}" — ready in the Student Profile Picker!`
      );
    }
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            {isTeacher ? 'Student Management' : 'My Linked Learner Profiles'}
          </h2>
          <p className="text-sm text-slate-600">
            {isTeacher
              ? 'Create learner profiles, assign modules, and adjust adaptive difficulty.'
              : 'View your linked child’s support level and learning progress.'}
          </p>
        </div>

        {isTeacher && (
          <button
            type="button"
            onClick={openCreateForm}
            className="touch-target px-4 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add Student
          </button>
        )}
      </div>

      {statusMessage && (
        <div
          className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-sm font-bold flex items-center justify-between gap-2"
          role="status"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Add / Edit Student Modal Form */}
      {showForm && isTeacher && (
        <form
          onSubmit={handleSave}
          className="panel p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-slate-900">
              {editingStudent ? `Edit Profile: ${editingStudent.name}` : 'New Learner Profile'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-sm font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Student Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Kabir"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Age Group
              </label>
              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
              >
                {AGE_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g} years
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Difficulty / Support Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as DifficultyLevel)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Parent / Caregiver Contact (Email)
              </label>
              <input
                type="email"
                value={caregiverContact}
                disabled={Boolean(editingStudent?.user_id)}
                onChange={(e) => setCaregiverContact(e.target.value)}
                placeholder="parent@gmail.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Learning Support Notes
              </label>
              <input
                type="text"
                value={supportNotes}
                onChange={(e) => setSupportNotes(e.target.value)}
                placeholder="e.g., Prefers slow voice narration and visual hints"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Student Login Email (Optional)
              </label>
              <input
                type="email"
                value={loginEmail}
                disabled={Boolean(editingStudent?.user_id)}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="e.g., kabir@gmail.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 disabled:bg-slate-100"
              />
            </div>
          </div>

          <p className="text-xs font-semibold text-slate-600">
            Students choose their own password. When a student registers with this email and their
            parent confirms, the login is linked to this profile automatically.
          </p>

          {formError && (
            <div
              className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-bold"
              role="alert"
            >
              {formError}
            </div>
          )}

          {/* Avatar Picker */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">Friendly Avatar</p>
            <div className="flex flex-wrap gap-2">
              {AVATARS.map((av) => (
                <button
                  key={av}
                  type="button"
                  onClick={() => setAvatar(av)}
                  className={`p-2 rounded-2xl border-2 cursor-pointer ${
                    avatar === av ? 'border-sky-600 bg-sky-50' : 'border-slate-200'
                  }`}
                >
                  <VisualIllustration visualKey={av} size="sm" />
                </button>
              ))}
            </div>
          </div>

          {/* Preferred & Assigned Modules */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">
                Preferred Activities
              </p>
              <div className="flex flex-wrap gap-2">
                {ALL_MODULES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleItem(preferred, setPreferred, cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      preferred.includes(cat)
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {MODULE_METADATA[cat].title}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">
                Assigned Learning Modules
              </p>
              <div className="flex flex-wrap gap-2">
                {ALL_MODULES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleItem(assigned, setAssigned, cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      assigned.includes(cat)
                        ? 'bg-sky-600 text-white border-sky-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {MODULE_METADATA[cat].title}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={adaptiveEnabled}
              onChange={(e) => setAdaptiveEnabled(e.target.checked)}
              className="w-5 h-5 accent-sky-600"
            />
            Enable Automatic Adaptive Difficulty Adjustment
          </label>

          <button
            type="submit"
            className="touch-target px-6 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold flex items-center gap-2 cursor-pointer"
          >
            <Check className="w-5 h-5" />
            {editingStudent ? 'Save Student Changes' : 'Create Student Profile'}
          </button>
        </form>
      )}

      {students.length === 0 && (
        <p className="panel p-8 text-center text-slate-700">
          {isTeacher
            ? 'No students yet. Add one here, or ask the admin to give you students who registered.'
            : 'No child is linked yet. When your child registers as a student and names your email, they appear here after you enter the code.'}
        </p>
      )}

      {/* Student Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {students.map((s) => {
          const sRecords = records.filter((r) => r.student_id === s.id);
          const avgScore =
            sRecords.length > 0
              ? Math.round(sRecords.reduce((sum, r) => sum + r.score, 0) / sRecords.length)
              : 0;

          return (
            <div
              key={s.id}
              className="panel p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <VisualIllustration visualKey={s.avatar} size="md" label={s.name} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-extrabold text-slate-900">{s.name}</h3>
                      {s.is_demo && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
                          Sample Account
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-600 mt-0.5">
                      Age: {s.age_group} • Completed: {sRecords.length} • Avg Score: {avgScore}%
                    </p>
                    {s.caregiver_contact && (
                      <p className="text-xs text-slate-500 mt-0.5">
                        Caregiver: {s.caregiver_contact}
                      </p>
                    )}
                    {s.login_email && (
                      <p className="text-xs text-sky-700 font-semibold mt-0.5">
                        Student Login: {s.login_email}
                        {s.user_id ? ' (verified)' : ' (not registered yet)'}
                      </p>
                    )}
                  </div>
                </div>

                {isTeacher && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(s)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      aria-label={`Edit ${s.name}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {!s.is_demo && !s.user_id && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Remove ${s.name} and all of their progress?`)) {
                            attempt(() => deleteStudentProfile(s.id));
                          }
                        }}
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                        aria-label={`Remove ${s.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {s.support_notes && (
                <p className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700">
                  <span className="font-bold">Support Note:</span> {s.support_notes}
                </p>
              )}

              {/* Quick Difficulty Control */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <Sliders className="w-4 h-4 text-sky-600" />
                  Difficulty:
                  {isTeacher ? (
                    <select
                      aria-label={`Set difficulty for ${s.name}`}
                      value={s.learning_level}
                      onChange={(e) =>
                        attempt(() =>
                          updateStudentDifficulty(
                            s.id,
                            e.target.value as DifficultyLevel,
                            s.adaptive_enabled
                          )
                        )
                      }
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-bold capitalize"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  ) : (
                    <span className="capitalize text-sky-700">{s.learning_level}</span>
                  )}
                </div>

                {isTeacher && (
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={s.adaptive_enabled}
                      onChange={(e) =>
                        attempt(() =>
                          updateStudentDifficulty(s.id, s.learning_level, e.target.checked)
                        )
                      }
                      className="w-4 h-4 accent-sky-600"
                    />
                    Auto-Adapt
                  </label>
                )}
              </div>

              {/* Quick Module Assignment */}
              <div>
                <p className="text-xs font-bold text-slate-600 mb-1.5">Assigned Modules:</p>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_MODULES.map((cat) => {
                    const active = s.assigned_modules.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        disabled={!isTeacher}
                        onClick={() => {
                          const next = active
                            ? s.assigned_modules.filter((m) => m !== cat)
                            : [...s.assigned_modules, cat];
                          attempt(() => assignModules(s.id, next));
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer disabled:cursor-default ${
                          active
                            ? 'bg-sky-50 text-sky-900 border-sky-300'
                            : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                        }`}
                      >
                        {MODULE_METADATA[cat].shortTitle}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    selectActiveStudent(s.id);
                    setScreen('student_dashboard');
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  Learn as {s.name}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
