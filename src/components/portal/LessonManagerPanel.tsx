import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PHOTO_NAMES } from '../../data/photoNames';
import { PICTURES } from '../../data/pictures';
import { MODULE_METADATA } from '../../data/seedLessons';
import { DailyStep, DifficultyLevel, Lesson, LessonContent, ModuleCategory } from '../../types/database';
import { Picture, VisualIllustration } from '../common/VisualIllustration';

const SUBJECTS = Object.keys(MODULE_METADATA) as ModuleCategory[];
const SHAPE_KEYS = ['circle', 'square', 'rectangle', 'triangle', 'star', 'oval'];
const PICTURE_KEYS = [...new Set([...PHOTO_NAMES, ...Object.keys(PICTURES)])].filter((k) => !/^(ui|real)_/.test(k));
const VISUAL_TYPE: Record<ModuleCategory, LessonContent['visualType']> = {
  alphabets: 'alphabet',
  numbers: 'number',
  shapes: 'shape',
  colours: 'colour',
  objects: 'object',
  daily_life: 'daily_life',
};
const field = 'w-full px-3.5 py-2.5 rounded-xl border border-slate-300';
const label = 'block text-sm font-bold mb-1';

const isCustom = (l: Lesson) => l.id.startsWith('lesson-custom-');

const PicturePicker: React.FC<{ value: string; keys: string[]; onChange: (k: string) => void }> = ({
  value,
  keys,
  onChange,
}) => {
  const [query, setQuery] = useState('');
  const shown = keys.filter((k) => k.replace(/_/g, ' ').includes(query.toLowerCase().trim()));
  return (
    <div>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search pictures"
        aria-label="Search pictures"
        className={field}
      />
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-1.5 max-h-48 overflow-y-auto p-1">
        {shown.map((k) => (
          <button
            key={k}
            type="button"
            title={k.replace(/_/g, ' ')}
            aria-label={k.replace(/_/g, ' ')}
            aria-pressed={value === k}
            onClick={() => onChange(k)}
            className={`aspect-square rounded-xl flex items-center justify-center cursor-pointer ${
              value === k ? 'bg-sky-100 ring-3 ring-sky-600' : 'hover:bg-slate-100'
            }`}
          >
            {SHAPE_KEYS.includes(k) ? <VisualIllustration visualKey={k} size="sm" /> : <Picture name={k} className="w-12 h-12" />}
          </button>
        ))}
        {shown.length === 0 && <p className="col-span-full text-sm text-slate-600">No picture with that name.</p>}
      </div>
    </div>
  );
};

const LessonForm: React.FC<{ lesson: Lesson | null; onClose: () => void }> = ({ lesson, onClose }) => {
  const { createCustomLesson, updateLessonItem, attempt } = useApp();
  const old = lesson?.lesson_content;
  const [title, setTitle] = useState(lesson?.title || '');
  const [category, setCategory] = useState<ModuleCategory>(lesson?.category || 'objects');
  const [description, setDescription] = useState(old?.oneLineExplanation || lesson?.description || '');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(lesson?.difficulty_level || 'beginner');
  const [visualKey, setVisualKey] = useState(old?.visualKey || 'mango');
  const [colourHex, setColourHex] = useState(old?.colourHex || '#ec4899');
  const [letter, setLetter] = useState(old?.primaryLabel || '');
  const [number, setNumber] = useState(old?.numericValue || 1);
  const [audioText, setAudioText] = useState(lesson?.audio_reference || '');
  const [steps, setSteps] = useState<Array<{ title: string; visualKey: string }>>(
    old?.steps?.map((s) => ({ title: s.title, visualKey: s.visualKey })) || [
      { title: '', visualKey: 'step_tidy' },
      { title: '', visualKey: 'step_tidy' },
    ]
  );
  const [stepPicture, setStepPicture] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const name = title.trim();
    const filled = steps.filter((s) => s.title.trim());
    if (category === 'daily_life' && filled.length < 2) {
      setError('Please write at least two steps.');
      return;
    }
    // The big letter or number is separate from the title, so renaming a lesson never loses it
    const primaryLabel =
      category === 'alphabets' ? letter.trim() : category === 'numbers' ? String(number) : name;
    const content: LessonContent = {
      ...old,
      primaryLabel,
      oneLineExplanation: description.trim(),
      visualType: VISUAL_TYPE[category],
      visualKey: category === 'colours' ? old?.visualKey || `colour_${colourHex}` : visualKey,
      colourHex: category === 'colours' ? colourHex : undefined,
      numericValue: category === 'numbers' ? number : undefined,
      steps:
        category === 'daily_life'
          ? filled.map(
              (s, i): DailyStep => ({
                ...(old?.steps?.[i]?.title === s.title ? old.steps[i] : { instruction: s.title, audioText: `Step ${i + 1}: ${s.title}.` }),
                stepNumber: i + 1,
                title: s.title.trim(),
                visualKey: s.visualKey,
              })
            )
          : undefined,
    };
    const shared = {
      title: name,
      category,
      description: description.trim() || name,
      difficulty_level: difficulty,
      lesson_content: content,
      audio_reference: audioText.trim() || `${name}. ${description.trim()}`,
      image_reference: content.visualKey,
    };
    setBusy(true);
    const ok = await attempt(() =>
      lesson
        ? updateLessonItem({ ...lesson, ...shared })
        : createCustomLesson({ ...shared, sub_category: 'More', is_enabled: true })
    );
    setBusy(false);
    if (ok) onClose();
    else setError('This was not saved. Please check your internet and try again.');
  };

  return (
    <form onSubmit={save} className="panel p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-extrabold">{lesson ? 'Edit lesson' : 'New lesson'}</h3>
        <button type="button" onClick={onClose} aria-label="Close" className="touch-target flex items-center justify-center rounded-xl hover:bg-slate-100 cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <label className="block">
            <span className={label}>Subject</span>
            <select value={category} disabled={Boolean(lesson)} onChange={(e) => setCategory(e.target.value as ModuleCategory)} className={`${field} disabled:opacity-60`}>
              {SUBJECTS.map((c) => (
                <option key={c} value={c}>
                  {MODULE_METADATA[c].title}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={label}>Lesson name</span>
            <input required maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mango" className={field} />
          </label>
          {category === 'alphabets' && (
            <label className="block">
              <span className={label}>Big letter to show</span>
              <input required maxLength={2} value={letter} onChange={(e) => setLetter(e.target.value)} className={field} />
            </label>
          )}
          {category === 'numbers' && (
            <label className="block">
              <span className={label}>How many to count (1 to 20)</span>
              <input required type="number" min={1} max={20} value={number} onChange={(e) => setNumber(Number(e.target.value))} className={field} />
            </label>
          )}
          <label className="block">
            <span className={label}>One easy sentence</span>
            <input maxLength={140} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="A sweet yellow fruit." className={field} />
          </label>
          <label className="block">
            <span className={label}>Words to read aloud</span>
            <input maxLength={240} value={audioText} onChange={(e) => setAudioText(e.target.value)} placeholder="Leave empty to read the name and sentence" className={field} />
          </label>
          <label className="block">
            <span className={label}>Level</span>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)} className={field}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
        </div>

        <div className="space-y-4">
          {category === 'colours' ? (
            <label className="block">
              <span className={label}>Colour</span>
              <input type="color" value={colourHex} onChange={(e) => setColourHex(e.target.value)} className="w-28 h-16 rounded-xl border border-slate-300 cursor-pointer" />
            </label>
          ) : (
            <div>
              <p className={label}>Picture</p>
              <PicturePicker value={visualKey} keys={category === 'shapes' ? SHAPE_KEYS : PICTURE_KEYS} onChange={setVisualKey} />
            </div>
          )}
          {category === 'daily_life' && (
            <div className="space-y-2">
              <p className={label}>Steps, in order</p>
              {steps.map((s, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex gap-2 items-center">
                    <span className="font-extrabold w-5">{i + 1}</span>
                    <button
                      type="button"
                      onClick={() => setStepPicture(stepPicture === i ? null : i)}
                      aria-label={`Picture for step ${i + 1}`}
                      aria-expanded={stepPicture === i}
                      className="touch-target rounded-xl border border-slate-300 flex items-center justify-center cursor-pointer"
                    >
                      <Picture name={s.visualKey} />
                    </button>
                    <input
                      aria-label={`Step ${i + 1}`}
                      maxLength={60}
                      value={s.title}
                      onChange={(e) => setSteps(steps.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                      className={field}
                    />
                    {steps.length > 2 && (
                      <button type="button" aria-label={`Remove step ${i + 1}`} onClick={() => setSteps(steps.filter((_, j) => j !== i))} className="touch-target flex items-center justify-center cursor-pointer">
                        <X className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                  {stepPicture === i && (
                    <PicturePicker
                      value={s.visualKey}
                      keys={PICTURE_KEYS}
                      onChange={(k) => {
                        setSteps(steps.map((x, j) => (j === i ? { ...x, visualKey: k } : x)));
                        setStepPicture(null);
                      }}
                    />
                  )}
                </div>
              ))}
              {steps.length < 8 && (
                <button type="button" onClick={() => setSteps([...steps, { title: '', visualKey: 'step_tidy' }])} className="touch-target font-bold text-sky-700 hover:underline cursor-pointer">
                  Add a step
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="p-3 rounded-xl bg-amber-100 text-amber-950 font-bold">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-step px-8">
        {busy ? 'Saving...' : 'Save lesson'}
      </button>
    </form>
  );
};

export const LessonManagerPanel: React.FC<{ isTeacher: boolean }> = ({ isTeacher }) => {
  const { lessons, activities, updateLessonItem, toggleActivityEnabled, deleteCustomLesson, attempt } = useApp();
  const [subject, setSubject] = useState<ModuleCategory>('alphabets');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Lesson | 'new' | null>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lessons.filter((l) => (q ? l.title.toLowerCase().includes(q) : l.category === subject));
  }, [lessons, subject, query]);

  const open = (l: Lesson | 'new') => {
    setEditing(l);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-extrabold">Lessons</h2>
        {isTeacher && !editing && (
          <button type="button" onClick={() => open('new')} className="btn-step px-6 flex items-center gap-2">
            <Plus className="w-5 h-5" /> New lesson
          </button>
        )}
      </div>

      {editing && isTeacher && (
        <LessonForm key={editing === 'new' ? 'new' : editing.id} lesson={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      )}

      <label className="relative block max-w-md">
        <span className="sr-only">Find a lesson</span>
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a lesson" className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-300" />
      </label>

      {!query.trim() && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {SUBJECTS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={subject === c}
              onClick={() => setSubject(c)}
              className={`touch-target shrink-0 px-4 rounded-full font-bold cursor-pointer ${
                subject === c ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
              }`}
            >
              {MODULE_METADATA[c].title}
            </button>
          ))}
        </div>
      )}

      <ul className="panel divide-y divide-slate-200">
        {shown.length === 0 && <li className="p-6 text-slate-600">No lessons found.</li>}
        {shown.map((l) => {
          const games = activities.filter((a) => a.lesson_id === l.id);
          return (
            <li key={l.id} className="p-4 flex flex-wrap items-center gap-4">
              <span className={l.is_enabled ? '' : 'grayscale opacity-50'}>
                <VisualIllustration visualKey={l.lesson_content.visualKey} colourHex={l.lesson_content.colourHex} size="sm" />
              </span>
              <div className="flex-1 min-w-44">
                <p className="font-bold">{l.title}</p>
                <p className="text-sm text-slate-600">
                  <span className="capitalize">{l.difficulty_level}</span>
                  {isCustom(l) && ', added by your school'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {[
                  { text: 'Lesson', on: l.is_enabled, flip: () => updateLessonItem({ ...l, is_enabled: !l.is_enabled }) },
                  ...games.map((g) => ({
                    text: g.id.endsWith('-add') ? 'Adding game' : 'Game',
                    on: g.is_enabled,
                    flip: () => toggleActivityEnabled(g),
                  })),
                ].map((t) => (
                  <label key={t.text} className="touch-target flex items-center gap-2 text-sm font-bold cursor-pointer">
                    <input type="checkbox" checked={t.on} disabled={!isTeacher} onChange={() => attempt(t.flip)} className="w-5 h-5 accent-sky-600" />
                    {t.text}
                  </label>
                ))}
                {isTeacher && (
                  <button type="button" onClick={() => open(l)} aria-label={`Edit ${l.title}`} className="touch-target flex items-center justify-center rounded-xl hover:bg-slate-100 cursor-pointer">
                    <Pencil className="w-5 h-5" />
                  </button>
                )}
                {isTeacher && isCustom(l) && (
                  <button
                    type="button"
                    aria-label={`Delete ${l.title}`}
                    onClick={() => window.confirm(`Delete "${l.title}"?`) && attempt(() => deleteCustomLesson(l))}
                    className="touch-target flex items-center justify-center rounded-xl text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
