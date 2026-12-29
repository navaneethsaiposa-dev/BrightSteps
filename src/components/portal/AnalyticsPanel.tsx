import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { MODULE_METADATA } from '../../data/seedLessons';
import { LearningRecord, ModuleCategory, StudentProfile } from '../../types/database';

interface AnalyticsPanelProps {
  students: StudentProfile[];
  records: LearningRecord[];
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({ students, records }) => {
  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [daysFilter, setDaysFilter] = useState<'all' | '7' | '30'>('all');

  const filteredRecords = useMemo(() => {
    const now = Date.now();
    return records.filter((r) => {
      if (studentFilter !== 'all' && r.student_id !== studentFilter) return false;
      if (daysFilter !== 'all') {
        const diffDays = (now - new Date(r.completed_at).getTime()) / (1000 * 60 * 60 * 24);
        if (diffDays > Number(daysFilter)) return false;
      }
      return true;
    });
  }, [records, studentFilter, daysFilter]);

  // Separate progress for Literacy, Numeracy, Shapes & Colours, Everyday Objects, Daily-Life Skills
  const domainData = useMemo(() => {
    const groups = [
      { name: 'Literacy', cats: ['alphabets'] as ModuleCategory[] },
      { name: 'Numeracy', cats: ['numbers'] as ModuleCategory[] },
      { name: 'Shapes & Colours', cats: ['shapes', 'colours'] as ModuleCategory[] },
      { name: 'Everyday Objects', cats: ['objects'] as ModuleCategory[] },
      { name: 'Daily-Life Skills', cats: ['daily_life'] as ModuleCategory[] },
    ];

    return groups.map((g) => {
      const matching = filteredRecords.filter((r) => g.cats.includes(r.category));
      const avgScore =
        matching.length > 0
          ? Math.round(matching.reduce((s, r) => s + r.score, 0) / matching.length)
          : 0;
      return {
        domain: g.name,
        avgScore,
        completed: matching.length,
      };
    });
  }, [filteredRecords]);

  // Improvement over time
  const timelineData = useMemo(() => {
    const days = new Map<string, { label: string; total: number; count: number }>();
    const oldestFirst = [...filteredRecords].sort((x, y) => x.completed_at.localeCompare(y.completed_at));
    for (const r of oldestFirst) {
      const date = new Date(r.completed_at);
      const day = days.get(date.toDateString()) || {
        label: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        total: 0,
        count: 0,
      };
      day.total += r.score;
      day.count += 1;
      days.set(date.toDateString(), day);
    }
    return [...days.values()].map((d) => ({ label: d.label, score: Math.round(d.total / d.count) }));
  }, [filteredRecords]);

  // Totals & Difficult topics computed directly from real records
  const stats = useMemo(() => {
    const correctAnswers = filteredRecords.reduce((s, r) => s + r.correct_count, 0);
    const incorrectAnswers = filteredRecords.reduce((s, r) => s + r.incorrect_count, 0);
    const avgTime =
      filteredRecords.length > 0
        ? Math.round(
            filteredRecords.reduce((s, r) => s + r.time_taken, 0) / filteredRecords.length
          )
        : 0;

    // Frequently difficult topics: categories with highest incorrect ratio or lowest avg score
    const byCategory = (Object.keys(MODULE_METADATA) as ModuleCategory[])
      .map((cat) => {
        const list = filteredRecords.filter((r) => r.category === cat);
        if (list.length === 0) return null;
        const avg = Math.round(list.reduce((s, r) => s + r.score, 0) / list.length);
        const wrong = list.reduce((s, r) => s + r.incorrect_count, 0);
        return { title: MODULE_METADATA[cat].title, avg, wrong, count: list.length };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.avg - b.avg || b.wrong - a.wrong);

    return {
      correctAnswers,
      incorrectAnswers,
      avgTime,
      difficultTopics: byCategory.filter((t) => t.avg < 80).slice(0, 3),
    };
  }, [filteredRecords]);

  const downloadCsv = () => {
    const name = (id: string) => students.find((st) => st.id === id)?.name || '';
    // A leading = + - or @ would run as a formula in Excel
    const cell = (v: string | number) =>
      `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const rows = [
      ['Student', 'Date', 'Subject', 'Activity', 'Score', 'Tries', 'Seconds', 'Result'],
      ...filteredRecords.map((r) => [
        name(r.student_id),
        new Date(r.completed_at).toLocaleString(),
        MODULE_METADATA[r.category].title,
        r.activity_name,
        r.score,
        r.attempts,
        r.time_taken,
        r.completion_status === 'completed' ? 'Completed' : 'Needs practice',
      ]),
    ];
    const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], {
      type: 'text/csv',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'brightsteps-progress.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="panel p-4 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-extrabold text-slate-900">Progress report</h2>
        <div className="flex flex-wrap gap-3 no-print">
          <button
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={downloadCsv}
            className="touch-target px-4 rounded-xl border border-slate-300 font-bold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-4 h-4" /> Download
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="touch-target px-4 rounded-xl border border-slate-300 font-bold text-sm flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print
          </button>
          <select
            aria-label="Filter analytics by student"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
          >
            <option value="all">All Assigned Students</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter analytics by date range"
            value={daysFilter}
            onChange={(e) => setDaysFilter(e.target.value as 'all' | '7' | '30')}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
          >
            <option value="all">All Time</option>
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
          </select>
        </div>
      </div>

      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Activities played', filteredRecords.length],
          ['Right answers', stats.correctAnswers],
          ['Extra tries', stats.incorrectAnswers],
          ['Average time', `${stats.avgTime}s`],
        ].map(([label, value]) => (
          <div key={label} className="panel p-5">
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="text-4xl font-extrabold leading-tight mt-1">{value}</dd>
          </div>
        ))}
      </dl>

      {filteredRecords.length === 0 ? (
        <div className="panel p-8 text-center text-slate-600 font-semibold">
          Nothing here yet. Results appear after a student plays an activity.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Domain Progress Bar Chart */}
          <div className="panel p-5">
            <h3 className="font-extrabold text-slate-900 mb-4">
              Average score by subject
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={domainData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-slate-200)" />
                  <XAxis dataKey="domain" tick={{ fontSize: 12, fill: 'var(--color-slate-700)' }} interval={0} angle={-12} textAnchor="end" height={50} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: 'var(--color-slate-700)' }} />
                  <Tooltip contentStyle={{ background: 'var(--color-white)', color: 'var(--color-slate-900)', borderRadius: 12, border: '1px solid var(--color-slate-200)' }} />
                  <Bar dataKey="avgScore" name="Avg Score (%)" fill="var(--color-sky-600)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Improvement Over Time */}
          <div className="panel p-5">
            <h3 className="font-extrabold text-slate-900 mb-4">
              Average score each day
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timelineData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-slate-200)" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--color-slate-700)' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: 'var(--color-slate-700)' }} />
                  <Tooltip contentStyle={{ background: 'var(--color-white)', color: 'var(--color-slate-900)', borderRadius: 12, border: '1px solid var(--color-slate-200)' }} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score (%)"
                    stroke="var(--color-emerald-600)"
                    strokeWidth={3}
                    dot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Topics Needing Gentle Support */}
      <div className="panel p-5">
        <h3 className="font-extrabold text-slate-900 mb-3">
          Subjects that need more practice
        </h3>
        {stats.difficultTopics.length === 0 ? (
          <p className="text-sm text-emerald-700 font-semibold">
            No subject needs extra practice right now.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {stats.difficultTopics.map((topic) => (
              <div
                key={topic.title}
                className="p-3.5 rounded-xl bg-amber-50 border border-amber-200"
              >
                <p className="font-bold text-slate-900">{topic.title}</p>
                <p className="text-xs text-slate-700 mt-1">
                  Average {topic.avg}%, {topic.wrong} extra tries
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
