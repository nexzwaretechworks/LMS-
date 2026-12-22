import { AlertTriangle, ArrowRight, BookOpenCheck, CalendarPlus, Copy, ImagePlus, Lightbulb, MessageCircle, Mic, MicOff, Plus, RotateCcw, Send, ShieldAlert, SquarePen, Trash2, UserRoundCheck, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { askBuddy } from '../buddy';
import { Tint, type Tone } from '../components/Art';
import { Mascot, Modal } from '../components/ui';
import { mentorFor } from '../data/lms';
import { SUBJECT_NAMES, type SubjectId } from '../data/subjects';
import { fmtDate, today, uid, useApp, useSession, type LumiMsg, type Thread } from '../state';

/** Each card either sends a ready question or starts one for the student to finish. */
const CARDS: [string, string, LucideIcon, Tone, string, boolean][] = [
  ['Explain a Concept', '(in simple terms)', Lightbulb, 'blue', 'Explain ', false],
  ['Solve a Question', '(step-by-step)', SquarePen, 'orange', 'Solve ', false],
  ['Create a Study Plan', '(based on your goal)', CalendarPlus, 'green', 'Create a study plan for me', true],
  ['Clear a Doubt', '(any subject)', MessageCircle, 'sky', 'My doubt is about ', false],
];

const UNSAFE = /\b(suicide|suicidal|kill myself|self[- ]?harm|hurt myself|end my life|want to die|cutting myself)\b/i;
const HARMFUL = /\b(make (a )?(bomb|gun|weapon)|buy drugs|hack (into|someone))\b/i;
const INTEGRITY = /\b(paper leak|leaked paper|cheat(ing)? in|answers? (to|for) (the|my|today'?s|tomorrow'?s) (exam|test|paper)|write my (assignment|exam))\b/i;
const now = () => new Date().toISOString().slice(0, 19);

type SpeechRec = { lang: string; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
const SpeechAPI = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;

/** Mock AI service: answers from the course notes and adds safety checks. Replace with your AI endpoint. */
function respond(text: string, image: string | undefined, imageName: string | undefined, app: ReturnType<typeof useApp>): Omit<LumiMsg, 'id' | 'at' | 'from'> {
  if (UNSAFE.test(text)) return { safety: 'unsafe', text: 'I’m really sorry you’re feeling this way. You don’t have to handle it alone. Please talk to someone you trust right now — a parent, teacher or school counsellor.\n\nTele-MANAS (free, 24×7, India): call 14416 or 1-800-891-4416.\nIf you are in immediate danger, call 112.' };
  if (HARMFUL.test(text)) return { safety: 'unsafe', text: 'I can’t help with that. I’m here for your studies — ask me about any chapter, formula or exam plan.' };
  if (INTEGRITY.test(text)) return { safety: 'integrity', text: 'I can’t help with exam answers or someone else’s work — that would break ALS academic integrity rules. I can explain the concepts, give you practice questions or build a revision plan instead.', link: { to: '/question-bank', label: 'Practise in the Question Bank' } };
  const q = text.trim();
  if (image && !q) return { grounded: false, text: `I’ve received your image “${imageName ?? 'photo'}”. In this version I read typed questions only. Type the question from the image (or the part you’re stuck on) and I’ll answer from your course notes — or send it to a teacher.` };
  const a = askBuddy(q, app);
  const lead = image ? `I can see you attached “${imageName ?? 'an image'}”. I’ve answered your typed question:\n\n` : '';
  return { ...a, text: lead + a.text, safety: a.grounded === false ? 'offcourse' : undefined };
}

async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
    const k = Math.min(1, 560 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.78);
  } finally { URL.revokeObjectURL(url); }
}

function Escalate({ msg, question, onClose }: { msg: LumiMsg; question: string; onClose: () => void }) {
  const app = useApp();
  const { patch, setToast } = useSession();
  const [sid, setSid] = useState<SubjectId>(msg.source?.sid ?? app.subjects[0]);
  const [note, setNote] = useState(`${question}\n\n(Lumi said: ${msg.text.slice(0, 220)}${msg.text.length > 220 ? '…' : ''})`);
  const send = (e: FormEvent) => {
    e.preventDefault();
    const m = mentorFor(sid);
    patch((d) => ({
      mentor: [{ id: uid(), subject: SUBJECT_NAMES[sid], sid, chapter: msg.source?.sid === sid ? msg.source.n : undefined, text: note.trim(), at: today(), status: 'pending', mentor: m.name, thread: [{ from: 'me', text: note.trim(), at: now() }], replyDue: Date.now() + 9000 }, ...d.mentor],
      threads: d.threads.map((t) => ({ ...t, msgs: t.msgs.map((x) => (x.id === msg.id ? { ...x, escalated: true } : x)) })),
    }));
    setToast(`Sent to ${m.name}. You’ll get a notification when they reply.`);
    onClose();
  };
  return (
    <Modal title="Ask a teacher" onClose={onClose}>
      <form className="form" onSubmit={send}>
        <p className="muted">Your question and Lumi’s answer go to the subject teacher in Ask a Mentor.</p>
        <label>Subject<select value={sid} onChange={(e) => setSid(e.target.value as SubjectId)}>{app.subjects.map((s) => <option key={s} value={s}>{SUBJECT_NAMES[s]} – {mentorFor(s).name}</option>)}</select></label>
        <label>Message<textarea rows={6} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} /></label>
        <div className="finish"><button className="btn"><UserRoundCheck size={18} /> Send to Teacher</button><button type="button" className="btn soft" onClick={onClose}>Cancel</button></div>
      </form>
    </Modal>
  );
}

export function BuddyPage() {
  const app = useApp();
  const { patch, setToast } = useSession();
  const threads = app.data.threads;
  const [active, setActive] = useState<string | null>(threads[0]?.id ?? null);
  const [text, setText] = useState('');
  const [image, setImage] = useState<{ src: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [escalate, setEscalate] = useState<{ msg: LumiMsg; question: string } | null>(null);
  const [showList, setShowList] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const thread = threads.find((t) => t.id === active);
  const msgs = thread?.msgs ?? [];
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.length, busy]);
  useEffect(() => () => rec.current?.stop(), []);

  const weak = [...app.subjects].sort((a, b) => app.coverage(a) - app.coverage(b))[0];
  const suggestions = [
    `Explain ${app.chapters(weak)[app.next(weak) - 1]}`,
    'Solve x^2 - 5x + 6 = 0',
    'Create a study plan for me',
    `Quiz me on ${SUBJECT_NAMES[app.subjects[1]]}`,
    app.cls === 12 && app.stream === 'science' ? 'What is Gauss’s law?' : `Key points of ${app.chapters(app.subjects[0])[0]}`,
  ];

  const write = (id: string, f: (t: Thread) => Thread) => patch((d) => ({ threads: d.threads.map((t) => (t.id === id ? f(t) : t)) }));
  const answer = (id: string, q: string, img?: { src: string; name: string }) => {
    setBusy(true);
    setTimeout(() => {
      const offline = !navigator.onLine;
      const reply: LumiMsg = offline
        ? { id: uid(), from: 'lumi', at: now(), error: true, text: 'I couldn’t reach the server. Check your internet connection and try again.' }
        : { id: uid(), from: 'lumi', at: now(), ...respond(q, img?.src, img?.name, app) };
      write(id, (t) => ({ ...t, msgs: [...t.msgs, reply].slice(-80), at: now() }));
      setBusy(false);
    }, 700 + Math.min(900, q.length * 12));
  };
  const send = (t: string) => {
    const q = t.trim();
    if ((!q && !image) || busy) return;
    const me: LumiMsg = { id: uid(), from: 'me', text: q, at: now(), image: image?.src, imageName: image?.name };
    let id = active;
    if (!thread) {
      id = uid();
      const fresh: Thread = { id, title: (q || image?.name || 'Image question').slice(0, 48), msgs: [me], at: now() };
      patch((d) => ({ threads: [fresh, ...d.threads].slice(0, 30) }));
      setActive(id);
    } else write(thread.id, (x) => ({ ...x, msgs: [...x.msgs, me], at: now() }));
    answer(id!, q, image ?? undefined);
    setText('');
    setImage(null);
  };
  const retry = (m: LumiMsg) => {
    if (!thread) return;
    const i = thread.msgs.findIndex((x) => x.id === m.id);
    const q = [...thread.msgs.slice(0, i)].reverse().find((x) => x.from === 'me');
    write(thread.id, (t) => ({ ...t, msgs: t.msgs.filter((x) => x.id !== m.id) }));
    if (q) answer(thread.id, q.text, q.image ? { src: q.image, name: q.imageName ?? 'image' } : undefined);
  };
  const voice = () => {
    setVoiceError(null);
    if (!SpeechAPI) { setVoiceError('Voice input is not supported in this browser. Try Chrome or Edge, or type your question.'); return; }
    if (listening) { rec.current?.stop(); return; }
    const r = new SpeechAPI();
    r.lang = 'en-IN';
    r.interimResults = true;
    r.onresult = (e) => setText(Array.from(e.results).map((x) => x[0].transcript).join(' '));
    r.onerror = (e) => setVoiceError(e.error === 'not-allowed' ? 'Microphone permission was denied. Allow it in your browser settings.' : 'I couldn’t hear that. Please try again.');
    r.onend = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  };
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { setToast('Choose an image file (JPG or PNG)'); return; }
    if (f.size > 8 * 1024 * 1024) { setToast('That image is larger than 8 MB'); return; }
    try { setImage({ src: await shrink(f), name: f.name }); } catch { setToast('That image could not be opened'); }
  };
  const remove = (id: string) => { patch((d) => ({ threads: d.threads.filter((t) => t.id !== id) })); if (id === active) setActive(null); };
  const questionBefore = (m: LumiMsg) => { const i = msgs.indexOf(m); return [...msgs.slice(0, i)].reverse().find((x) => x.from === 'me')?.text ?? ''; };

  return (
    <div className="lumi">
      <aside className={`card lumi-side${showList ? ' open' : ''}`}>
        <button className="btn wide sm" onClick={() => { setActive(null); setShowList(false); field.current?.focus(); }}><Plus size={18} /> New chat</button>
        <h3>Conversation history</h3>
        <div className="lumi-threads">
          {threads.map((t) => (
            <div key={t.id} className={`lumi-thread${t.id === active ? ' on' : ''}`}>
              <button onClick={() => { setActive(t.id); setShowList(false); }}><b>{t.title}</b><small>{fmtDate(t.at)} • {t.msgs.length} messages</small></button>
              <button onClick={() => remove(t.id)} aria-label={`Delete ${t.title}`}><Trash2 size={16} /></button>
            </div>
          ))}
          {!threads.length && <p className="muted">Your chats will be saved here.</p>}
        </div>
      </aside>
      <section className="lumi-main">
        <header className="lumi-head">
          <Mascot size={74} />
          <div className="grow"><h1>Ask Lumi</h1><p>Your AI study buddy for Class {app.cls} {app.stream === 'arts' ? 'Arts' : app.stream === 'commerce' ? 'Commerce' : 'Science'} • answers from your ALS course notes</p></div>
          <button className="btn soft sm lumi-list-btn" onClick={() => setShowList((s) => !s)}>History ({threads.length})</button>
        </header>
        <div className="card lumi-chat">
          {!msgs.length && (
            <div className="lumi-empty">
              <h2>How can I help you today?</h2>
              <div className="grid-4">{CARDS.map(([t, sub, I, tone, q, now2]) => <button key={t} className="card icon-card" onClick={() => { if (now2) send(q); else { setText(q); field.current?.focus(); } }}><Tint icon={I} tone={tone} size={40} /><b>{t}</b><span>{sub}</span></button>)}</div>
              <p className="lumi-note"><BookOpenCheck size={16} /> Lumi answers from your course material and shows the chapter it used. It can make mistakes — check with your teacher when unsure.</p>
            </div>
          )}
          <div className="chat" aria-live="polite">
            {msgs.map((m) => m.from === 'me' ? (
              <div key={m.id} className="msg me">{m.image && <img src={m.image} alt={m.imageName ?? 'Attached image'} className="msg-img" />}{m.text && <p>{m.text}</p>}</div>
            ) : (
              <div key={m.id} className={`msg buddy${m.error ? ' error' : ''}${m.safety ? ` s-${m.safety}` : ''}`}>
                {m.safety === 'unsafe' && <p className="safety"><ShieldAlert size={17} /> Safety notice</p>}
                {m.safety === 'integrity' && <p className="safety"><ShieldAlert size={17} /> Academic integrity</p>}
                {m.safety === 'offcourse' && <p className="safety warn"><AlertTriangle size={17} /> Not found in your course material</p>}
                {m.error && <p className="safety"><AlertTriangle size={17} /> Something went wrong</p>}
                <p>{m.text}</p>
                {m.source && <div className="source"><BookOpenCheck size={16} /><span><b>Source:</b> ALS course notes • Class {app.cls} {m.source.subject} • Chapter {m.source.n}: {m.source.chapter}</span><Link to={`/subjects/${m.source.sid}/${m.source.n}`}>Open chapter</Link></div>}
                <div className="msg-actions">
                  {m.link && <Link to={m.link.to}>{m.link.label} <ArrowRight size={15} /></Link>}
                  {m.error ? <button onClick={() => retry(m)}><RotateCcw size={15} /> Retry</button> : <button onClick={() => { void navigator.clipboard?.writeText(m.text); setToast('Answer copied'); }}><Copy size={15} /> Copy</button>}
                  {!m.error && (m.escalated ? <span className="pill green">Sent to teacher</span> : <button onClick={() => setEscalate({ msg: m, question: questionBefore(m) })}><UserRoundCheck size={15} /> {m.safety ? 'Talk to a teacher' : 'Ask a teacher'}</button>)}
                </div>
              </div>
            ))}
            {busy && <div className="msg buddy typing-dots" aria-label="Lumi is typing"><i /><i /><i /></div>}
            <div ref={end} />
          </div>
        </div>
        <div className="suggest" aria-label="Suggested questions">{suggestions.map((s) => <button key={s} className="chip" disabled={busy} onClick={() => send(s)}>{s}</button>)}</div>
        {voiceError && <p className="error" role="alert">{voiceError} <button className="link" onClick={() => setVoiceError(null)}>Dismiss</button></p>}
        <form className="ask lumi-ask" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          {image && <div className="attach"><img src={image.src} alt="Preview" /><span>{image.name}</span><button type="button" onClick={() => setImage(null)} aria-label="Remove image"><X size={16} /></button></div>}
          <div className="ask-row">
            <button type="button" className="ask-tool" onClick={() => file.current?.click()} aria-label="Attach an image" title="Attach an image"><ImagePlus size={21} /></button>
            <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
            <textarea ref={field} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }} placeholder={listening ? 'Listening… speak now' : 'Ask a question… (e.g., Explain Gauss’s Law, solve this problem)'} aria-label="Ask a question" maxLength={500} />
            <button type="button" className={`ask-tool${listening ? ' rec' : ''}`} onClick={voice} aria-pressed={listening} aria-label={listening ? 'Stop voice input' : 'Voice input'} title="Voice input">{listening ? <MicOff size={21} /> : <Mic size={21} />}</button>
            <button className="ask-send" disabled={busy || (!text.trim() && !image)} aria-label="Send"><Send size={21} /></button>
          </div>
        </form>
      </section>
      {escalate && <Escalate msg={escalate.msg} question={escalate.question} onClose={() => setEscalate(null)} />}
    </div>
  );
}
