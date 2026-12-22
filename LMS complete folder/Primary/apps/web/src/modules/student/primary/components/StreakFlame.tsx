import { useEffect, useRef, useState } from 'react';

/**
 * Compact animated streak flame (about 56px). Three flame layers flicker at different speeds, a soft glow
 * breathes behind them and a few embers drift up; the count and "Days" label sit still on the bright core.
 * All motion is CSS keyframes on transforms and opacity. With no streak the flame shows unlit.
 */
export function StreakFlame({ days }: { days: number }) {
  const bumped = useBumpOnIncrease(days);
  const lit = days > 0;
  const size = days >= 100 ? ' is-3digit' : days >= 10 ? ' is-2digit' : '';
  return (
    <div className={`als-flame${lit ? '' : ' is-out'}${bumped ? ' is-bumped' : ''}`} role="img" aria-label={`${days} day streak`}>
      <span className="als-flame-glow" aria-hidden="true" />
      <svg className="als-flame-svg" viewBox="0 0 64 72" aria-hidden="true">
        <defs>
          <linearGradient id="alsFlameOuter" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#ea580c" />
            <stop offset="55%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#fb923c" />
          </linearGradient>
          <linearGradient id="alsFlameMid" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fdba74" />
          </linearGradient>
          <radialGradient id="alsFlameCore" cx="50%" cy="68%" r="60%">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="55%" stopColor="#fef08a" />
            <stop offset="100%" stopColor="#fcd34d" />
          </radialGradient>
        </defs>
        {/* side tongues flick independently for shape variation */}
        <path className="als-flame-tongue is-left" d="M14 50C6 44 4 33 9 24c1 8 5 13 10 15z" fill="#f97316" />
        <path className="als-flame-tongue is-right" d="M50 50c8-6 10-17 5-26-1 8-5 13-10 15z" fill="#fb923c" />
        <path
          className="als-flame-outer"
          d="M32 2C36 14 52 22 56 40 60 58 48 70 32 70 16 70 4 58 8 40 10 30 16 26 18 18 22 24 22 28 24 30 26 20 28 10 32 2Z"
          fill="url(#alsFlameOuter)"
        />
        <path className="als-flame-mid" d="M32 20C35 29 47 34 49 47 51 60 42 67 32 67 22 67 13 60 15 47 16 40 20 37 22 32 24 36 25 38 27 39 28 32 30 26 32 20Z" fill="url(#alsFlameMid)" />
        <ellipse className="als-flame-core" cx="32" cy="52" rx="14" ry="13" fill="url(#alsFlameCore)" />
      </svg>
      <span className="als-flame-embers" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className={`als-flame-count${size}`} aria-hidden="true">
        <b>{days}</b>
        <small>{days === 1 ? 'Day' : 'Days'}</small>
      </span>
    </div>
  );
}

/** True for a moment after the value goes up (not on first render), so the flame can give a small burst. */
function useBumpOnIncrease(value: number, ms = 900) {
  const prev = useRef(value);
  const [bumped, setBumped] = useState(false);
  useEffect(() => {
    if (value > prev.current) {
      setBumped(true);
      const t = window.setTimeout(() => setBumped(false), ms);
      prev.current = value;
      return () => window.clearTimeout(t);
    }
    prev.current = value;
  }, [value, ms]);
  return bumped;
}
