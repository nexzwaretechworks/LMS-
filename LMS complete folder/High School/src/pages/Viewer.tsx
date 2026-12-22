import { Bot, ChevronLeft, ChevronRight, Download, ZoomIn, ZoomOut } from 'lucide-react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { fileUrl } from '../api';
import { BookmarkButton, resourceLink, resourceState, useTracker } from '../components/Resources';
import { Bar, Crumbs, Empty, Loading, Problem } from '../components/ui';
import { VideoFile } from '../components/VideoFile';
import type { Resource } from '../data/types';
import { useApp } from '../state';

GlobalWorkerOptions.workerSrc = worker;

/** PDFs and uploaded videos. Lessons and built-in videos have their own pages. */
export default function ViewerPage() {
  const app = useApp();
  const { id = '' } = useParams();
  const r = app.resource(id);
  if (!r) return <Empty title="This item is not available">Your school may have withdrawn it. <Link to="/learning">Go to My Learning</Link></Empty>;
  if (!r.file_id) return <Navigate to={resourceLink(r)} replace />;
  const base = `/learning/${r.code}/${r.n}`;
  return (
    <>
      <Crumbs back={base} items={[{ label: r.subject, to: `/learning/${r.code}` }, { label: `Ch. ${r.n}`, to: base }, { label: r.kind === 'pdf' ? 'PDF' : 'Video' }]} />
      <header className="head"><h1>{r.title}</h1><BookmarkButton r={r} text /></header>
      <div className="split">
        {r.kind === 'pdf' ? <Pdf key={r.id} r={r} /> : <section className="card player"><VideoFile key={r.id} r={r} /></section>}
        <aside className="stack">
          <section className="card pad"><h2>Your progress</h2><Bar pct={r.pct} label="Progress" /><p className="gap">{r.kind === 'pdf' ? `${Math.round((r.pct / 100) * r.units)} of ${r.units} pages read` : `${r.pct}% watched`}</p></section>
          <section className="card pad"><h2>In this chapter</h2><ul className="mini-list">{app.chapterResources(r.code, r.n).map((x) => <li key={x.id}>{x.id === r.id ? <b aria-current="page">{x.title}</b> : <Link to={resourceLink(x)}><b>{x.title}</b></Link>}<span>{resourceState(x)}</span></li>)}</ul></section>
        </aside>
      </div>
    </>
  );
}

function Pdf({ r }: { r: Resource }) {
  const [params, setParams] = useSearchParams();
  const [start] = useState(() => r.position || 1);
  const page = Math.min(r.units, Math.max(1, Number(params.get('page')) || start));
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [text, setText] = useState('');
  const [tries, setTries] = useState(0);
  const [width, setWidth] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  /** The page being drawn. A canvas can take only one drawing at a time. */
  const drawing = useRef<Promise<unknown>>(Promise.resolve());
  const { mark, flush } = useTracker(r);

  useEffect(() => {
    let stop = false;
    setError(false);
    const task = getDocument({ url: fileUrl(r.file_id!), isEvalSupported: false });
    task.promise.then((d) => { if (!stop) setDoc(d); }).catch(() => { if (!stop) setError(true); });
    return () => { stop = true; setDoc(null); void task.destroy(); };
  }, [r.file_id, tries]);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!doc || !width) return;
    let stop = false;
    let cancel = () => {};
    (async () => {
      const p = await doc.getPage(page);
      await drawing.current;
      if (stop || !canvas.current) return;
      const c = canvas.current, shown = (Math.min(width, 900) * zoom), sharp = Math.min(2, window.devicePixelRatio || 1);
      const view = p.getViewport({ scale: (shown / p.getViewport({ scale: 1 }).width) * sharp });
      c.width = view.width; c.height = view.height; c.style.width = `${shown}px`;
      const job = p.render({ canvasContext: c.getContext('2d')!, viewport: view });
      cancel = () => job.cancel();
      drawing.current = job.promise.catch(() => {});
      await job.promise;
      const t = await p.getTextContent();
      if (!stop) setText(t.items.map((i) => ('str' in i ? i.str : '')).join(' '));
    })().catch((e) => { if (!stop && e?.name !== 'RenderingCancelledException') setError(true); });
    return () => { stop = true; cancel(); };
  }, [doc, page, width, zoom]);
  // A page counts as read after two seconds on screen, so flicking through does not complete the PDF.
  useEffect(() => {
    if (!doc) return;
    mark(page);
    const t = setTimeout(() => { mark(page, page - 1, page); void flush(); }, 2000);
    return () => clearTimeout(t);
  }, [doc, page, mark, flush]);

  const to = (n: number) => setParams({ page: String(Math.min(r.units, Math.max(1, n))) }, { replace: true });
  return (
    <section className="card pdf" tabIndex={0} aria-label={`${r.title}, page ${page} of ${r.units}`} onKeyDown={(e) => { if (e.key === 'ArrowRight') to(page + 1); if (e.key === 'ArrowLeft') to(page - 1); }}>
      <div className="pdf-bar">
        <button className="mark-btn" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)} aria-label="Zoom out"><ZoomOut size={24} /></button>
        <button className="mark-btn" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)} aria-label="Zoom in"><ZoomIn size={24} /></button>
        <a className="mark-btn" href={fileUrl(r.file_id!)} download={`${r.title}.pdf`} aria-label="Download PDF"><Download size={24} /></a>
        <Link className="link" to={`/buddy?about=${encodeURIComponent(`${r.title}, page ${page}`)}`}><Bot size={22} /> Ask Lumi about this page</Link>
      </div>
      <div className="pdf-page" ref={box}>
        {error ? <Problem text="This PDF could not be opened. Check your connection, then try again." retry={() => setTries(tries + 1)} /> : <>{!doc && <Loading />}<canvas ref={canvas} hidden={!doc} aria-hidden="true" /><p className="sr">{text}</p></>}
      </div>
      <div className="pdf-nav">
        <button className="btn ghost" disabled={page <= 1} onClick={() => to(page - 1)}><ChevronLeft size={22} /> Previous</button>
        <b aria-live="polite">Page {page} of {r.units}</b>
        <button className="btn" disabled={page >= r.units} onClick={() => to(page + 1)}>Next <ChevronRight size={22} /></button>
      </div>
    </section>
  );
}
