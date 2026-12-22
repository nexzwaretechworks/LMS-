import { BookOpen, Camera, Flag, Mic, Square, ThumbsUp, Trash2, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { call } from '../api';
import { Icon, type IconName } from '../components/Icon';
import { clock } from '../components/Resources';
import { Notice, Rich, Wait } from '../components/ui';
import { useAction, useApp, useLoad, useSession, when } from '../state';
import { BRAND, Mascot } from '../components/Brand';

interface Msg { id: string; role: 'me' | 'buddy'; body: string; outcome?: string; sources?: { label: string; to: string }[]; feedback?: string | null }
interface Chat {
  lumi: boolean; voice: boolean; limit: number | null; left: number | null; keepDays: number | null; messages: Msg[];
  questions: { id: string; question: string; reply: string | null; at: string; replied_at: string | null; teacher: string | null }[];
}
type Input = 'text' | 'voice' | 'picture';
const MAX_SECONDS = 60;

/** Makes a photo smaller and leaves out hidden details such as where it was taken. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => { throw new Error('We could not open that picture. Choose a JPG, PNG or WebP.'); });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('We could not read that picture.'))), 'image/jpeg', 0.88));
}

export function BuddyPage() {
  const app = useApp();
  const { setToast } = useSession();
  const [params] = useSearchParams();
  const { data, error: loadError, reload } = useLoad<Chat>('/lumi');
  const [chat, setChat] = useState<Msg[]>([]);
  const [left, setLeft] = useState<number | null>(null);
  const [q, setQ] = useState(params.get('about') ? `About ${params.get('about')}: ` : '');
  const [from, setFrom] = useState<Input>('text');
  const [pending, setPending] = useState('');
  const [rec, setRec] = useState<{ seconds: number; stop: (use: boolean) => void } | null>(null);
  const [asked, setAsked] = useState<string[]>([]);
  const { busy, error, setError, run } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const replies = useRef<HTMLElement>(null);
  const jumped = useRef(false);

  useEffect(() => { if (data) { setChat(data.messages); setLeft(data.left); } }, [data]);
  useEffect(() => { if (chat.length && !params.get('replies')) end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [chat.length, pending, params]);
  useEffect(() => { if (data && params.get('replies') && !jumped.current) { jumped.current = true; replies.current?.scrollIntoView({ block: 'center' }); } }, [data, params]);
  useEffect(() => { if (params.get('about')) input.current?.focus(); }, [params]);
  const stopper = useRef<(use: boolean) => void>(() => {});
  useEffect(() => () => stopper.current(false), []);

  const send = (body: { text?: string; input?: Input; intent?: string }, shown: string) => {
    if (!shown.trim()) return;
    void run(async () => {
      setPending(shown);
      try {
        const r = await call<{ messages: Msg[]; left: number | null }>('POST', '/lumi/messages', body);
        setChat((c) => [...c, ...r.messages]);
        setLeft(r.left);
        if (!body.intent) { setQ(''); setFrom('text'); }
      } finally { setPending(''); }
    });
  };
  const put = (text: string, kind: Input) => { setQ(text); setFrom(kind); setTimeout(() => input.current?.focus()); };

  const picture = (f?: File) => {
    if (!f) return;
    void run(async () => {
      const r = await call<{ text: string }>('POST', '/lumi/picture', await shrink(f));
      put(r.text, 'picture');
    });
  };
  const record = async () => {
    setError('');
    if (!navigator.mediaDevices || !window.MediaRecorder) return setError('This browser cannot record sound. Type your question instead.');
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return setError('The microphone is blocked. Select the lock icon beside the web address, allow the microphone, then try again.'); }
    const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
    const m = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const parts: Blob[] = [];
    let use = false, over = false;
    const stop = (u: boolean) => { if (over) return; over = true; use = u; clearInterval(tick); m.stop(); stream.getTracks().forEach((t) => t.stop()); setRec(null); };
    const started = Date.now();
    const tick = setInterval(() => { const s = Math.floor((Date.now() - started) / 1000); if (s >= MAX_SECONDS) stop(true); else setRec((r) => r && { ...r, seconds: s }); }, 500);
    m.ondataavailable = (e) => parts.push(e.data);
    m.onstop = () => { if (use) void run(async () => { const r = await call<{ text: string }>('POST', '/lumi/voice', new Blob(parts, { type: (m.mimeType || 'audio/webm').split(';')[0] })); put(r.text, 'voice'); }); };
    m.start();
    stopper.current = stop;
    setRec({ seconds: 0, stop });
  };

  const react = (m: Msg, action: 'helpful' | 'wrong' | 'teacher') => run(async () => {
    await call('POST', `/lumi/messages/${m.id}/${action}`);
    if (action === 'teacher') { setAsked((a) => [...a, m.id]); void reload(); } else setChat((c) => c.map((x) => (x.id === m.id ? { ...x, feedback: action } : x)));
  }, action === 'helpful' ? 'Thank you.' : action === 'wrong' ? 'Thank you. A teacher will check this answer.' : 'Sent to your teacher. The reply will appear here.');

  const cards: { t: string; d: string; icon: IconName; act: () => void }[] = [
    { t: 'Ask a Doubt', d: 'Answers from your lessons', icon: 'buddyAsk', act: () => input.current?.focus() },
    { t: 'Explain Concept', d: 'In simple steps', icon: 'buddyExplain', act: () => send({ intent: 'explain' }, 'Explain concept') },
    { t: 'Summarize Notes', d: 'Key takeaways', icon: 'buddySummarize', act: () => send({ intent: 'summary' }, 'Summarize notes') },
    { t: 'Practice Question', d: 'From your chapter', icon: 'buddyPractice', act: () => send({ intent: 'practice' }, 'Give a practice question') },
    { t: 'Create Study Plan', d: 'For exams & revision', icon: 'buddyPlan', act: () => send({ intent: 'plan' }, 'Create a study plan') },
  ];
  const testing = app.exams.find((e) => e.state === 'in_progress');
  const none = left === 0;
  return (
    <div className="buddy">
      <header className="head"><h1 className="with-ico"><Mascot height={52} fallback={<Icon name="buddyRobot" size={44} />} /> AI Study Buddy</h1>{left !== null && <span className={`pill ${none ? 'amber' : 'violet-pill'}`}>{none ? 'No questions left today' : `${left} ${left === 1 ? 'question' : 'questions'} left today`}</span>}</header>
      <section className="buddy-hero"><Mascot height={150} label={`${BRAND.name} mascot`} fallback={<Icon name="buddyRobot" size={136} />} /><div><h2>Ask Lumi, your {BRAND.name} AI learning assistant</h2><p>Lumi answers from lessons your school has approved. {data?.lumi && 'It can make mistakes, so check the source.'}</p></div></section>
      {testing && <Notice kind="warn"><b>Lumi is closed while you have a test in progress.</b> <Link className="link" to={`/attempts/${testing.open_id}`}>Go back to the test</Link></Notice>}
      <div className="buddy-cards">{cards.map((c) => <button key={c.t} className="card" disabled={busy || !data} onClick={c.act}><Icon name={c.icon} size={64} /><b>{c.t}</b><span>{c.d}</span></button>)}</div>
      {!data && <Wait error={loadError} retry={reload} />}
      {data && !data.lumi && <Notice>The AI service is not connected yet, so Lumi shows the matching part of your lessons. Picture questions need it too.</Notice>}
      {data && data.questions.length > 0 && (
        <section className="card pad" ref={replies}><h2>Questions sent to teachers</h2>
          {data.questions.map((x) => <details key={x.id} open={!!params.get('replies') && !!x.reply}><summary>{x.question} <span className={`pill sm ${x.reply ? 'green' : 'amber'}`}>{x.reply ? 'Answered' : 'Waiting'}</span></summary>{x.reply ? <p className="pre"><b>{x.teacher}:</b> {x.reply}</p> : <p>Sent {when(x.at)}. You will get a notification when a teacher replies.</p>}</details>)}
        </section>
      )}
      {(chat.length > 0 || pending) && (
        <section className="card chat" aria-live="polite">
          <header><h2>Chat</h2><button className="link" disabled={busy} onClick={() => run(async () => { await call('POST', '/lumi/clear'); setChat([]); })}><Trash2 size={18} /> Clear</button></header>
          {chat.map((m) => (
            <div key={m.id} className={`bub ${m.role}`}>
              {m.body.split('\n').map((l, k) => <p key={k}><Rich text={l} /></p>)}
              {!!m.sources?.length && <div className="sources">{m.sources.map((s) => <Link key={s.to + s.label} to={s.to}><BookOpen size={18} /> {s.label}</Link>)}</div>}
              {m.role === 'buddy' && m.outcome !== 'wellbeing' && (
                <div className="react">
                  {(m.outcome === 'answered' || m.outcome === 'lessons') && <><button disabled={busy || !!m.feedback} className={m.feedback === 'helpful' ? 'on' : ''} onClick={() => react(m, 'helpful')}><ThumbsUp size={18} /> Helpful</button><button disabled={busy || !!m.feedback} className={m.feedback === 'wrong' ? 'on' : ''} onClick={() => react(m, 'wrong')}><Flag size={18} /> Not right</button></>}
                  {m.outcome !== 'unsafe' && <button disabled={busy || asked.includes(m.id)} onClick={() => react(m, 'teacher')}><UserRound size={18} /> {asked.includes(m.id) ? 'Sent to your teacher' : 'Ask my teacher'}</button>}
                </div>
              )}
            </div>
          ))}
          {pending && <><div className="bub me"><p><Rich text={pending} /></p></div><div className="bub buddy thinking"><Mascot height={40} /><p>Looking through your lessons…</p></div></>}
        </section>
      )}
      {none && <Notice kind="warn"><b>You have used all your questions for today.</b> You can ask again tomorrow. Practice and lessons are still open.</Notice>}
      {error && <Notice kind="bad">{error}</Notice>}
      {from !== 'text' && q && <Notice><b>Check your question.</b> Fix any wrong words, then send it. {from === 'voice' ? 'Your recording was not kept.' : 'Your picture was not kept.'}</Notice>}
      <div ref={end} className="chat-end" />
      {rec ? (
        <div className="ask recording" role="status"><span className="rec-dot"><Mic size={24} /></span><b>Listening… {clock(rec.seconds)}</b><span className="muted">Up to {MAX_SECONDS} seconds</span><button className="btn ghost sm" onClick={() => rec.stop(false)}>Cancel</button><button className="btn sm" onClick={() => rec.stop(true)}><Square size={18} /> Stop</button></div>
      ) : (
        <form className="ask" onSubmit={(e: FormEvent) => { e.preventDefault(); send({ text: q, input: from }, q); }}>
          <input ref={input} value={q} maxLength={2000} disabled={busy} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setFrom('text'); }} placeholder={busy && !pending ? 'Reading your question…' : 'Ask a question...'} aria-label="Ask a question" />
          <label className={`tool${data?.lumi ? '' : ' off'}`} title="Ask with a picture. Leave out faces and names.">
            <Camera size={26} /><span className="sr">Ask with a picture</span>
            {data?.lumi ? <input type="file" accept="image/*" disabled={busy} onChange={(e) => { picture(e.target.files?.[0]); e.target.value = ''; }} /> : <button type="button" aria-label="Ask with a picture" onClick={() => setToast('Picture questions are not connected yet. Type your question instead.')} />}
          </label>
          <button type="button" className={`tool${data?.voice ? '' : ' off'}`} disabled={busy} aria-label="Ask with your voice" onClick={() => (data?.voice ? record() : setToast('Voice questions are not connected yet. Type your question instead.'))}><Mic size={26} /></button>
          <button className="send" aria-label="Send" disabled={busy || !q.trim()}><Icon name="buddySend" size={72} /></button>
        </form>
      )}
      {data?.keepDays && <p className="muted small">Chats are deleted after {data.keepDays} days. Your school can see questions you send to a teacher.</p>}
    </div>
  );
}
