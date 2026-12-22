import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  api,
  ApiError,
  qk,
  uploadToSignedUrl,
  useEscalateLumi,
  useLumiConversation,
  useLumiFeedback,
  useLumiInsights,
  useSendLumi,
  type LumiConversationDetail,
  type LumiMessage,
  type LumiMessageRequest,
  type UploadSignRequest,
} from '@als/api-client';
import { useSession } from '@/app/session';
import { formatTime } from '@/modules/student/common/format';
import { img } from '../../assets';
import { avatarSrc } from '../../components/Avatar';
import { ErrorState, MessageCard, Skeleton } from '../../components/QueryState';
import { playSound } from '../../fx/sound';
import { usePrefsStore } from '../../state/prefs';
import { toast } from '../../state/toast';
import { P } from '../../paths';
import { LumiCrumbs, canSpeak, lumiPath, speak, stopSpeaking, useLumiFeatures } from './common';
import { SafeMarkdown, plainText } from './SafeMarkdown';

type Mode = 'doubt' | 'explain';
const MAX_CHARS = 500;
const MAX_VOICE_SECONDS = 30;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_MAX_MB = 8;

/** Screens 3 and 4: chat with Lumi. /chat starts a new conversation, /chat/:conversationId continues one. */
export function LumiChat() {
  const { conversationId = '' } = useParams();
  const [sp] = useSearchParams();
  const q = useLumiConversation(conversationId);
  if (conversationId && q.isError) {
    if (q.error.kind === 'not_found')
      return (
        <div className="flow-screen-panel active-screen">
          <LumiCrumbs current="Chat" />
          <MessageCard title="We couldn't find this conversation" body="It may have been deleted." action={<Link className="qz-btn qz-btn-green" to={lumiPath.chat()}>Ask a new question</Link>} />
        </div>
      );
    return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  }
  if (conversationId && !q.data) return <Skeleton rows={4} label="Loading your conversation…" />;
  const mode: Mode = (q.data?.mode ?? sp.get('mode')) === 'explain' ? 'explain' : 'doubt';
  return <ChatScreen key={conversationId || 'new'} conversation={q.data ?? null} mode={mode} />;
}

interface Pending {
  text: string;
  input: LumiMessage['input'];
}

function ChatScreen({ conversation, mode }: { conversation: LumiConversationDetail | null; mode: Mode }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useSession((s) => s.me);
  const features = useLumiFeatures();
  const readAloud = usePrefsStore((s) => s.prefs.readAloud);
  const insights = useLumiInsights();
  const send = useSendLumi();
  const [text, setText] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // "Uploading your photo…" etc.
  const lastRequest = useRef<LumiMessageRequest | null>(null);
  const streamEnd = useRef<HTMLDivElement>(null);
  const messages = conversation?.messages ?? [];
  const title = mode === 'explain' ? 'Explain a Concept' : 'Chat';
  const left = remaining ?? insights.data?.remainingToday ?? null;
  const blocked = limitHit || left === 0;

  useEffect(() => {
    streamEnd.current?.scrollIntoView?.({ block: 'nearest' });
  }, [messages.length, pending]);
  useEffect(() => stopSpeaking, []);

  const submit = (req: Omit<LumiMessageRequest, 'mode' | 'conversationId'>, shown: Pending) => {
    const body: LumiMessageRequest = { ...req, mode, conversationId: conversation?.id };
    lastRequest.current = body;
    setProblem(null);
    setPending(shown);
    playSound('pop');
    send.mutate(body, {
      onSuccess: (r) => {
        setRemaining(r.remainingToday);
        const now = new Date().toISOString();
        const student: LumiMessage = {
          id: `local-${r.messageId}`, role: 'student', createdAt: now, sources: [], flagged: r.flagged, input: shown.input, visual: null,
          text: r.transcript ?? shown.text,
        };
        const lumi: LumiMessage = { id: r.messageId, role: 'lumi', text: r.answer, createdAt: now, sources: r.sources, flagged: r.flagged, input: 'text', visual: r.visual };
        qc.setQueryData<LumiConversationDetail>(qk.lumiConversation(r.conversationId), (old) => {
          const base = old ?? conversation ?? { id: r.conversationId, title: student.text.slice(0, 60), mode, updatedAt: now, messageCount: 0, messages: [] };
          const list = [...base.messages, student, lumi];
          return { ...base, id: r.conversationId, updatedAt: now, messages: list, messageCount: list.length };
        });
        setPending(null);
        playSound('chime');
        if (readAloud) speak(plainText(r.answer));
        if (!conversation) navigate(lumiPath.conversation(r.conversationId), { replace: true });
      },
      onError: (e) => {
        setPending(null);
        if (e.kind === 'rate_limited') {
          setLimitHit(true);
          setRemaining(0);
          setProblem(e.message);
        } else if (e.kind === 'offline') {
          setProblem("You're offline. Check your internet and try again.");
        } else if (e.kind === 'invalid') {
          setProblem(e.message || 'Lumi could not read that. Try asking in a different way.');
        } else {
          setProblem('Lumi could not answer just now. Try again.');
        }
        if (shown.input === 'text') setText(shown.text);
      },
    });
  };

  const onSend = (e?: FormEvent) => {
    e?.preventDefault();
    const t = text.trim();
    if (!t || send.isPending || blocked) return;
    setText('');
    submit({ text: t }, { text: t, input: 'text' });
  };

  /** Signed upload for a voice note or photo, then the question that refers to it. */
  const askWithFile = async (file: Blob, name: string, purpose: UploadSignRequest['purpose']) => {
    const isVoice = purpose === 'lumi-audio';
    setProblem(null);
    setBusy(isVoice ? 'Sending your voice question…' : 'Uploading your photo…');
    try {
      const signed = await api.signUpload({ purpose, fileName: name, contentType: file.type || 'application/octet-stream', size: file.size });
      await uploadToSignedUrl(signed.uploadUrl, file, { method: signed.method, headers: signed.headers });
      setBusy(null);
      submit(isVoice ? { audioUploadId: signed.uploadId } : { imageUploadId: signed.uploadId }, {
        text: isVoice ? '🎤 Voice question' : '📷 Photo question',
        input: isVoice ? 'voice' : 'photo',
      });
    } catch (err) {
      setBusy(null);
      setProblem(err instanceof ApiError && err.kind === 'offline' ? "You're offline. Check your internet and try again." : `Your ${isVoice ? 'voice question' : 'photo'} did not upload. Try again.`);
    }
  };

  const onPhoto = (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    if (!PHOTO_TYPES.includes(f.type)) return setProblem('Send a photo (JPG, PNG or WebP).');
    if (f.size > PHOTO_MAX_MB * 1024 * 1024) return setProblem(`That photo is too big. The limit is ${PHOTO_MAX_MB} MB.`);
    void askWithFile(f, f.name, 'lumi-image');
  };

  const greeting =
    mode === 'explain'
      ? 'Tell me a topic and I will explain it step by step. 📖'
      : `Hi ${me?.user.firstName ?? 'there'}! Ask me anything about your lessons. 😊`;
  const working = send.isPending || !!busy;

  return (
    <div className="flow-screen-panel active-screen" id={mode === 'explain' ? 'aiScreen4' : 'aiScreen3'}>
      <LumiCrumbs current={title} />
      <h1 className="als-visually-hidden">{title} with Lumi</h1>
      <div className="view-dashboard-card ai-chat-interface-card">
        <div className="ai-chat-thread-stream" role="log" aria-label="Conversation with Lumi" aria-live="polite">
          {messages.length === 0 && !pending && (
            <div className="ai-msg-row bot-side">
              <img src={img('characters/ai-robot-avatar.webp')} className="chat-avatar-robot" alt="" />
              <div className="ai-msg-bubble bot-bubble-card">
                <p className="bot-text-paragraph">{greeting}</p>
              </div>
            </div>
          )}
          {messages.map((m) =>
            m.role === 'student' ? (
              <StudentBubble key={m.id} text={m.text} input={m.input} at={m.createdAt} avatar={me?.user.avatarUrl ?? null} />
            ) : (
              <LumiBubble key={m.id} m={m} conversationId={conversation?.id ?? ''} />
            ),
          )}
          {pending && (
            <>
              <StudentBubble text={pending.text} input={pending.input} avatar={me?.user.avatarUrl ?? null} />
              <div className="ai-msg-row bot-side">
                <img src={img('characters/ai-robot-avatar.webp')} className="chat-avatar-robot" alt="" />
                <div className="ai-msg-bubble bot-bubble-card">
                  <p className="bot-text-paragraph als-lumi-thinking" role="status">Lumi is thinking…</p>
                </div>
              </div>
            </>
          )}
          <div ref={streamEnd} />
        </div>

        {blocked ? (
          <LimitReached conversationId={conversation?.id} message={problem} />
        ) : (
          <>
            <form className="ai-chat-input-row" onSubmit={onSend}>
              {features.photo && (
                <label className="ai-attach-clip als-lumi-photo" title="Ask with a photo">
                  <span aria-hidden="true">📎</span>
                  <span className="als-visually-hidden">Ask with a photo</span>
                  <input
                    type="file"
                    accept={PHOTO_TYPES.join(',')}
                    capture="environment"
                    className="als-visually-hidden"
                    disabled={working}
                    data-testid="lumi-photo-input"
                    onChange={(e) => {
                      onPhoto(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}{' '}
              <input
                type="text"
                className="ai-input-message-box"
                placeholder="Ask another question..."
                aria-label="Type your question for Lumi"
                maxLength={MAX_CHARS}
                value={text}
                disabled={!!busy}
                onChange={(e) => setText(e.target.value)}
              />{' '}
              {features.voice && <HoldToTalk disabled={working} onRecorded={(b) => void askWithFile(b, `voice.${b.type.includes('ogg') ? 'ogg' : 'webm'}`, 'lumi-audio')} onProblem={setProblem} />}
              <button type="submit" className="btn-ai-send-round" disabled={working || !text.trim()} aria-label="Send">
                <img src={img('icons/ai-buddy/btn-chat-send-pill.webp')} className="send-pill-ico" alt="" />
              </button>
            </form>
            <div className="als-lumi-status">
              {busy && <span role="status">{busy}</span>}
              {problem && (
                <span role="alert" className="als-lumi-problem">
                  {problem}{' '}
                  {lastRequest.current && !busy && !send.isPending && problem.startsWith('Lumi could not answer') && (
                    <button type="button" className="als-link-btn" onClick={() => { const r = lastRequest.current!; submit({ text: r.text, audioUploadId: r.audioUploadId, imageUploadId: r.imageUploadId }, { text: r.text ?? 'Question', input: r.audioUploadId ? 'voice' : r.imageUploadId ? 'photo' : 'text' }); setText(''); }}>
                      Try again
                    </button>
                  )}
                </span>
              )}
              {left !== null && !busy && !problem && <span className="als-lumi-left">{left} {left === 1 ? 'question' : 'questions'} left today</span>}
            </div>
          </>
        )}
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-reading-corner" />
      </div>
    </div>
  );
}

function StudentBubble({ text, input, at, avatar }: { text: string; input: LumiMessage['input']; at?: string; avatar: string | null }) {
  const src = avatarSrc(avatar) ?? img('characters/aarav-avatar.webp');
  return (
    <>
      <div className="ai-msg-row user-side">
        <div className="ai-msg-bubble user-bubble-purple">
          <span className="ai-bubble-text">
            {input === 'voice' && !text.startsWith('🎤') && <span aria-label="Voice question: ">🎤 </span>}
            {text}
          </span>
        </div>
        <img src={src} className="chat-avatar-user" alt="" />
      </div>
      {at && <div className="msg-timestamp-row">{formatTime(at, true)}</div>}
    </>
  );
}

function LumiBubble({ m, conversationId }: { m: LumiMessage; conversationId: string }) {
  const [vote, setVote] = useState<boolean | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [asked, setAsked] = useState(m.flagged);
  const feedback = useLumiFeedback();
  const escalate = useEscalateLumi();
  const local = m.id.startsWith('local-');

  const rate = (helpful: boolean) => {
    if (vote === helpful || local) return;
    setVote(helpful);
    feedback.mutate({ messageId: m.id, helpful }, { onError: () => setVote(null) });
    toast(helpful ? 'Thanks! Lumi is glad that helped. 💜' : 'Thanks for telling Lumi. 💜');
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plainText(m.text));
      toast('Copied!');
    } catch {
      toast('Could not copy on this device.');
    }
  };
  const listen = () => {
    if (speaking) {
      stopSpeaking();
      return setSpeaking(false);
    }
    if (speak(plainText(m.text), () => setSpeaking(false))) setSpeaking(true);
  };
  const askTeacher = () =>
    escalate.mutate(
      { conversationId, messageId: m.id },
      {
        onSuccess: () => {
          setAsked(true);
          toast('Sent! Your teacher will help you with this. 🙋');
        },
        onError: () => toast('Could not send to your teacher. Try again.'),
      },
    );

  return (
    <div className="ai-msg-row bot-side">
      <img src={img('characters/ai-robot-avatar.webp')} className="chat-avatar-robot" alt="" />
      <div className={`ai-msg-bubble bot-bubble-card${m.flagged ? ' als-lumi-flagged' : ''}`}>
        <span className="als-visually-hidden">Lumi says: </span>
        <SafeMarkdown text={m.text} className="bot-text-paragraph als-md" />
        {m.visual && <LumiVisual kind={m.visual} />}
        {m.flagged && <p className="als-lumi-note">🙋 Your teacher has been told and will help you with this.</p>}
        {m.sources.length > 0 && (
          <p className="als-lumi-sources">
            📖 From your lesson:{' '}
            {m.sources.map((s, i) => (
              <span key={s.lessonId}>
                {i > 0 && ', '}
                <Link to={P.lesson(s.lessonId, 'theory')}>{s.title}</Link> <span className="als-lumi-subject">({s.subjectName})</span>
              </span>
            ))}
          </p>
        )}
        <div className="ai-msg-reactions-bar">
          <div className="reaction-icons-group">
            <button type="button" className="btn-reaction-ico" title="Helpful" aria-label="This helped" aria-pressed={vote === true} disabled={local} onClick={() => rate(true)}>👍</button>{' '}
            <button type="button" className="btn-reaction-ico" title="Not helpful" aria-label="This did not help" aria-pressed={vote === false} disabled={local} onClick={() => rate(false)}>👎</button>{' '}
            <button type="button" className="btn-reaction-ico" title="Copy" aria-label="Copy Lumi's answer" onClick={() => void copy()}>📋</button>{' '}
            {!m.flagged && conversationId && (
              <button type="button" className="als-ask-teacher" disabled={asked || escalate.isPending} onClick={askTeacher}>
                {asked ? '✅ Teacher told' : '🙋 Ask my teacher'}
              </button>
            )}
          </div>
          {canSpeak() && (
            <button type="button" className="btn-listen-speech" aria-pressed={speaking} onClick={listen}>
              <img src={img('icons/ai-buddy/icon-speaker-audio.webp')} className="pill-mini-ico" alt="" />
              {speaking ? ' Stop' : ' Listen'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The demo's answer pictures, drawn from the app's own art. */
function LumiVisual({ kind }: { kind: NonNullable<LumiMessage['visual']> }) {
  if (kind === 'rain-cycle')
    return (
      <div className="ai-msg-diagram-wrap">
        <img src={img('illustrations/ai-visual-rain-cycle.webp')} alt="Picture: clouds, rain falling and trees" className="ai-visual-diagram-img" />
      </div>
    );
  const el = (src: string, label: string, cls = '') => (
    <div className={`diag-element-col${cls}`}>
      <img src={img(`illustrations/${src}.webp`)} className={`diag-element-img${cls ? ' leaf-img' : ''}`} alt="" />{' '}
      <span className={`diag-element-lbl${cls ? ' font-green-bold' : ''}`}>{label}</span>
    </div>
  );
  return (
    <div className="ai-photosynthesis-diagram-box" role="img" aria-label="Sunlight plus water goes into the leaf (photosynthesis), plus carbon dioxide, and makes food for the plant">
      <div className="diagram-elements-row" aria-hidden="true">
        {el('ai-sun', 'Sunlight')}
        <span className="diag-op-plus">+</span>
        {el('ai-water-drop', 'Water')}
        <span className="diag-op-arrow">➔</span>
        {el('ai-leaf', 'Photosynthesis', ' leaf-highlight')}
        <span className="diag-op-plus">+</span>
        <div className="diag-element-col">
          <div className="co2-pill-badge">
            CO₂
            <br />
            <small>(Carbon Dioxide)</small>
          </div>
        </div>
        <span className="diag-op-arrow">➔</span>
        {el('ai-plant-food', 'Food (for Plant)')}
      </div>
    </div>
  );
}

function LimitReached({ conversationId, message }: { conversationId?: string; message: string | null }) {
  const escalate = useEscalateLumi();
  return (
    <div className="als-lumi-limit" role="status">
      <img src={img('characters/ai-robot-thumbs-up.webp')} alt="" />
      <div>
        <h2>That's all for today!</h2>
        <p>{message ?? "You've asked Lumi a lot today! Come back tomorrow, or ask your teacher."}</p>
        {conversationId && (
          <button
            type="button"
            className="qz-btn qz-btn-green"
            disabled={escalate.isPending || escalate.isSuccess}
            onClick={() => escalate.mutate({ conversationId }, { onSuccess: () => toast('Sent! Your teacher will help you. 🙋') })}
          >
            {escalate.isSuccess ? '✅ Teacher told' : '🙋 Ask my teacher'}
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- hold to talk */
function HoldToTalk({ disabled, onRecorded, onProblem }: { disabled: boolean; onRecorded: (b: Blob) => void; onProblem: (m: string) => void }) {
  const [recording, setRecording] = useState(false);
  const rec = useRef<{ mr: MediaRecorder; stream: MediaStream; timer: number; chunks: Blob[]; cancelled: boolean } | null>(null);

  const start = async () => {
    if (disabled || rec.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
      return onProblem('Voice questions do not work on this device. Type your question instead.');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const r = { mr, stream, chunks: [] as Blob[], cancelled: false, timer: 0 };
      mr.ondataavailable = (e) => e.data.size && r.chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        window.clearTimeout(r.timer);
        rec.current = null;
        setRecording(false);
        const blob = new Blob(r.chunks, { type: mr.mimeType || 'audio/webm' });
        if (r.cancelled || blob.size < 1000) return onProblem(r.cancelled ? 'Recording stopped.' : 'Hold the button while you talk.');
        onRecorded(blob);
      };
      r.timer = window.setTimeout(() => mr.state === 'recording' && mr.stop(), MAX_VOICE_SECONDS * 1000);
      rec.current = r;
      mr.start();
      setRecording(true);
      playSound('click');
    } catch {
      onProblem('Lumi needs the microphone to hear you. Ask a grown-up to allow it, or type instead.');
    }
  };
  const stop = (cancel = false) => {
    const r = rec.current;
    if (!r) return;
    r.cancelled = cancel;
    if (r.mr.state === 'recording') r.mr.stop();
  };
  useEffect(() => () => stop(true), []);

  return (
    <button
      type="button"
      className={`als-lumi-mic${recording ? ' is-recording' : ''}`}
      aria-label={recording ? 'Recording. Let go to send' : 'Hold to ask with your voice'}
      aria-pressed={recording}
      title="Hold to talk"
      disabled={disabled}
      onPointerDown={(e) => {
        e.preventDefault();
        void start();
      }}
      onPointerUp={() => stop()}
      onPointerLeave={() => recording && stop()}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          void start();
        }
        if (e.key === 'Escape') stop(true);
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop();
      }}
    >
      <span aria-hidden="true">{recording ? '⏺' : '🎤'}</span>
    </button>
  );
}
