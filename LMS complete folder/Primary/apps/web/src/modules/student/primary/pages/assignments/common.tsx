import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Assignment, AssignmentStatus } from '@als/api-client';
import { newIdempotencyKey } from '@als/api-client';
import { P } from '../../paths';

export const asgPath = {
  hub: P.assignments,
  subjects: `${P.assignments}/subjects`,
  subject: (subjectId: string) => `${P.assignments}/subjects/${subjectId}`,
  status: (s: AssignmentStatus) => `${P.assignments}/status/${s}`,
  history: `${P.assignments}/mine`,
  detail: (id: string) => P.assignment(id),
  work: (id: string) => `${P.assignment(id)}/work`,
  submit: (id: string) => `${P.assignment(id)}/submit`,
  answers: (id: string) => `${P.assignment(id)}/answers`,
};

/** Status names shown to the child. The API's statuses are todo / submitted / graded. */
export const STATUS_TEXT: Record<AssignmentStatus, string> = { todo: 'To Do', submitted: 'In Review', graded: 'Graded' };

/** The demo's clay colour per subject on the "Select a Subject" grid. */
export const CLAY: Record<string, string> = { maths: 'purple', english: 'orange', evs: 'green', science: 'cyan', tamil: 'pink', art: 'yellow' };

/** The demo's crumb bar on the assignment screens (`.flow-breadcrumbs-bar`). */
export function AsgCrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="flow-breadcrumbs-bar" aria-label="Breadcrumb">
      {items.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="bc-sep" aria-hidden="true">{'>'}</span>}
          {c.to ? (
            <Link className="bc-link" to={c.to}>{c.label}</Link>
          ) : (
            <span className="bc-curr" aria-current="page">{c.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

export function scoreBadge(marks: number, max: number) {
  const pct = max ? marks / max : 0;
  return pct >= 0.8 ? 'badge-green-score' : pct >= 0.5 ? 'badge-orange-score' : 'badge-red-score';
}

export const isOverdue = (a: Pick<Assignment, 'dueAt' | 'status'>) => a.status === 'todo' && new Date(a.dueAt).getTime() < Date.now();

/* ---------------------------------------------------------------- draft
 * Typed answers, finished uploads and the hand-in key live in sessionStorage until the
 * work is handed in, so moving between the question and submit screens (or reloading)
 * loses nothing. Files themselves are on the server once uploaded; only their ids are kept.
 */
export interface DraftUpload {
  uploadId: string;
  name: string;
  size: number;
}
export interface Draft {
  answers: Record<string, string>;
  uploads: DraftUpload[];
  key: string;
}

const draftKey = (id: string) => `als-asg-draft-${id}`;

function readDraft(id: string): Draft {
  try {
    const raw = sessionStorage.getItem(draftKey(id));
    if (raw) {
      const d = JSON.parse(raw) as Partial<Draft>;
      return { answers: d.answers ?? {}, uploads: d.uploads ?? [], key: d.key ?? newIdempotencyKey() };
    }
  } catch {
    /* storage blocked or corrupt: start a new draft */
  }
  return { answers: {}, uploads: [], key: newIdempotencyKey() };
}

export function useDraft(id: string) {
  const [draft, setDraft] = useState<Draft>(() => readDraft(id));
  useEffect(() => setDraft(readDraft(id)), [id]);
  const update = useCallback(
    (fn: (d: Draft) => Draft) =>
      setDraft((d) => {
        const next = fn(d);
        try {
          sessionStorage.setItem(draftKey(id), JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      }),
    [id],
  );
  const clear = useCallback(() => {
    try {
      sessionStorage.removeItem(draftKey(id));
    } catch {
      /* ignore */
    }
  }, [id]);
  return { draft, update, clear };
}

export const answeredCount = (a: Assignment, answers: Record<string, string>) =>
  a.questions.filter((q) => (answers[q.id] ?? '').trim() !== '').length;

/** "2.4 MB" / "245 KB" */
export function fileSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const TYPE_NAME: Record<string, string> = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP', 'application/pdf': 'PDF' };
export const typeNames = (types: string[]) => types.map((t) => TYPE_NAME[t] ?? t.split('/')[1]?.toUpperCase() ?? t).join(', ');

/** Client-side file checks. The server checks again when it signs the upload. */
export function checkFile(file: File, rules: Assignment['upload'], already: number): string | null {
  if (already >= rules.maxFiles) return `You can add up to ${rules.maxFiles} files.`;
  if (!rules.acceptedTypes.includes(file.type)) return `“${file.name}” is not a ${typeNames(rules.acceptedTypes)} file.`;
  if (file.size > rules.maxSizeMb * 1024 * 1024) return `“${file.name}” is ${fileSize(file.size)}. Files must be smaller than ${rules.maxSizeMb} MB.`;
  if (file.size === 0) return `“${file.name}” is empty.`;
  return null;
}
