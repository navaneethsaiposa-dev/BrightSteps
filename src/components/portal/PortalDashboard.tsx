import React, { useMemo, useState } from 'react';
import {
  Activity as ActivityIcon,
  BarChart3,
  BookOpen,
  CheckCircle2,
  History,
  MessageCircle,
  LayoutDashboard,
  Redo2,
  RefreshCw,
  RotateCcw,
  Target,
  Undo2,
  UserCog,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { dataService } from '../../services/dataService';
import { AccountsPanel } from './AccountsPanel';
import { AnalyticsPanel } from './AnalyticsPanel';
import { GoalsPanel } from './GoalsPanel';
import { LessonManagerPanel } from './LessonManagerPanel';
import { NotesPanel } from './NotesPanel';
import { StudentManagerPanel } from './StudentManagerPanel';

type PortalTab = 'overview' | 'students' | 'goals' | 'analytics' | 'history' | 'notes' | 'lessons' | 'accounts';

export const PortalDashboard: React.FC = () => {
  const {
    currentUser,
    students,
    records,
    rewards,
    signOut,
    refreshAll,
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    undo,
    redo,
  } = useApp();
  const [activeTab, setActiveTab] = useState<PortalTab>(currentUser?.role === 'admin' ? 'accounts' : 'overview');
  const [historyStudentFilter, setHistoryStudentFilter] = useState<string>('all');

  const isAdmin = currentUser?.role === 'admin';
  // Admins can do everything a teacher can
  const isTeacher = isAdmin || currentUser?.role === 'teacher';

  // Scoped records for visible students
  const visibleStudentIds = useMemo(() => new Set(students.map((s) => s.id)), [students]);
  const scopedRecords = useMemo(
    () => records.filter((r) => visibleStudentIds.has(r.student_id)),
    [records, visibleStudentIds]
  );

  const overviewStats = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const activeLearners = new Set(
      scopedRecords
        .filter((r) => new Date(r.completed_at).getTime() > weekAgo)
        .map((r) => r.student_id)
    ).size;
    const completedLessons = scopedRecords.filter(
      (r) => r.completion_status === 'completed'
    ).length;
    const avgScore =
      scopedRecords.length > 0
        ? Math.round(
            scopedRecords.reduce((sum, r) => sum + r.score, 0) / scopedRecords.length
          )
        : 0;
    return {
      totalStudents: students.length,
      activeLearners,
      completedLessons,
      avgScore,
    };
  }, [students.length, scopedRecords]);

  const filteredHistory = useMemo(
    () =>
      historyStudentFilter === 'all'
        ? scopedRecords
        : scopedRecords.filter((r) => r.student_id === historyStudentFilter),
    [scopedRecords, historyStudentFilter]
  );

  const getStudentName = (id: string) =>
    students.find((s) => s.id === id)?.name || 'Learner';

  const navItems: Array<{ id: PortalTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-5 h-5" /> },
    ...(isAdmin
      ? [{ id: 'accounts' as const, label: 'Accounts', icon: <UserCog className="w-5 h-5" /> }]
      : []),
    { id: 'students', label: isTeacher ? 'Students' : 'My Child', icon: <Users className="w-5 h-5" /> },
    { id: 'goals', label: 'Goals', icon: <Target className="w-5 h-5" /> },
    { id: 'analytics', label: 'Progress', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'history', label: 'History', icon: <History className="w-5 h-5" /> },
    { id: 'notes', label: 'Notes', icon: <MessageCircle className="w-5 h-5" /> },
    { id: 'lessons', label: 'Lessons', icon: <BookOpen className="w-5 h-5" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Desktop Sidebar / Mobile Tab Bar */}
        <aside className="lg:w-64 shrink-0 space-y-4">
          <div className="panel p-4 space-y-3">
            <div>
              <p className="font-extrabold text-lg leading-tight truncate">{currentUser?.name}</p>
              <p className="text-sm text-slate-600 capitalize">{currentUser?.role}</p>
            </div>

            <nav aria-label="Portal Navigation" className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`touch-target px-3.5 py-2.5 rounded-2xl font-bold text-sm flex items-center gap-2.5 shrink-0 cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              ))}
            </nav>

            <div className="pt-2 border-t border-slate-100 flex lg:flex-col gap-2">
              {!dataService.isCloudMode() && (
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm('Reset all demo data in this browser?')) return;
                    dataService.resetDemoData();
                    signOut();
                  }}
                  className="touch-target px-3 rounded-xl text-slate-700 hover:bg-slate-100 font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" /> Reset demo
                </button>
              )}
              <button
                type="button"
                onClick={() => refreshAll(true)}
                className="touch-target px-3 rounded-xl text-slate-700 hover:bg-slate-100 font-bold text-sm flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 space-y-6">
          {(canUndo || canRedo) && (
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => undo()}
                disabled={!canUndo}
                title={undoLabel}
                className="touch-target px-4 rounded-xl bg-white border border-slate-300 font-bold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Undo2 className="w-4 h-4" /> Undo
              </button>
              <button
                type="button"
                onClick={() => redo()}
                disabled={!canRedo}
                title={redoLabel}
                className="touch-target px-4 rounded-xl bg-white border border-slate-300 font-bold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Redo2 className="w-4 h-4" /> Redo
              </button>
              {canUndo && <span className="text-sm text-slate-600">{undoLabel}</span>}
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <h1 className="text-3xl sm:text-4xl font-extrabold">Overview</h1>
              <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  [isTeacher ? 'Students' : 'Children', overviewStats.totalStudents],
                  ['Learned this week', overviewStats.activeLearners],
                  ['Lessons completed', overviewStats.completedLessons],
                  ['Average score', `${overviewStats.avgScore}%`],
                ].map(([label, value]) => (
                  <div key={label} className="panel p-5">
                    <dt className="text-sm text-slate-600">{label}</dt>
                    <dd className="text-4xl font-extrabold leading-tight mt-1">{value}</dd>
                  </div>
                ))}
              </dl>

              {/* Recent Activities */}
              <div className="panel p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <ActivityIcon className="w-5 h-5 text-sky-600" />
                    Latest activities
                  </h2>
                  <span className="text-xs font-bold text-slate-500">
                    {rewards.filter((r) => visibleStudentIds.has(r.student_id)).length} rewards earned
                  </span>
                </div>

                {scopedRecords.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    Nothing yet. Results appear here after a student plays an activity.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {scopedRecords.slice(0, 6).map((rec) => (
                      <div
                        key={rec.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-slate-900 text-sm">
                            {getStudentName(rec.student_id)} — {rec.activity_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {new Date(rec.completed_at).toLocaleString()}, {rec.attempts}{' '}
                            {rec.attempts === 1 ? 'try' : 'tries'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-extrabold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {rec.score}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'accounts' && isAdmin && <AccountsPanel />}

          {activeTab === 'students' && (
            <StudentManagerPanel isTeacher={isTeacher} records={scopedRecords} />
          )}

          {activeTab === 'goals' && <GoalsPanel isTeacher={isTeacher} />}

          {activeTab === 'analytics' && (
            <AnalyticsPanel students={students} records={scopedRecords} />
          )}

          {activeTab === 'history' && (
            <div className="panel p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-slate-900">Activity History</h2>
                <select
                  aria-label="Filter activity history by student"
                  value={historyStudentFilter}
                  onChange={(e) => setHistoryStudentFilter(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                >
                  <option value="all">All Students</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-600">
                      <th className="py-3 pr-4">Student</th>
                      <th className="py-3 pr-4">Activity</th>
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Attempts</th>
                      <th className="py-3 pr-4">Score</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredHistory.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-3 pr-4 font-bold">{getStudentName(rec.student_id)}</td>
                        <td className="py-3 pr-4">{rec.activity_name}</td>
                        <td className="py-3 pr-4 text-slate-600">
                          {new Date(rec.completed_at).toLocaleDateString()}
                        </td>
                        <td className="py-3 pr-4">{rec.attempts}</td>
                        <td className="py-3 pr-4 font-extrabold text-sky-700">{rec.score}%</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              rec.completion_status === 'completed'
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {rec.completion_status === 'completed' ? 'Completed' : 'Needs practice'}
                          </span>
                        </td>
                        <td className="py-3 text-slate-600">{rec.time_taken}s</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'notes' && <NotesPanel />}

          {activeTab === 'lessons' && <LessonManagerPanel isTeacher={isTeacher} />}
        </main>
      </div>
    </div>
  );
};
