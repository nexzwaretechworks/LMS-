import { BookOpen, FileQuestion, FileText, Layers, ScrollText, Search, Trash2, Video, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, Go, Tabs, Title, useTab } from '../components/ui';
import { fmtDate, useApp, useSession, type BookmarkKind } from '../state';

const TABS = [['all', 'All'], ['lesson', 'Lessons'], ['notes', 'Notes'], ['video', 'Videos'], ['material', 'Materials'], ['paper', 'Papers'], ['question', 'Questions']] as const;
const LOOK: Record<BookmarkKind, [LucideIcon, string]> = { lesson: [BookOpen, 'Lesson'], notes: [FileText, 'Notes'], video: [Video, 'Video lesson'], material: [Layers, 'Material'], paper: [ScrollText, 'Question paper'], question: [FileQuestion, 'Question'] };

export function BookmarksPage() {
  const app = useApp();
  const { setToast } = useSession();
  const [tab, setTab] = useTab(TABS.map((t) => t[0]), 'all');
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const list = app.data.bookmarks.filter((b) => (tab === 'all' || b.kind === tab) && (!term || `${b.title} ${b.sub}`.toLowerCase().includes(term)));
  const count = (k: BookmarkKind) => app.data.bookmarks.filter((b) => b.kind === k).length;
  return (
    <>
      <Title>My Bookmarks</Title>
      <div className="toolbar">
        <label className="search-field"><Search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your bookmarks" aria-label="Search bookmarks" /></label>
        <span className="muted">{app.data.bookmarks.length} saved</span>
      </div>
      <Tabs items={TABS.map(([k, l]) => [k, k === 'all' ? l : `${l} (${count(k as BookmarkKind)})`] as const)} value={tab} onChange={setTab} />
      <div className="rows">
        {list.map((b) => {
          const [I, label] = LOOK[b.kind];
          return (
            <div className="row-card" key={b.id}>
              <span className="n-ico blue"><I size={20} /></span>
              <Link className="grow" to={b.to}><b className="clamp">{b.title}</b><small>{label} • {b.sub} • saved {fmtDate(b.at)}</small></Link>
              <Link className="chip" to={b.to}>Open</Link>
              <button onClick={() => { app.toggleBookmark(b); setToast('Removed from My Bookmarks'); }} aria-label={`Remove ${b.title}`} title="Remove"><Trash2 size={19} /></button>
            </div>
          );
        })}
        {!list.length && (
          <Empty mascot title={term ? `No bookmarks match “${q}”` : 'No bookmarks yet'}>
            Use the Bookmark button on any chapter, note, video, paper or question to save it here.
            {!term && <div><Go to="/materials">Browse Study Materials</Go></div>}
          </Empty>
        )}
      </div>
    </>
  );
}
