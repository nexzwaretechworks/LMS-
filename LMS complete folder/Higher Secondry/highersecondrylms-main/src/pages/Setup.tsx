import { ArrowRight, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BarsArt, FlaskArt, PaletteArt, Target } from '../components/Art';
import { Box } from '../components/ui';
import { PROFILE } from '../data/lms';
import { GOALS, STREAMS, type GoalId, type Stream } from '../data/subjects';
import { useApp, useSession } from '../state';

const ART: Record<Stream, () => JSX.Element> = { science: FlaskArt, commerce: BarsArt, arts: PaletteArt };

/** Class and stream come from the school record; the student sees them here but cannot change them. */
export function SetupPage() {
  const { patch } = useSession();
  const go = useNavigate();
  const Art = ART[PROFILE.stream];
  const next = () => { patch(() => ({ cls: PROFILE.cls, stream: PROFILE.stream })); go('/setup/goal'); };
  return (
    <div className="setup">
      <h1>Your Class</h1>
      <div className="pick-2"><div className="pick on ro" aria-label={`Class ${PROFILE.cls}`}>Class {PROFILE.cls}<Lock className="tick" size={24} strokeWidth={2.4} /></div></div>
      <h1>Your Stream</h1>
      <div className="pick-3"><div className="pick stream on ro" aria-label={STREAMS[PROFILE.stream].name}><Art />{STREAMS[PROFILE.stream].name}<Lock className="tick" size={24} strokeWidth={2.4} /></div></div>
      <p className="ro-note"><Lock size={16} /> Your class and stream are set by the school office. Please contact the office if they are wrong.</p>
      <button className="btn big" onClick={next}>Continue <ArrowRight size={24} /></button>
    </div>
  );
}

export function GoalPage() {
  const { data } = useApp();
  const { patch } = useSession();
  const go = useNavigate();
  const toggle = (id: GoalId) => patch((d) => ({ goals: d.goals.includes(id) ? d.goals.filter((g) => g !== id) : GOALS.map((g) => g.id).filter((g) => g === id || d.goals.includes(g)) }));
  const chosen = GOALS.filter((g) => data.goals.includes(g.id));
  return (
    <div className="setup goal">
      <h1>Set Your Exam Goal</h1><p>Choose your primary and additional targets</p>
      <div className="goal-grid">
        <div className="goal-list">
          {GOALS.map((g) => {
            const on = data.goals.includes(g.id);
            return <button key={g.id} className={`goal-row${on ? ' on' : ''}`} role="checkbox" aria-checked={on} onClick={() => toggle(g.id)}><Box on={on} label="" /><span><b>{g.name}</b> {g.note}</span></button>;
          })}
        </div>
        <div className="goal-side">
          <Target size={180} />
          <div className="goal-card"><span>Your Goal</span><b>{chosen.map((g) => g.short).join(' + ') || 'Not set'}</b><em>Target: Class {data.cls}</em></div>
        </div>
      </div>
      <button className="btn big" disabled={!chosen.length} onClick={() => { patch(() => ({ setupDone: true })); go('/'); }}>Get Started <ArrowRight size={24} /></button>
    </div>
  );
}
