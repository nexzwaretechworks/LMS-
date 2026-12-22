import { useCallback, useEffect, useRef, useState } from 'react';
import { message } from '../api';
import type { SubjectId } from '../data/types';
import { useApp } from '../state';

/** Chapter notes. They save shortly after the student stops typing. Give it a key per chapter. */
export function NoteBox({ sid, n, rows }: { sid: SubjectId; n: number; rows: number }) {
  const app = useApp();
  const [text, setText] = useState(() => app.note(sid, n));
  const [state, setState] = useState('');
  const r = useRef({ text, saved: text, save: app.saveNote });
  r.current.save = app.saveNote;
  r.current.text = text;
  const send = useCallback(async () => {
    const t = r.current.text;
    if (t === r.current.saved) return;
    setState('Saving…');
    try { await r.current.save(sid, n, t); r.current.saved = t; setState(r.current.text === t ? 'Saved' : 'Saving…'); } catch (e) { setState(`Not saved. ${message(e)}`); }
  }, [sid, n]);
  useEffect(() => {
    if (text === r.current.saved) return;
    const t = setTimeout(send, 700);
    const again = setInterval(send, 8000);
    return () => { clearTimeout(t); clearInterval(again); };
  }, [text, send]);
  useEffect(() => () => void send(), [send]);
  return (
    <>
      <textarea rows={rows} maxLength={20_000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your notes here. They save as you type." aria-label="My notes" />
      <span className="muted" role="status">{state}</span>
    </>
  );
}
