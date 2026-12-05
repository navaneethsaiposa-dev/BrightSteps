import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Edit3, Plus, Power } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MODULE_METADATA } from '../../data/seedLessons';
import { DifficultyLevel, Lesson, ModuleCategory } from '../../types/database';

interface LessonManagerPanelProps {
  isTeacher: boolean;
}

export const LessonManagerPanel: React.FC<LessonManagerPanelProps> = ({ isTeacher }) => {
  const { lessons, activities, createCustomLesson, updateLessonItem, toggleActivityEnabled } =
    useApp();

  const [categoryFilter, setCategoryFilter] = useState<ModuleCategory | 'all'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ModuleCategory>('objects');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('beginner');
  const [visualKey, setVisualKey] = useState('apple');
  const [audioText, setAudioText] = useState('');

  const filteredLessons = useMemo(
    () =>
      categoryFilter === 'all'
        ? lessons
        : lessons.filter((l) => l.category === categoryFilter),
    [lessons, categoryFilter]
  );

  const openAdd = () => {
    setEditingLesson(null);
    setTitle('');
    setCategory('objects');
    setDescription('');
    setDifficulty('beginner');
    setVisualKey('apple');
    setAudioText('');
    setShowAdd(true);
  };

  const openEdit = (l: Lesson) => {
    setEditingLesson(l);
    setTitle(l.title);
    setCategory(l.category);
    setDescription(l.description);
    setDifficulty(l.difficulty_level);
    setVisualKey(l.lesson_content.visualKey);
    setAudioText(l.audio_reference);
    setShowAdd(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (editingLesson) {
      await updateLessonItem({
        ...editingLesson,
        title: title.trim(),
        category,
        description: description.trim(),
        difficulty_level: difficulty,
        audio_reference: audioText.trim() || `${title.trim()}. ${description.trim()}`,
        lesson_content: {
          ...editingLesson.lesson_content,
          primaryLabel: title.trim(),
          oneLineExplanation: description.trim(),
          visualKey,
        },
      });
    } else {
      await createCustomLesson({
        title: title.trim(),
        category,
        sub_category: MODULE_METADATA[category].title,
        description: description.trim() || 'Custom teacher lesson',
        difficulty_level: difficulty,
        lesson_content: {
          primaryLabel: title.trim(),
          oneLineExplanation: description.trim(),
          visualType:
            category === 'alphabets'
              ? 'alphabet'
              : category === 'numbers'
                ? 'number'
                : category === 'shapes'
                  ? 'shape'
                  : category === 'colours'
                    ? 'colour'
                    : category === 'daily_life'
                      ? 'daily_life'
                      : 'object',
          visualKey,
        },
        audio_reference: audioText.trim() || `${title.trim()}. ${description.trim()}`,
        image_reference: visualKey,
        is_enabled: true,
      });
    }
    setShowAdd(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Lesson & Activity Management</h2>
          <p className="text-sm text-slate-600">
            {lessons.length} total lessons ({lessons.filter((l) => l.is_enabled).length} enabled).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter lessons by module"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ModuleCategory | 'all')}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
          >
            <option value="all">All Categories</option>
            {(Object.keys(MODULE_METADATA) as ModuleCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {MODULE_METADATA[cat].title}
              </option>
            ))}
          </select>

          {isTeacher && (
            <button
              type="button"
              onClick={openAdd}
              className="touch-target px-4 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Lesson
            </button>
          )}
        </div>
      </div>

      {showAdd && isTeacher && (
        <form
          onSubmit={handleSave}
          className="bs-surface bg-white rounded-3xl border-2 border-sky-200 p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-lg">
              {editingLesson ? `Edit Lesson: ${editingLesson.title}` : 'Create New Lesson'}
            </h3>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="text-sm font-bold text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Lesson Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Mango"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ModuleCategory)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white"
              >
                {(Object.keys(MODULE_METADATA) as ModuleCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {MODULE_METADATA[cat].title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Illustration Key
              </label>
              <select
                value={visualKey}
                onChange={(e) => setVisualKey(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="apple">Apple</option>
                <option value="banana">Banana</option>
                <option value="dog">Dog</option>
                <option value="cat">Cat</option>
                <option value="car">Car</option>
                <option value="book">Book</option>
                <option value="circle">Circle</option>
                <option value="star">Star</option>
                <option value="wash_hands">Washing Hands</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Simple Explanation / Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="One simple line for the student"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Voice Narration Script
              </label>
              <input
                type="text"
                value={audioText}
                onChange={(e) => setAudioText(e.target.value)}
                placeholder="Text spoken aloud when student taps Hear"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Save Lesson
          </button>
        </form>
      )}

      {/* Lesson List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredLessons.map((lesson) => {
          const lessonActivities = activities.filter((a) => a.lesson_id === lesson.id);
          return (
            <div
              key={lesson.id}
              className={`bs-surface bg-white rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                lesson.is_enabled ? 'border-slate-200' : 'border-slate-200 opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 text-[11px] font-bold">
                      {MODULE_METADATA[lesson.category].shortTitle}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold capitalize">
                      {lesson.difficulty_level}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-sky-600 shrink-0" />
                    <span className="truncate">{lesson.title}</span>
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">{lesson.description}</p>
                </div>

                {isTeacher && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(lesson)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      aria-label={`Edit ${lesson.title}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateLessonItem({ ...lesson, is_enabled: !lesson.is_enabled })
                      }
                      className={`p-2 rounded-xl cursor-pointer ${
                        lesson.is_enabled
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                      aria-label={
                        lesson.is_enabled
                          ? `Disable ${lesson.title}`
                          : `Enable ${lesson.title}`
                      }
                      title={lesson.is_enabled ? 'Lesson Enabled' : 'Lesson Disabled'}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {lessonActivities.length > 0 && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-600">
                    Activities ({lessonActivities.length}):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {lessonActivities.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        disabled={!isTeacher}
                        onClick={() => toggleActivityEnabled(act)}
                        className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer disabled:cursor-default ${
                          act.is_enabled
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200 line-through'
                        }`}
                      >
                        {act.activity_type.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
