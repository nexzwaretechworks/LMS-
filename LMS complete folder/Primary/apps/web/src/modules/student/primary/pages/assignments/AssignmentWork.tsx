import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  api,
  ApiError,
  uploadToSignedUrl,
  useAssignment,
  useSubmission,
  useSubmitAssignment,
  type Assignment,
} from '@als/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { img } from '../../assets';
import { ErrorState, Skeleton } from '../../components/QueryState';
import { playSound } from '../../fx/sound';
import { showModal } from '../../state/modal';
import { toast } from '../../state/toast';
import { answeredCount, asgPath, checkFile, fileSize, typeNames, useDraft, type DraftUpload } from './common';

/* ---------------------------------------------------------------- screen 5: answer (and review) */
export function AssignmentWork({ review = false }: { review?: boolean }) {
  const { id = '' } = useParams();
  const q = useAssignment(id);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={4} label="Loading questions…" />;
  const a = q.data;
  if (review ? a.status !== 'graded' : a.status !== 'todo') return <Navigate to={asgPath.detail(a.id)} replace />;
  if (!a.questions.length) return <Navigate to={review ? asgPath.detail(a.id) : asgPath.submit(a.id)} replace />;
  return review ? <ReviewPlayer a={a} /> : <Player a={a} />;
}

function Player({ a }: { a: Assignment }) {
  const navigate = useNavigate();
  const { draft, update } = useDraft(a.id);
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const q = a.questions[i]!;
  const last = i === a.questions.length - 1;
  useEffect(() => input.current?.focus(), [i]);

  const go = (to: number) => {
    playSound('pop');
    if (to < 0) return navigate(asgPath.detail(a.id));
    if (to >= a.questions.length) return navigate(asgPath.submit(a.id));
    setI(to);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      go(i + 1);
    }
  };

  return (
    <QuestionShell a={a} i={i} answers={draft.answers} onPick={(n) => go(n)}>
      <h1 className="asg-question-title">{q.title}</h1>
      <p className="asg-equation-large" id="asg-q-prompt">{q.prompt}</p>
      <div className="asg-input-wrap">
        <label className="als-visually-hidden" htmlFor="asg-answer">Your answer to question {i + 1}</label>
        <input
          ref={input}
          id="asg-answer"
          type="text"
          className="asg-text-input"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Type your answer..."
          aria-describedby="asg-q-prompt"
          maxLength={200}
          value={draft.answers[q.id] ?? ''}
          onChange={(e) => update((d) => ({ ...d, answers: { ...d.answers, [q.id]: e.target.value } }))}
          onKeyDown={onKey}
        />
      </div>
      {/* The demo's hidden feedback box still takes up space (its CSS sets display); keep the same height. */}
      <div className="asg-review-feedback" aria-hidden="true"></div>
      <div className="asg-nav-bottom-bar">
        <button className="btn-quiz-back" type="button" onClick={() => go(i - 1)}>
          {i === 0 ? '< Instructions' : '< Previous'}
        </button>{' '}
        <button className="btn-start-quiz-green btn-asg-next" type="button" onClick={() => go(i + 1)}>
          {last ? 'Finish & Submit ▶' : 'Next >'}
        </button>
      </div>
    </QuestionShell>
  );
}

function ReviewPlayer({ a }: { a: Assignment }) {
  const navigate = useNavigate();
  const sub = useSubmission(a.submissionId);
  const [i, setI] = useState(0);
  if (sub.isError) return <ErrorState error={sub.error} onRetry={() => sub.refetch()} />;
  if (!sub.data) return <Skeleton rows={4} />;
  const q = a.questions[i]!;
  const last = i === a.questions.length - 1;
  const mine = (sub.data.answers[q.id] ?? '').trim();
  const r = sub.data.review?.find((x) => x.questionId === q.id);
  const go = (to: number) => {
    playSound('pop');
    if (to < 0 || to >= a.questions.length) return navigate(asgPath.detail(a.id));
    setI(to);
  };
  return (
    <QuestionShell a={a} i={i} answers={sub.data.answers} onPick={go}>
      <h1 className="asg-question-title">{q.title}</h1>
      <p className="asg-equation-large">{q.prompt}</p>
      <div className="asg-input-wrap">
        <input type="text" className="asg-text-input" readOnly value={mine} aria-label={`Your answer to question ${i + 1}`} />
      </div>
      {r && (
        <p className={`asg-review-feedback ${r.correct ? 'is-correct' : 'is-wrong'}`} role="status">
          {r.correct ? `✓ Correct! Your answer: ${mine}` : `✕ ${mine ? `Your answer: ${mine}` : 'Not answered'} • Correct answer: ${r.correctAnswer}`}
        </p>
      )}
      <div className="asg-nav-bottom-bar">
        <button className="btn-quiz-back" type="button" onClick={() => go(i - 1)}>
          {i === 0 ? '< Result' : '< Previous'}
        </button>{' '}
        <button className="btn-start-quiz-green btn-asg-next" type="button" onClick={() => go(i + 1)}>
          {last ? 'Back to Result ▶' : 'Next >'}
        </button>
      </div>
    </QuestionShell>
  );
}

function QuestionShell({ a, i, answers, onPick, children }: { a: Assignment; i: number; answers: Record<string, string>; onPick: (n: number) => void; children: React.ReactNode }) {
  return (
    <div className="flow-screen-panel active-screen" id="asgScreen5" data-asg-screen="5">
      <div className="quiz-hud-top-bar">
        <div className="hud-subject-pill">
          <img src={img('icons/achievements/ach-star.webp')} className="pill-icon-inline" alt="" /> {a.title}
        </div>
        <div className="asg-progress-dots" role="group" aria-label="Assignment questions">
          {a.questions.map((qq, n) => {
            const done = (answers[qq.id] ?? '').trim() !== '';
            return (
              <button
                key={qq.id}
                type="button"
                className={`asg-dot${done ? ' dot-answered' : ''}${n === i ? ' dot-current' : ''}`}
                aria-label={`Question ${n + 1}${done ? ', answered' : ''}`}
                aria-current={n === i ? 'step' : undefined}
                onClick={() => onPick(n)}
              >
                {n + 1}
              </button>
            );
          })}
        </div>
        <div className="hud-counter-pill" aria-live="polite">
          Q {i + 1} of {a.questions.length}
        </div>
      </div>
      <div className="view-dashboard-card asg-work-card">{children}</div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 6: upload + submit */
interface Pending {
  key: string;
  file: File;
  percent: number;
  error: string | null;
  abort: AbortController;
}

export function AssignmentSubmit() {
  const { id = '' } = useParams();
  const q = useAssignment(id);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={4} />;
  if (q.data.status !== 'todo') return <Navigate to={asgPath.detail(id)} replace />;
  return <SubmitScreen a={q.data} />;
}

function SubmitScreen({ a }: { a: Assignment }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { draft, update, clear } = useDraft(a.id);
  const submit = useSubmitAssignment();
  const [pending, setPending] = useState<Pending[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const answered = answeredCount(a, draft.answers);
  const total = a.questions.length;
  const uploading = pending.some((p) => !p.error);
  const fileCount = draft.uploads.length + pending.length;

  // Cancel uploads still running if the child leaves the screen.
  const live = useRef(pending);
  live.current = pending;
  useEffect(() => () => live.current.forEach((p) => p.abort.abort()), []);

  const start = async (p: Pending) => {
    const set = (patch: Partial<Pending>) => setPending((list) => list.map((x) => (x.key === p.key ? { ...x, ...patch } : x)));
    try {
      const signed = await api.signUpload({ purpose: 'assignment', fileName: p.file.name, contentType: p.file.type, size: p.file.size });
      await uploadToSignedUrl(signed.uploadUrl, p.file, {
        method: signed.method,
        headers: signed.headers,
        signal: p.abort.signal,
        onProgress: (e) => set({ percent: e.percent }),
      });
      const done: DraftUpload = { uploadId: signed.uploadId, name: p.file.name, size: p.file.size };
      update((d) => ({ ...d, uploads: [...d.uploads, done] }));
      setPending((list) => list.filter((x) => x.key !== p.key));
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      set({ error: e instanceof ApiError ? e.message : 'Upload failed. Try again.', percent: 0 });
    }
  };

  const addFiles = (files: FileList | null) => {
    setProblem(null);
    if (!files?.length) return;
    let count = fileCount;
    const next: Pending[] = [];
    for (const file of Array.from(files)) {
      const err = checkFile(file, a.upload, count);
      if (err) {
        setProblem(err);
        continue;
      }
      count++;
      next.push({ key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`, file, percent: 0, error: null, abort: new AbortController() });
    }
    if (!next.length) return;
    setPending((list) => [...list, ...next]);
    next.forEach((p) => void start(p));
  };

  const retry = (p: Pending) => {
    const again = { ...p, error: null, percent: 0, abort: new AbortController() };
    setPending((list) => list.map((x) => (x.key === p.key ? again : x)));
    void start(again);
  };
  const dropPending = (p: Pending) => {
    p.abort.abort();
    setPending((list) => list.filter((x) => x.key !== p.key));
  };
  const dropUploaded = (u: DraftUpload) => update((d) => ({ ...d, uploads: d.uploads.filter((x) => x.uploadId !== u.uploadId) }));

  const hasWork = answered > 0 || draft.uploads.length > 0;
  const handIn = () => {
    if (uploading || submit.isPending) return;
    if (!hasWork) {
      setProblem(total ? 'Answer at least one question or add a photo of your work.' : 'Add a photo or file of your work first.');
      return;
    }
    const answers = Object.fromEntries(Object.entries(draft.answers).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    submit.mutate(
      { assignmentId: a.id, body: { uploadIds: draft.uploads.map((u) => u.uploadId), answers, idempotencyKey: draft.key } },
      {
        onSuccess: () => {
          clear();
          playSound('celebration');
          toast('📤 Assignment handed in!');
          navigate(asgPath.detail(a.id), { replace: true });
        },
        onError: (e) => {
          if (e.kind === 'conflict') {
            void qc.invalidateQueries({ queryKey: ['assignment', a.id] });
            showModal('Already handed in', 'You have already handed in this assignment.');
            clear();
            navigate(asgPath.detail(a.id), { replace: true });
          } else if (e.kind === 'invalid') {
            setProblem(e.message);
            if (e.code === 'invalid_upload') update((d) => ({ ...d, uploads: [] }));
          } else {
            setProblem('Could not hand in. Check your connection and press Submit again. Your work is saved.');
          }
        },
      },
    );
  };

  return (
    <div className="flow-screen-panel active-screen" id="asgScreen6" data-asg-screen="6">
      <div className="view-dashboard-card asg-submit-card">
        <div className="asg-stage-split">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="asg-stage-fox" />
          <div className="asg-stage-main">
            <div className="asg-submit-icon-circ" aria-hidden="true">
              <span className="asg-burst-rays"></span>{' '}
              <img src={img('icons/achievements/ach-clipboard-purple.webp')} alt="" className="submit-clip-img" />
              <div className="submit-check-badge">
                <img src={img('icons/achievements/ach-green-check.webp')} className="status-icon-inline" alt="" />
              </div>
            </div>
            <h1 className="submit-main-heading">Ready to Submit?</h1>
            <p className="submit-subheading">
              {total ? (
                <>
                  You have answered <strong>{answered} out of {total}</strong> questions.
                </>
              ) : (
                a.instructions
              )}
            </p>

            {a.upload.allowed && (
              <section className="als-asg-upload" aria-labelledby="asg-upload-h">
                <h2 id="asg-upload-h" className="als-asg-upload-title">
                  📎 Add a photo of your work <span className="als-asg-upload-rule">({typeNames(a.upload.acceptedTypes)}, up to {a.upload.maxSizeMb} MB, max {a.upload.maxFiles})</span>
                </h2>
                <ul className="als-asg-files" aria-label="Your files">
                  {draft.uploads.map((u) => (
                    <li key={u.uploadId} className="als-asg-file is-done">
                      <span className="als-asg-file-name">✅ {u.name}</span> <span className="als-asg-file-size">{fileSize(u.size)}</span>{' '}
                      <button type="button" className="als-asg-file-btn" onClick={() => dropUploaded(u)} aria-label={`Remove ${u.name}`}>
                        Remove
                      </button>
                    </li>
                  ))}
                  {pending.map((p) => (
                    <li key={p.key} className={`als-asg-file${p.error ? ' is-error' : ''}`}>
                      <span className="als-asg-file-name">{p.error ? '⚠️' : '⏫'} {p.file.name}</span>{' '}
                      {p.error ? (
                        <>
                          <span className="als-asg-file-error" role="alert">{p.error}</span>{' '}
                          <button type="button" className="als-asg-file-btn" onClick={() => retry(p)}>Try again</button>{' '}
                        </>
                      ) : (
                        <progress className="als-asg-progress" max={100} value={p.percent} aria-label={`Uploading ${p.file.name}`}>
                          {p.percent}%
                        </progress>
                      )}{' '}
                      <button type="button" className="als-asg-file-btn" onClick={() => dropPending(p)} aria-label={`Cancel ${p.file.name}`}>
                        {p.error ? 'Remove' : 'Cancel'}
                      </button>
                    </li>
                  ))}
                </ul>
                {fileCount < a.upload.maxFiles && (
                  <div className="als-asg-upload-actions">
                    <button type="button" className="btn-review-answers" onClick={() => fileInput.current?.click()}>
                      🖼️ Choose file
                    </button>{' '}
                    <button type="button" className="btn-review-answers" onClick={() => cameraInput.current?.click()}>
                      📷 Take a photo
                    </button>
                    <input
                      ref={fileInput}
                      type="file"
                      hidden
                      multiple={a.upload.maxFiles > 1}
                      accept={a.upload.acceptedTypes.join(',')}
                      data-testid="asg-file-input"
                      onChange={(e) => {
                        addFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={cameraInput}
                      type="file"
                      hidden
                      accept={a.upload.acceptedTypes.filter((t) => t.startsWith('image/')).join(',')}
                      capture="environment"
                      onChange={(e) => {
                        addFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </div>
                )}
              </section>
            )}

            {problem && (
              <p className="als-asg-problem" role="alert">
                {problem}
              </p>
            )}

            <div className="submit-actions-group">
              <button type="button" className="btn-start-quiz-green-giant" onClick={handIn} aria-disabled={uploading || submit.isPending}>
                {submit.isPending ? 'Submitting…' : uploading ? 'Uploading…' : 'Submit Assignment ▶'}
              </button>{' '}
              {total > 0 ? (
                <Link className="btn-review-answers" to={asgPath.work(a.id)}>✏️ Review Answers</Link>
              ) : (
                <Link className="btn-review-answers" to={asgPath.detail(a.id)}>← Instructions</Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
