import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity as ActivityIcon,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Database,
  History,
  LayoutDashboard,
  LogOut,
  Redo2,
  RotateCcw,
  Shield,
  Undo2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { dataService } from '../../services/dataService';
import { supabase } from '../../lib/supabase';
import { AnalyticsPanel } from './AnalyticsPanel';
import { LessonManagerPanel } from './LessonManagerPanel';
import { StudentManagerPanel } from './StudentManagerPanel';

type PortalTab = 'overview' | 'students' | 'analytics' | 'history' | 'lessons' | 'approvals';

type PendingStudentApproval = { id: string; email: string; name: string; created_at: string };

type AdminAccountStats = {
  registered_accounts: number;
  online_accounts: number;
  students: number;
  parents: number;
  teachers: number;
  admins: number;
  online_students: number;
  online_parents: number;
  online_teachers: number;
  as_of: string;
};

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
    historyNotice,
    undo,
    redo,
  } = useApp();
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [historyStudentFilter, setHistoryStudentFilter] = useState<string>('all');
  const [showDbInfo, setShowDbInfo] = useState(false);
  const [adminStats, setAdminStats] = useState<AdminAccountStats | null>(null);
  const [adminStatsError, setAdminStatsError] = useState('');
  const [pendingStudents, setPendingStudents] = useState<PendingStudentApproval[]>([]);
  const [approvalError, setApprovalError] = useState('');
  const [approvalMessage, setApprovalMessage] = useState('');
  const [approvalsLoading, setApprovalsLoading] = useState(false);
  const [approvingStudentId, setApprovingStudentId] = useState<string | null>(null);

  const isTeacher = currentUser?.role === 'teacher';
  const isAdmin = currentUser?.role === 'admin';
  const canManageLearning = isTeacher || isAdmin;

  useEffect(() => {
    const client = supabase;
    if (!isAdmin || !client) return;
    let mounted = true;

    const loadAdminStats = async () => {
      const { data, error } = await client.rpc('get_admin_account_stats');
      if (!mounted) return;
      if (error) {
        setAdminStatsError('Account monitoring is temporarily unavailable.');
        return;
      }
      setAdminStats(data as AdminAccountStats);
      setAdminStatsError('');
    };

    void loadAdminStats();
    const interval = window.setInterval(() => void loadAdminStats(), 30_000);
    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [isAdmin]);

  const loadPendingStudentApprovals = async () => {
    if (!supabase || !isAdmin) return;
    setApprovalsLoading(true);
    setApprovalError('');
    const { data, error } = await supabase.rpc('list_pending_student_approvals');
    if (error) {
      setApprovalError('Could not load pending student approvals. Please refresh or contact the administrator.');
      setApprovalsLoading(false);
      return;
    }
    setPendingStudents((data || []) as PendingStudentApproval[]);
    setApprovalsLoading(false);
  };

  useEffect(() => {
    if (isAdmin && supabase) void loadPendingStudentApprovals();
  }, [isAdmin]);

  const approveStudent = async (student: PendingStudentApproval) => {
    if (!supabase || !isAdmin) return;
    setApprovingStudentId(student.id);
    setApprovalError('');
    setApprovalMessage('');
    const { data, error } = await supabase.rpc('approve_student_email', { target_user_id: student.id });
    if (error || data !== true) {
      setApprovalError(error?.message || 'This student could not be approved. They may already be confirmed.');
    } else {
      setApprovalMessage(`Approved ${student.name} (${student.email}). They can now sign in with their password.`);
      await loadPendingStudentApprovals();
    }
    setApprovingStudentId(null);
  };

  // Keep teacher/admin performance views synchronized with student activity.
  useEffect(() => {
    if (!supabase) return;
    const refresh = () => { void refreshAll(); };
    const channel = supabase
      .channel('brightsteps-learning-records-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'learning_records' }, refresh)
      .subscribe();
    const interval = window.setInterval(refresh, 15000);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      void supabase.removeChannel(channel);
    };
  }, [refreshAll]);

  // Scoped records for visible students
  const visibleStudentIds = useMemo(() => new Set(students.map((s) => s.id)), [students]);
  const scopedRecords = useMemo(
    () => records.filter((r) => visibleStudentIds.has(r.student_id)),
    [records, visibleStudentIds]
  );

  const supportNeededCount = useMemo(() => new Set(scopedRecords.filter((r) => r.completion_status === 'needs_practice').map((r) => r.student_id)).size, [scopedRecords]);

  const overviewStats = useMemo(() => {
    const activeLearners = new Set(scopedRecords.map((r) => r.student_id)).size;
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
    { id: 'students', label: isAdmin ? 'Manage All Learners' : isTeacher ? 'Students' : 'My Child', icon: <Users className="w-5 h-5" /> },
    { id: 'analytics', label: isAdmin ? 'Performance Oversight' : 'Analytics', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'history', label: isAdmin ? 'Activity Audit' : 'Activity History', icon: <History className="w-5 h-5" /> },
    { id: 'lessons', label: isAdmin ? 'Content Decisions' : 'Lessons', icon: <BookOpen className="w-5 h-5" /> },
    ...(isAdmin ? [{ id: 'approvals' as PortalTab, label: 'Student Approvals', icon: <CheckCircle2 className="w-5 h-5" /> }] : []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Desktop Sidebar / Mobile Tab Bar */}
        <aside className="lg:w-64 shrink-0 space-y-4">
          <div className="bs-surface bg-white rounded-3xl border border-slate-200 p-4 shadow-xs space-y-3">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 text-xs font-extrabold uppercase">
                {isAdmin ? 'Administrator Control Center' : `${currentUser?.role || 'Teacher'} Portal`}
              </span>
              <p className="font-extrabold text-slate-900 mt-1.5 truncate">
                {currentUser?.name || 'Educator'}
              </p>
              <p className="text-xs text-slate-500 truncate">{currentUser?.email}</p>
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
              <button
                type="button"
                onClick={() => setShowDbInfo(!showDbInfo)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <Database className="w-4 h-4 text-sky-600" />
                {dataService.isCloudMode() ? 'Supabase Connected' : 'Storage & SQL Info'}
              </button>

              <button
                type="button"
                onClick={signOut}
                className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 space-y-6">
          {/* Portal Quick Action Bar with Undo / Redo */}
          <div className="bs-surface bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => undo()}
                disabled={!canUndo}
                title={undoLabel}
                className="touch-target px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="w-4 h-4" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => redo()}
                disabled={!canRedo}
                title={redoLabel}
                className="touch-target px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Redo2 className="w-4 h-4" />
                Redo
              </button>
              {historyNotice && (
                <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-lg">
                  {historyNotice}
                </span>
              )}
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {canUndo ? `Last action ready to undo: ${undoLabel}` : 'Ctrl+Z / Ctrl+Y supported'}
            </span>
          </div>

          {showDbInfo && (
            <div className="bs-surface bg-sky-50 border border-sky-200 rounded-2xl p-4 text-sm text-sky-950 space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-extrabold flex items-center gap-2">
                  <Shield className="w-4 h-4 text-sky-700" />
                  Database & Security Mode:{' '}
                  {dataService.isCloudMode()
                    ? 'Supabase PostgreSQL + RLS Active'
                    : 'Local Persistent Browser DB (Ready for Supabase .env)'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    dataService.resetDemoData();
                    refreshAll();
                  }}
                  className="px-3 py-1 rounded-lg bg-white border border-sky-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
                </button>
              </div>
              <p className="text-xs">
                PostgreSQL tables, foreign keys, storage bucket, and Row Level Security policies are defined in{' '}
                <code>supabase/schema.sql</code>. Add <code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env</code> to connect your live Supabase project.
              </p>
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              {isAdmin && (
                <section className="rounded-3xl border-2 border-indigo-200 bg-indigo-50 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wide text-indigo-700">Administrator workspace</p>
                      <h1 className="mt-1 text-2xl font-black text-slate-900">BrightSteps Control Center</h1>
                      <p className="mt-1 max-w-2xl text-sm text-slate-700">Review every learner, make learning-support decisions, inspect progress and manage the learning content.</p>
                    </div>
                    <span className="rounded-full bg-indigo-700 px-3 py-1.5 text-xs font-extrabold text-white">Full admin access</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
                    <button type="button" onClick={() => setActiveTab('students')} className="rounded-2xl bg-white border border-indigo-200 p-3 text-left hover:border-indigo-500"><span className="block text-sm font-extrabold text-slate-900">Manage learners</span><span className="block text-xs text-slate-600 mt-1">Edit profiles, assign modules and adjust support</span></button>
                    <button type="button" onClick={() => setActiveTab('analytics')} className="rounded-2xl bg-white border border-indigo-200 p-3 text-left hover:border-indigo-500"><span className="block text-sm font-extrabold text-slate-900">Performance oversight</span><span className="block text-xs text-slate-600 mt-1">Compare progress and find learning needs</span></button>
                    <button type="button" onClick={() => setActiveTab('history')} className="rounded-2xl bg-white border border-indigo-200 p-3 text-left hover:border-indigo-500"><span className="block text-sm font-extrabold text-slate-900">Activity audit</span><span className="block text-xs text-slate-600 mt-1">Review completed activities and attempts</span></button>
                    <button type="button" onClick={() => setActiveTab('lessons')} className="rounded-2xl bg-white border border-indigo-200 p-3 text-left hover:border-indigo-500"><span className="block text-sm font-extrabold text-slate-900">Learning content</span><span className="block text-xs text-slate-600 mt-1">Create lessons and enable or pause activities</span></button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white border border-indigo-200 p-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Registered accounts</p>
                      <p className="mt-1 text-3xl font-black text-slate-900">{adminStats?.registered_accounts ?? '—'}</p>
                      <p className="text-xs text-slate-500 mt-1">Total accounts registered in BrightSteps</p>
                    </div>
                    <div className="rounded-2xl bg-white border border-indigo-200 p-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Online now</p>
                      <p className="mt-1 text-3xl font-black text-emerald-700">{adminStats?.online_accounts ?? '—'}</p>
                      <p className="text-xs text-slate-500 mt-1">Seen in the last 5 minutes</p>
                    </div>
                  </div>
                  {adminStats && (
                    <div className="rounded-2xl bg-white/80 border border-indigo-100 px-4 py-3">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-slate-600 mb-2">Account overview by role</p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                        <div><p className="font-black text-slate-900">{adminStats.students}</p><p className="text-xs text-slate-500">Students · {adminStats.online_students} online</p></div>
                        <div><p className="font-black text-slate-900">{adminStats.parents}</p><p className="text-xs text-slate-500">Parents · {adminStats.online_parents} online</p></div>
                        <div><p className="font-black text-slate-900">{adminStats.teachers}</p><p className="text-xs text-slate-500">Teachers · {adminStats.online_teachers} online</p></div>
                        <div><p className="font-black text-slate-900">{adminStats.admins}</p><p className="text-xs text-slate-500">Administrators</p></div>
                      </div>
                    </div>
                  )}
                  {adminStatsError && <p role="status" className="text-xs font-semibold text-rose-700">{adminStatsError}</p>}
                  {adminStats && <p className="text-right text-[11px] text-indigo-800">Account activity refreshes every 30 seconds · Updated {new Date(adminStats.as_of).toLocaleTimeString()}</p>}
                  <p className="text-xs font-semibold text-indigo-950">{supportNeededCount} learner(s) currently have activities marked “needs practice”. Review their records before changing their learning level or assigned modules.</p>
                </section>
              )}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-5">
                  <p className="text-xs font-bold text-slate-500 uppercase">Total Students</p>
                  <p className="text-3xl font-black text-slate-900 mt-1">
                    {overviewStats.totalStudents}
                  </p>
                </div>
                <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-5">
                  <p className="text-xs font-bold text-slate-500 uppercase">Active Learners</p>
                  <p className="text-3xl font-black text-sky-700 mt-1">
                    {overviewStats.activeLearners}
                  </p>
                </div>
                <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-5">
                  <p className="text-xs font-bold text-slate-500 uppercase">Lessons Completed</p>
                  <p className="text-3xl font-black text-emerald-700 mt-1">
                    {overviewStats.completedLessons}
                  </p>
                </div>
                <div className="bs-surface bg-white rounded-2xl border border-slate-200 p-5">
                  <p className="text-xs font-bold text-slate-500 uppercase">Average Score</p>
                  <p className="text-3xl font-black text-amber-600 mt-1">
                    {overviewStats.avgScore}%
                  </p>
                </div>
              </div>

              {/* Recent Activities */}
              <div className="bs-surface bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <ActivityIcon className="w-5 h-5 text-sky-600" />
                    Recent Learning Activities
                  </h2>
                  <span className="text-xs font-bold text-slate-500">
                    {rewards.filter((r) => visibleStudentIds.has(r.student_id)).length} Rewards Earned
                  </span>
                </div>

                {scopedRecords.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    No activity records yet. Have a student complete a lesson to see live data!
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
                            {new Date(rec.completed_at).toLocaleString()} • {rec.attempts} attempt(s) •{' '}
                            {rec.time_taken}s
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

          {activeTab === 'students' && (
            <StudentManagerPanel isTeacher={canManageLearning} records={scopedRecords} />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsPanel students={students} records={scopedRecords} />
          )}

          {activeTab === 'history' && (
            <div className="bs-surface bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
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
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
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
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold capitalize">
                            {rec.completion_status.replace('_', ' ')}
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

          {activeTab === 'approvals' && isAdmin && (
            <section className="bs-surface bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Student Account Approvals</h2>
                  <p className="text-sm text-slate-600 mt-1">Review student sign-ups whose email confirmation is still pending. Approval confirms the student email so they can sign in.</p>
                </div>
                <button type="button" onClick={() => void loadPendingStudentApprovals()} disabled={approvalsLoading} className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold hover:bg-slate-50 disabled:opacity-50">
                  {approvalsLoading ? 'Refreshing…' : 'Refresh list'}
                </button>
              </div>
              {approvalError && <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm font-semibold text-rose-800">{approvalError}</p>}
              {approvalMessage && <p role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-semibold text-emerald-800">{approvalMessage}</p>}
              {approvalsLoading ? (
                <p className="text-sm text-slate-600 py-5">Loading pending student accounts…</p>
              ) : pendingStudents.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                  <p className="font-bold text-slate-900">No pending student approvals</p>
                  <p className="text-sm text-slate-600 mt-1">New student registrations that need approval will appear here.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingStudents.map((student) => (
                    <div key={student.id} className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-extrabold text-slate-900">{student.name}</p>
                        <p className="text-sm text-slate-700 break-all">{student.email}</p>
                        <p className="text-xs text-slate-500 mt-1">Registered {new Date(student.created_at).toLocaleString()}</p>
                      </div>
                      <button type="button" onClick={() => void approveStudent(student)} disabled={approvingStudentId !== null} className="shrink-0 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold disabled:opacity-50">
                        {approvingStudentId === student.id ? 'Approving…' : 'Approve student'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-xs text-slate-500">Only administrator accounts can view or approve this list. Approving a student marks their registered email as confirmed; approve only accounts you have verified.</p>
            </section>
          )}

          {activeTab === 'lessons' && <LessonManagerPanel isTeacher={canManageLearning} />}
        </main>
      </div>
    </div>
  );
};
