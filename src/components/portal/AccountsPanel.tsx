import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { authService } from '../../services/authService';
import { UserProfile } from '../../types/database';

/** Admin only: approve teachers, give students a teacher, and see every account. */
export const AccountsPanel: React.FC = () => {
  const { students, updateStudentProfile } = useApp();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => setUsers(await authService.listUsers()), []);
  useEffect(() => {
    load();
  }, [load]);

  const teachers = users.filter((u) => u.role === 'teacher');
  const activeTeachers = teachers.filter((t) => t.approved !== false);

  const setApproved = async (user: UserProfile, approved: boolean) => {
    setError((await authService.setTeacherApproved(user.id, approved)) || '');
    await load();
  };

  const status = (u: UserProfile) => {
    if (u.role === 'student' && u.guardian_email && !u.guardian_verified_at) {
      return { ok: false, text: 'Waiting for parent' };
    }
    if (u.role === 'teacher' && u.approved === false) {
      return { ok: false, text: 'Waiting for approval' };
    }
    return { ok: true, text: 'Active' };
  };

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-bold">
          {error}
        </div>
      )}

      <section className="bs-surface bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">Teachers</h2>
        {teachers.length === 0 && <p className="text-sm text-slate-600">No teachers yet.</p>}
        <ul className="divide-y divide-slate-100">
          {teachers.map((t) => (
            <li key={t.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 text-sm">{t.name}</p>
                <p className="text-xs text-slate-600 break-all">
                  {t.email}
                  {t.phone ? ` • ${t.phone}` : ''}
                </p>
              </div>
              {t.approved === false ? (
                <button
                  type="button"
                  onClick={() => setApproved(t, true)}
                  className="touch-target px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-extrabold cursor-pointer"
                >
                  Approve
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setApproved(t, false)}
                  className="touch-target px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold cursor-pointer"
                >
                  Remove access
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="bs-surface bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">Give each student a teacher</h2>
        {students.length === 0 && <p className="text-sm text-slate-600">No students yet.</p>}
        <ul className="divide-y divide-slate-100">
          {students.map((s) => (
            <li key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="font-bold text-slate-900 text-sm">{s.name}</p>
              <select
                aria-label={`Teacher for ${s.name}`}
                value={s.teacher_id || ''}
                onChange={(e) => updateStudentProfile({ ...s, teacher_id: e.target.value || null })}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold max-w-full"
              >
                <option value="">No teacher yet</option>
                {activeTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      </section>

      <section className="bs-surface bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">All accounts ({users.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-600">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Parent</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const st = status(u);
                return (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4 font-bold">{u.name}</td>
                    <td className="py-2.5 pr-4 capitalize">{u.role}</td>
                    <td className="py-2.5 pr-4">{u.email}</td>
                    <td className="py-2.5 pr-4">
                      {u.guardian_email ? `${u.guardian_name} (${u.guardian_email})` : '—'}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          st.ok ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {st.ok ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                        {st.text}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
