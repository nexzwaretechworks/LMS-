import { useState } from 'react';

/** ALS chart colours. Orange is below 3:1 on white, so every chart that uses it also shows labels and a legend. */
export const CHART = { blue: '#1265B5', orange: '#F59A23', track: '#E6EDF6', grid: '#E3E9F1', ink: '#17324D', muted: '#5B6B7E' };

interface Row { label: string; value: number; note?: string }

/** Horizontal bars, one series, values 0–100 written at the end of each bar. */
export function BarList({ rows, unit = '%', label }: { rows: Row[]; unit?: string; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="barlist" role="table" aria-label={label}>
      {rows.map((r, i) => (
        <div key={r.label} role="row" className={`barlist-row${hover === i ? ' hover' : ''}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          <span role="rowheader">{r.label}</span>
          <span className="barlist-track" role="cell" aria-label={`${r.value}${unit}`}>
            <i style={{ width: `${Math.max(1.5, Math.min(100, r.value))}%` }} />
            {hover === i && r.note && <em className="tip">{r.label}: {r.value}{unit} • {r.note}</em>}
          </span>
          <b role="cell">{r.value}{unit}</b>
        </div>
      ))}
    </div>
  );
}

/** Score trend over attempts: one 2px line, 8px markers, crosshair tooltip on hover. */
export function TrendLine({ points, label }: { points: { label: string; value: number; sub?: string }[]; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 220, L = 40, R = 16, T = 16, B = 34;
  if (!points.length) return null;
  const x = (i: number) => L + (points.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + ((100 - v) * (H - T - B)) / 100;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ');
  const h = hover !== null ? points[hover] : null;
  return (
    <figure className="trend" aria-label={label}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${points.map((p) => `${p.label} ${p.value}%`).join(', ')}`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
          setHover(best);
        }}>
        {[0, 25, 50, 75, 100].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={CHART.grid} strokeWidth="1" /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill={CHART.muted}>{v}</text></g>)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke={CHART.muted} strokeDasharray="3 3" />}
        <path d={path} fill="none" stroke={CHART.blue} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r={hover === i ? 6 : 4} fill={CHART.blue} stroke="#fff" strokeWidth="2" />)}
        {points.map((p, i) => (points.length <= 8 || i % Math.ceil(points.length / 8) === 0) && <text key={`l${i}`} x={x(i)} y={H - 12} textAnchor="middle" fontSize="11" fill={CHART.muted}>{p.label}</text>)}
        {/* label only the latest value */}
        <text x={x(points.length - 1)} y={y(points[points.length - 1].value) - 12} textAnchor="end" fontSize="12" fontWeight="700" fill={CHART.ink}>{points[points.length - 1].value}%</text>
      </svg>
      {h && <figcaption className="tip static">{h.sub ? `${h.sub} • ` : ''}{h.label}: <b>{h.value}%</b></figcaption>}
    </figure>
  );
}

/** Chapter completion per subject: completed (blue), in progress (orange), not started (track), with a legend and counts. */
export function StackedBars({ rows, label }: { rows: { label: string; done: number; part: number; total: number }[]; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="stacked" aria-label={label}>
      <ul className="legend">
        <li><i style={{ background: CHART.blue }} />Completed</li>
        <li><i style={{ background: CHART.orange }} />In progress</li>
        <li><i style={{ background: CHART.track, boxShadow: 'inset 0 0 0 1px #c9d5e4' }} />Not started</li>
      </ul>
      {rows.map((r, i) => (
        <div className="stacked-row" key={r.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          <span>{r.label}</span>
          <span className="stacked-track" role="img" aria-label={`${r.label}: ${r.done} completed, ${r.part} in progress, ${r.total - r.done - r.part} not started`}>
            <i style={{ width: `${(r.done / r.total) * 100}%`, background: CHART.blue }} />
            <i style={{ width: `${(r.part / r.total) * 100}%`, background: CHART.orange }} />
            {hover === i && <em className="tip">{r.done} completed • {r.part} in progress • {r.total - r.done - r.part} not started</em>}
          </span>
          <b>{r.done}/{r.total}</b>
        </div>
      ))}
    </div>
  );
}

/** Compact vertical bars for a dashboard card (one series, labelled). */
export function MiniBars({ rows }: { rows: Row[] }) {
  return (
    <div className="minibars" role="list">
      {rows.map((r) => (
        <div key={r.label} role="listitem" title={`${r.label}: ${r.value}%`} aria-label={`${r.label}: ${r.value}%`}>
          <b>{r.value}</b>
          <span><i style={{ height: `${Math.max(3, r.value)}%` }} /></span>
          <small>{r.label}</small>
        </div>
      ))}
    </div>
  );
}
