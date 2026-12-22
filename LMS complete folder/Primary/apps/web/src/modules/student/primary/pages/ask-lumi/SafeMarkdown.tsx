import { Fragment, type ReactNode } from 'react';

/**
 * The small piece of markdown Lumi's answers use (paragraphs, **bold**, "- " and "1. " lists), turned into React
 * elements. HTML is never interpreted: every character ends up as a text node, so "<img onerror=…>" is shown as
 * those characters. This replaces the demo's innerHTML chat (an XSS bug).
 */
export type MdBlock =
  | { kind: 'p'; lines: string[] }
  | { kind: 'ul' | 'ol'; items: string[] };

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBER = /^\s*\d+[.)]\s+(.*)$/;

export function parseMarkdown(src: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  for (const line of src.replace(/\r\n?/g, '\n').split('\n')) {
    const last = blocks[blocks.length - 1];
    const b = BULLET.exec(line);
    const n = b ? null : NUMBER.exec(line);
    if (b || n) {
      const kind = b ? 'ul' : 'ol';
      const text = (b ?? n)![1]!;
      if (last && last.kind === kind) last.items.push(text);
      else blocks.push({ kind, items: [text] });
    } else if (!line.trim()) {
      blocks.push({ kind: 'p', lines: [] }); // paragraph break (empty ones are dropped below)
    } else if (last && last.kind === 'p') {
      last.lines.push(line.trim());
    } else {
      blocks.push({ kind: 'p', lines: [line.trim()] });
    }
  }
  return blocks.filter((x) => (x.kind === 'p' ? x.lines.length > 0 : true));
}

/** "**bold**" spans; anything else (including unmatched "**") stays literal text. */
export function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let at = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push(<strong key={m.index}>{m[1]}</strong>);
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

/** Plain text for copy and read-aloud. */
export const plainText = (src: string) =>
  parseMarkdown(src)
    .map((b) => (b.kind === 'p' ? b.lines.join(' ') : b.items.map((t, i) => (b.kind === 'ol' ? `${i + 1}. ${t}` : t)).join('\n')))
    .join('\n\n')
    .replace(/\*\*(.+?)\*\*/g, '$1');

export function SafeMarkdown({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {parseMarkdown(text).map((b, i) =>
        b.kind === 'p' ? (
          <p key={i}>
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        ) : b.kind === 'ul' ? (
          <ul key={i}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>
        ) : (
          <ol key={i}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ol>
        ),
      )}
    </div>
  );
}
