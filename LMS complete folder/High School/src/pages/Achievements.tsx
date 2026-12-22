import { ArrowRight, ChevronRight, Link2, Printer, X } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Badge, Flame, LogoMark, StarArt, type BadgeKind } from '../components/Art';
import { Icon } from '../components/Icon';
import { Bar, Empty, Tabs } from '../components/ui';
import type { Certificate } from '../data/types';
import { PASS_MARK, fullDate, shortDate, useApp, useLoad, useSession } from '../state';
import { BRAND, cheerOfTheDay, Mascot } from '../components/Brand';

/** Which badges are earned is worked out by the server. */
const BADGES: { kind: BadgeKind; name: string; text: string }[] = [
  { kind: 'star', name: 'Chapter Master', text: 'Complete 5 chapters' },
  { kind: 'crown', name: 'Quiz Ace', text: 'Score 80%+ in a quiz' },
  { kind: 'flame', name: 'Consistent Learner', text: '7-day streak' },
  { kind: 'book', name: 'Bookworm', text: 'Read 10 theory pages' },
  { kind: 'target', name: 'Sharp Shooter', text: 'Solve 20 practice questions' },
  { kind: 'bolt', name: 'Quick Starter', text: 'Learn 5 days in a row' },
  { kind: 'medal', name: 'Top Ten', text: 'Reach the class top 10' },
  { kind: 'rocket', name: 'Fast Finisher', text: 'Submit 3 assignments early' },
];

const TABS = ['mine', 'milestones', 'certificates'];

export function AchievementsPage() {
  const app = useApp();
  const [params, setParams] = useSearchParams();
  const tab = Math.max(0, TABS.indexOf(params.get('tab') ?? ''));
  const [all, setAll] = useState(false);
  const [cert, setCert] = useState<Certificate | null>(null);
  const { streak, badges, certificates } = app;
  const earned = BADGES.filter((b) => badges[b.kind]);
  const order = [...earned, ...BADGES.filter((b) => !badges[b.kind])];
  const doneCount = Object.values(app.chapters).filter((c) => c.completed).length;
  const high = app.tests.filter((t) => t.score >= PASS_MARK).length;
  const milestones: [string, number, number][] = [['Complete 50 chapters', doneCount, 50], ['Reach 1,000 points', app.points, 1000], ['Keep a 30-day streak', streak, 30], ['Take 20 tests', app.tests.length, 20], [`Score ${PASS_MARK}%+ in 10 tests`, high, 10]];
  return (
    <>
      <h1>Achievements & Badges</h1>
      <Tabs items={['My Achievements', 'Milestones', 'Certificates']} value={tab} onChange={(i) => setParams(i ? { tab: TABS[i] } : {}, { replace: true })} />
      {tab === 0 && (
        <>
          <section className="card cheer">
            <Mascot height={112} />
            <div>
              <h2>{earned.length ? `Brilliant work, ${app.student.name.split(' ')[0]}!` : 'Your first badge is waiting!'}</h2>
              <p>{earned.length ? `You have earned ${earned.length} of ${BADGES.length} badges. ${cheerOfTheDay()}` : 'Finish a chapter or score well in a quiz to earn it.'}</p>
            </div>
            <span className="pill violet-pill">{app.points} points</span>
          </section>
          <div className="quad">
            <section className="card"><Flame size={68} /><b>{streak}</b><span>Day Streak</span></section>
            <section className="card"><StarArt size={68} /><b>{app.points}</b><span>Points Earned</span></section>
            <section className="card"><Icon name="starTrophy" size={68} /><b>{earned.length}</b><span>Badges</span></section>
            <section className="card"><Icon name="certificate" size={68} /><b>{certificates.filter((c) => !c.revoked).length}</b><span>Certificates</span></section>
          </div>
          <section className="panel">
            <header className="panel-h"><h2>My Badges</h2><button className="link" onClick={() => setAll(!all)}>{all ? 'Show Less' : 'View All'} <ArrowRight size={22} /></button></header>
            <div className="badges">{(all ? order : order.slice(0, 3)).map((b) => <div key={b.name} className="card"><Badge kind={b.kind} locked={!badges[b.kind]} /><b>{b.name}</b><span>{b.text}</span></div>)}</div>
          </section>
        </>
      )}
      {tab === 1 && <div className="rows">{milestones.map(([t, v, goal]) => <div key={t} className="row tall"><Icon name="starTrophy" size={54} /><span className="row-t"><b>{t}</b><Bar pct={Math.min(100, Math.round((v / goal) * 100))} label={t} /></span><span className="pct">{Math.min(v, goal)} / {goal}</span></div>)}</div>}
      {tab === 2 && (certificates.length ? (
        <div className="rows">{certificates.map((c) => <button key={c.id} className="row tall" disabled={!!c.revoked} onClick={() => setCert(c)}><Icon name="certificate" size={54} /><span className="row-t"><b>{c.title}</b>Awarded on {shortDate(c.date)}</span>{c.revoked ? <span className="pill red">Withdrawn</span> : <ChevronRight size={24} />}</button>)}</div>
      ) : <Empty title="No certificates yet">You earn one when you finish every chapter in a subject or pass an exam that gives a certificate.</Empty>)}
      {cert && <CertificateView c={cert} close={() => setCert(null)} />}
    </>
  );
}

function CertificateView({ c, close }: { c: Certificate; close: () => void }) {
  const { student } = useApp();
  const { setToast } = useSession();
  const { data: qr, error } = useLoad<{ url: string; image: string }>(`/certificates/${c.id}/qr`);
  const copy = async () => { try { await navigator.clipboard.writeText(qr!.url); setToast('Verification link copied.'); } catch { setToast(qr!.url); } };
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={c.title} onClick={close} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div className="cert" onClick={(e) => e.stopPropagation()}>
        <button className="close" autoFocus onClick={close} aria-label="Close"><X /></button>
        <LogoMark size={76} /><p>Certificate of Achievement</p><h2>{c.holder}</h2><p>Class {student.cls} – Section {student.section}</p><h3>{c.title}</h3><p className="muted">{BRAND.product} • {fullDate(c.date)}</p>
        <div className="qr">{qr ? <img src={qr.image} width={124} height={124} alt={`QR code that opens ${qr.url}`} /> : <span className="qr-wait">{error ?? 'Loading…'}</span>}<span><b>Scan to verify</b>ID: {c.id}</span></div>
        <div className="acts"><button className="btn" disabled={!qr} onClick={() => window.print()}><Printer size={20} /> Print</button><button className="btn ghost" disabled={!qr} onClick={copy}><Link2 size={20} /> Copy link</button></div>
      </div>
    </div>
  );
}
