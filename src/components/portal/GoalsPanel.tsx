import React, { useState } from 'react';
import { CheckCircle2, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MODULE_METADATA } from '../../data/seedLessons';
import { dateOnly, goalProgress, GoalProgress, sortGoals } from '../../services/goals';
import { isSubjectOpen } from '../../services/progress';
import { LearningGoal, ModuleCategory } from '../../types/database';

const SUBJECTS = Object.keys(MODULE_METADATA) as ModuleCategory[];
const OWN_WORDS = 'own';
const field = 'touch-target w-full px-3 rounded-xl border border-slate-300 bg-white';
const iconButton =
  'touch-target px-3 rounded-xl border border-slate-300 font-bold text-sm flex items-center gap-2 cursor-pointer';

const inDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dateOnly(d);
};
const showDate = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00` : iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const goalName = (g: LearningGoal) =>
  g.category ? `${MODULE_METADATA[g.category].title}: finish ${g.target} ${g.target === 1 ? 'lesson' : 'lessons'}` : g.title;

/** Teachers set goals for a child; parents see the same list and how it is going. */
export const GoalsPanel: React.FC<{ isTeacher: boolean }> = ({ isTeacher }) => {
  const { students, goals, records, lessons, saveGoal, deleteGoal, attempt } = useApp();
  const [pickedId, setPickedId] = useState('');
  /** The goal in the form; 'new' for an empty form, null when it is closed. */
  const [editing, setEditing] = useState<LearningGoal | 'new' | null>(null);
  const student = students.find((s) => s.id === pickedId) || students[0];

  if (!student) {
    return <p className="panel p-8 text-center text-slate-700">Goals appear here once you have a student.</p>;
  }

  const list = sortGoals(goals.filter((g) => g.student_id === student.id).map((g) => goalProgress(g, records)));
  const open = list.filter((p) => !p.reachedAt);
  const reached = list.filter((p) => p.reachedAt);

  const row = (p: GoalProgress) => {
    const { goal } = p;
    const name = goalName(goal);
    return (
      <li key={goal.id} className="rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-lg font-extrabold break-words">{name}</h4>
            <p className={p.overdue ? 'font-bold text-amber-900' : 'text-slate-600'}>
              {p.reachedAt
                ? `Reached on ${showDate(p.reachedAt)}`
                : p.overdue
                  ? `Was planned for ${showDate(goal.due_date)}`
                  : `By ${showDate(goal.due_date)}`}
            </p>
          </div>
          {isTeacher && (
            <div className="flex flex-wrap gap-2 no-print">
              {!goal.category && (
                <button
                  type="button"
                  className={iconButton}
                  onClick={() =>
                    attempt(() => saveGoal({ ...goal, achieved_at: goal.achieved_at ? null : new Date().toISOString() }))
                  }
                >
                  {goal.achieved_at ? <Undo2 className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                  {goal.achieved_at ? 'Not reached yet' : 'Mark as reached'}
                </button>
              )}
              {!p.reachedAt && (
                <button type="button" className={iconButton} aria-label={`Edit goal: ${name}`} onClick={() => setEditing(goal)}>
                  <Pencil className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                className={iconButton}
                aria-label={`Delete goal: ${name}`}
                onClick={() => {
                  if (editing !== 'new' && editing?.id === goal.id) setEditing(null);
                  attempt(() => deleteGoal(goal));
                }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
        {goal.category && goal.target && (
          <div className="flex items-center gap-3">
            <div
              role="progressbar"
              aria-label={name}
              aria-valuemin={0}
              aria-valuemax={goal.target}
              aria-valuenow={p.done}
              className="flex-1 h-3 rounded-full bg-slate-100 overflow-hidden"
            >
              <div
                className="h-full rounded-full"
                style={{ width: `${(p.done / goal.target) * 100}%`, backgroundColor: MODULE_METADATA[goal.category].accentColor }}
              />
            </div>
            <span className="font-bold whitespace-nowrap">
              {p.done} of {goal.target}
            </span>
          </div>
        )}
        {goal.category && !p.reachedAt && !isSubjectOpen(student, goal.category) && (
          <p className="text-amber-900 font-bold">This subject is paused for {student.name}, so the goal cannot move.</p>
        )}
      </li>
    );
  };

  return (
    <section className="panel p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold">Goals</h2>
          <p className="text-slate-600">
            {isTeacher
              ? 'Parents see these goals. Children see only the subject goals.'
              : 'Set by the teacher. Subject goals move when your child finishes a lesson.'}
          </p>
        </div>
        <select
          aria-label="Student"
          value={student.id}
          onChange={(e) => {
            setPickedId(e.target.value);
            setEditing(null);
          }}
          className="touch-target px-3 rounded-xl border border-slate-300 font-bold"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {isTeacher &&
        (editing ? (
          <GoalForm
            key={editing === 'new' ? `new-${student.id}` : editing.id}
            goal={editing === 'new' ? null : editing}
            studentId={student.id}
            subjects={SUBJECTS.filter(
              (c) => isSubjectOpen(student, c) || (editing !== 'new' && editing.category === c)
            )}
            lessonCount={(c) => lessons.filter((l) => l.category === c && l.is_enabled).length}
            onSave={async (g) => {
              if (await attempt(() => saveGoal(g))) setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <button type="button" onClick={() => setEditing('new')} className="btn-step px-5 flex items-center gap-2">
            <Plus className="w-5 h-5" /> Add a goal
          </button>
        ))}

      {list.length === 0 && (
        <p className="text-slate-700">
          {isTeacher ? `No goals for ${student.name} yet.` : 'The teacher has not set a goal yet.'}
        </p>
      )}
      {open.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xl font-extrabold">Working on</h3>
          <ul className="space-y-3">{open.map(row)}</ul>
        </div>
      )}
      {reached.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xl font-extrabold">Reached</h3>
          <ul className="space-y-3">{reached.map(row)}</ul>
        </div>
      )}
    </section>
  );
};

const GoalForm: React.FC<{
  goal: LearningGoal | null;
  studentId: string;
  subjects: ModuleCategory[];
  lessonCount: (c: ModuleCategory) => number;
  onSave: (goal: LearningGoal) => Promise<void>;
  onCancel: () => void;
}> = ({ goal, studentId, subjects, lessonCount, onSave, onCancel }) => {
  const [kind, setKind] = useState<string>(goal ? goal.category || OWN_WORDS : subjects[0] || OWN_WORDS);
  const [target, setTarget] = useState(String(goal?.target || 5));
  const [title, setTitle] = useState(goal?.title || '');
  const [due, setDue] = useState(goal?.due_date || inDays(28));
  const [busy, setBusy] = useState(false);
  const category = kind === OWN_WORDS ? null : (kind as ModuleCategory);
  const most = category ? Math.max(1, lessonCount(category)) : 1;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await onSave({
      id: goal?.id || `goal-${crypto.randomUUID()}`,
      student_id: studentId,
      category,
      target: category ? Number(target) : null,
      title: category ? '' : title.trim(),
      due_date: due,
      achieved_at: null,
      created_at: goal?.created_at || new Date().toISOString(),
    });
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="rounded-2xl bg-slate-50 border border-slate-200 p-4 grid sm:grid-cols-2 gap-4">
      <label className="space-y-1">
        <span className="block font-bold">Goal for</span>
        {/* The kind stays fixed once set, so progress is not lost by accident */}
        <select value={kind} disabled={!!goal} onChange={(e) => setKind(e.target.value)} className={field}>
          {subjects.map((c) => (
            <option key={c} value={c}>
              {MODULE_METADATA[c].title}
            </option>
          ))}
          <option value={OWN_WORDS}>Something else, in my own words</option>
        </select>
      </label>
      <label className="space-y-1">
        <span className="block font-bold">Reach it by</span>
        <input
          type="date"
          required
          min={dateOnly(new Date())}
          value={due}
          onChange={(e) => setDue(e.target.value)}
          className={field}
        />
      </label>
      {category ? (
        <label className="space-y-1">
          <span className="block font-bold">Lessons to finish (up to {most})</span>
          <input
            type="number"
            required
            min={1}
            max={most}
            step={1}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className={field}
          />
        </label>
      ) : (
        <label className="space-y-1 sm:col-span-2">
          <span className="block font-bold">The goal</span>
          <input
            type="text"
            required
            pattern=".*\S.*"
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Washes hands before lunch without a reminder"
            className={field}
          />
          <span className="block text-sm text-slate-600">You mark this one as reached yourself.</span>
        </label>
      )}
      <div className="sm:col-span-2 flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn-step px-6">
          Save goal
        </button>
        <button type="button" onClick={onCancel} className="touch-target px-4 font-bold text-slate-700 cursor-pointer">
          Cancel
        </button>
      </div>
    </form>
  );
};
