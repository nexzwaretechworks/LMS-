import {
  BookOpen,
  Boxes,
  CircleHelp,
  CirclePlay,
  ClipboardCheck,
  FileText,
  Gamepad2,
  Presentation,
  Volume2,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Note } from '@/components/common/display';
import { Chip, StatusChip } from '@/components/common/StatusChip';
import { FormError, FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/controls';
import { Drawer } from '@/components/ui/dialog';
import { useMutation } from '@/hooks/useMutation';
import type { ContentItem, ContentType } from '@/types';
import { formatDate, relativeTime } from '@/utils/dates';
import { CONTENT_TYPE_LABELS } from '@/utils/format';
import { reviewContent } from './service';

const PREVIEW: Record<ContentType, [icon: LucideIcon, title: string]> = {
  theory: [BookOpen, 'Lesson preview'],
  video: [CirclePlay, 'Video preview'],
  pdf: [FileText, 'PDF preview'],
  ppt: [Presentation, 'Slides preview'],
  word: [FileText, 'Document preview'],
  scorm: [Boxes, 'SCORM preview'],
  audio: [Volume2, 'Audio preview'],
  game: [Gamepad2, 'Game preview'],
  quiz: [CircleHelp, 'Quiz preview'],
  assessment: [ClipboardCheck, 'Assessment preview'],
};

/** The shape of the final player, page or question for each type. Real files arrive with the backend. */
function Preview({ item }: { item: ContentItem }) {
  const [Icon, title] = PREVIEW[item.type];
  const line = (w: string) => <span className={`block h-1.5 rounded-full bg-white/25 ${w}`} />;
  return (
    <figure className="flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-card bg-ink p-6 text-center text-white">
      <Icon className="size-9" strokeWidth={1.6} aria-hidden />
      <figcaption>
        <span className="block font-heading text-base font-semibold">{title}</span>
        <span className="mt-1 block text-[13px] text-white/85">{item.summary}</span>
      </figcaption>
      <div className="mt-3 w-full max-w-[280px]" aria-hidden>
        {(item.type === 'video' || item.type === 'audio') && (
          <span className="block h-1.5 rounded-full bg-white/25">
            <span className="block h-full w-1/4 rounded-full bg-accent" />
          </span>
        )}
        {['theory', 'pdf', 'word'].includes(item.type) && (
          <span className="block space-y-2">
            {line('w-full')}
            {line('w-5/6')}
            {line('w-2/3')}
          </span>
        )}
        {['ppt', 'scorm'].includes(item.type) && (
          <span className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-9 rounded-md bg-white/20" />
            ))}
          </span>
        )}
        {['quiz', 'assessment', 'game'].includes(item.type) && (
          <span className="grid grid-cols-2 gap-2">
            {['A', 'B', 'C', 'D'].map((x) => (
              <span key={x} className="rounded-md bg-white/20 py-1.5 text-xs font-semibold">
                {x}
              </span>
            ))}
          </span>
        )}
      </div>
    </figure>
  );
}

export function ContentDrawer({
  item,
  boardName,
  onClose,
}: {
  item: ContentItem;
  boardName: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [choice, setChoice] = useState<'approve' | 'request_changes' | null>(null);
  const review = useMutation(reviewContent, {
    inlineError: true,
    success: (r) =>
      r.status === 'published' ? `${r.title} published` : `Changes requested from ${r.authorName}`,
  });
  const decide = (decision: 'approve' | 'request_changes') => {
    if (decision === 'request_changes' && !reason.trim()) {
      setError('Give a reason so the creator knows what to change.');
      return;
    }
    setError('');
    setChoice(decision);
    void review.run(item.id, decision, reason);
  };

  return (
    <Drawer
      width={560}
      eyebrow={`${boardName} › Class ${item.classNo} › ${item.subject} › ${item.chapter}`}
      title={item.title}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <StatusChip status={item.status} />
          <Chip>{CONTENT_TYPE_LABELS[item.type]}</Chip>
          <Chip>v{item.versions[0].version}</Chip>
        </div>
        <Preview item={item} />
        {item.status === 'changes_requested' && (
          <Note tone="warning">
            Waiting for {item.authorName}. Requested change: {item.reviewNote}
          </Note>
        )}
        {item.status === 'draft' && (
          <Note>{item.authorName} has not submitted this draft for review yet.</Note>
        )}
        {item.publishedAt && item.status === 'published' && (
          <Note>Published on {formatDate(item.publishedAt)}. It can be added to packages.</Note>
        )}
        <section>
          <h3 className="mb-1 text-sm">Version history</h3>
          <ul className="text-[13px]">
            {item.versions.map((v, i) => (
              <li key={v.version} className="flex justify-between gap-4 border-b border-line py-2">
                <span>
                  Version {v.version}
                  {i === 0 && ' (current)'}
                </span>
                <span className="text-right text-muted">
                  {v.author} · {relativeTime(v.at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
        {item.status === 'in_review' && (
          <section aria-label="Review decision" className="rounded-card border border-line p-4">
            <h3 className="mb-2 text-[15px]">Review decision</h3>
            <FormError message={review.error} />
            <FormField label="Reason (needed to request changes)" error={error}>
              {(f) => (
                <Textarea
                  {...f}
                  value={reason}
                  placeholder="e.g. Add a worked example for 3/4"
                  onChange={(e) => {
                    setReason(e.target.value);
                    setError('');
                  }}
                />
              )}
            </FormField>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <Button
                variant="secondary"
                disabled={review.pending}
                loading={review.pending && choice === 'request_changes'}
                onClick={() => decide('request_changes')}
              >
                Request changes
              </Button>
              <Button
                disabled={review.pending}
                loading={review.pending && choice === 'approve'}
                onClick={() => decide('approve')}
              >
                Approve and publish
              </Button>
            </div>
          </section>
        )}
      </div>
    </Drawer>
  );
}
