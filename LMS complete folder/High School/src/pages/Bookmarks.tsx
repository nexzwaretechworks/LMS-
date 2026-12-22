import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ResourceRow } from '../components/Resources';
import { Chips, Empty, Field, Notice } from '../components/ui';
import type { Resource, ResourceKind } from '../data/types';
import { useApp } from '../state';

export function BookmarksPage() {
  const app = useApp();
  const [kind, setKind] = useState<'all' | ResourceKind>('all');
  const [subject, setSubject] = useState('');
  const saved = app.resources.filter((r) => r.saved).sort((a, b) => b.saved!.localeCompare(a.saved!));
  // Remembers what was on the page, so a removed item can be put back.
  const [seen] = useState<Map<string, Resource>>(new Map());
  const gone = [...seen.keys()].map(app.resource).filter((r): r is Resource => !!r && !r.saved).pop();
  saved.forEach((r) => { seen.delete(r.id); seen.set(r.id, r); });
  const list = saved.filter((r) => (kind === 'all' || r.kind === kind) && (!subject || r.code === subject));
  const count = (k: ResourceKind) => saved.filter((r) => r.kind === k).length;
  return (
    <>
      <h1>My Bookmarks</h1>
      {gone && <Notice>Removed “{gone.title}”. <button className="link" onClick={() => app.toggleBookmark(gone)}>Undo</button></Notice>}
      {saved.length === 0 ? <Empty title="Nothing saved yet">Press the bookmark sign on any lesson, video or PDF and it will appear here. <Link to="/learning">Go to My Learning</Link></Empty> : (
        <>
          <div className="filters">
            <Chips label="Type" value={kind} onChange={setKind} items={[['all', `All (${saved.length})`], ['lesson', `Lessons (${count('lesson')})`], ['video', `Videos (${count('video')})`], ['pdf', `PDFs (${count('pdf')})`]]} />
            <Field label="Subject"><select value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All subjects</option>{app.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          </div>
          <div className="rows">{list.map((r) => <ResourceRow key={r.id} r={r} place />)}</div>
          {!list.length && <Empty title="No bookmarks match">Choose another type or subject.</Empty>}
        </>
      )}
    </>
  );
}
