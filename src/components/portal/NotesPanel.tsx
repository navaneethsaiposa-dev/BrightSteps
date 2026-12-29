import React, { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { dataService } from '../../services/dataService';
import { StudentMessage } from '../../types/database';

/** Short notes between a student's teacher and parent. Students never see them. */
export const NotesPanel: React.FC = () => {
  const { students, currentUser } = useApp();
  const [studentId, setStudentId] = useState(students[0]?.id || '');
  const [notes, setNotes] = useState<StudentMessage[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!studentId) return;
    try {
      setNotes(await dataService.getMessages(studentId));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [studentId]);

  useEffect(() => {
    setNotes([]);
    load();
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 20000);
    return () => window.clearInterval(t);
  }, [load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !currentUser) return;
    setBusy(true);
    try {
      const sent = await dataService.sendMessage(studentId, text, currentUser);
      setNotes((n) => [...n, sent]);
      setText('');
      setError('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (students.length === 0) {
    return <p className="panel p-8 text-center text-slate-700">Notes appear here once you have a student.</p>;
  }

  return (
    <section className="panel p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold">Notes</h2>
          <p className="text-slate-600">Only the teacher, the parent and the admin can read these.</p>
        </div>
        <select
          aria-label="Student"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          className="touch-target px-3 rounded-xl border border-slate-300 font-bold"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <ol className="space-y-3 max-h-[26rem] overflow-y-auto">
        {notes.length === 0 && !error && <li className="text-slate-600">No notes yet. Write the first one.</li>}
        {notes.map((n) => {
          const mine = n.author_id === currentUser?.id;
          return (
            <li key={n.id} className={`max-w-[85%] rounded-2xl px-4 py-3 ${mine ? 'ml-auto bg-sky-100' : 'bg-slate-100'}`}>
              <p className="text-sm font-bold">
                {mine ? 'You' : n.author_name} <span className="font-normal text-slate-600 capitalize">({n.author_role})</span>
              </p>
              <p className="whitespace-pre-wrap break-words">{n.body}</p>
              <p className="text-xs text-slate-600 mt-1">{new Date(n.created_at).toLocaleString()}</p>
            </li>
          );
        })}
      </ol>

      {error && (
        <p role="alert" className="p-3 rounded-xl bg-amber-100 text-amber-950 font-bold">
          {error}
        </p>
      )}

      <form onSubmit={send} className="flex gap-2 items-end">
        <label className="flex-1">
          <span className="sr-only">New note</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="Write a note"
            className="w-full px-4 py-3 rounded-xl border border-slate-300"
          />
        </label>
        <button type="submit" disabled={busy || !text.trim()} aria-label="Send note" className="btn-step w-14 flex items-center justify-center">
          <Send className="w-5 h-5" />
        </button>
      </form>
    </section>
  );
};
