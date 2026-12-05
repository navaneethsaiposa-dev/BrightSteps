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
import { AlertCircle, CheckCircle2, Clock, TrendingUp } from 'lucide-react';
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
    const chronological = [...filteredRecords].sort(
      (a, b) => new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime()
    );
    return chronological.map((r, idx) => ({
      label: new Date(r.completed_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      }) + ` (#${idx + 1})`,
      score: r.score,
      activity: r.activity_name,
    }));
  }, [filteredRecords]);

  // Totals & Difficult topics computed directly from real records
  const stats = useMemo(() => {
    const totalAttempts = filteredRecords.reduce((s, r) => s + r.attempts, 0);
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
      totalAttempts,
      correctAnswers,
      incorrectAnswers,
      avgTime,
      difficultTopics: byCategory.filter((t) => t.wrong > 0 || t.avg < 90).slice(0, 3),
    };
  }, [filteredRecords]);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-lg font-extrabold text-slate-900">Learning Progress Analytics</h2>
        <div className="flex flex-wrap gap-3">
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

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-emerald-700 text-xs font-bold uppercase">
            <CheckCircle2 className="w-4 h-4" /> Correct Answers
          </div>
          <p className="text-2xl font-black mt-1">{stats.correctAnswers}</p>
        </div>
        <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-amber-700 text-xs font-bold uppercase">
            <AlertCircle className="w-4 h-4" /> Practice Retries
          </div>
          <p className="text-2xl font-black mt-1">{stats.incorrectAnswers}</p>
        </div>
        <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sky-700 text-xs font-bold uppercase">
            <TrendingUp className="w-4 h-4" /> Total Attempts
          </div>
          <p className="text-2xl font-black mt-1">{stats.totalAttempts}</p>
        </div>
        <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-violet-700 text-xs font-bold uppercase">
            <Clock className="w-4 h-4" /> Avg Time / Activity
          </div>
          <p className="text-2xl font-black mt-1">{stats.avgTime}s</p>
        </div>
      </div>

      {filteredRecords.length === 0 ? (
        <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600 font-semibold">
          No learning records match this filter yet. Complete a student activity to see live charts!
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Domain Progress Bar Chart */}
          <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-extrabold text-slate-900 mb-4">
              Average Score by Learning Domain (%)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={domainData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="domain" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={50} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="avgScore" name="Avg Score (%)" fill="#4A90E2" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Improvement Over Time */}
          <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-extrabold text-slate-900 mb-4">
              Improvement Over Time (Scores)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timelineData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score (%)"
                    stroke="#58CC7A"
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
      <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-5">
        <h3 className="font-extrabold text-slate-900 mb-3">
          Topics Recommended for Extra Support
        </h3>
        {stats.difficultTopics.length === 0 ? (
          <p className="text-sm text-emerald-700 font-semibold">
            Great steady progress across all practiced topics!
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
                  Avg Score: {topic.avg}% • Retries: {topic.wrong}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
