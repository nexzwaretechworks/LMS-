// Markup ported from the original demo (index.html) by scripts/html-to-jsx.mjs.
export function SvgDefs() {
  return (
    <svg style={{ position: "absolute", width: "0", height: "0", overflow: "hidden" }} aria-hidden="true">
      <defs>
        <radialGradient id="appleRedGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ff7b7b"></stop>
          <stop offset="35%" stopColor="#ef4444"></stop>
          <stop offset="85%" stopColor="#b91c1c"></stop>
          <stop offset="100%" stopColor="#7f1d1d"></stop>
        </radialGradient>
        <linearGradient id="appleLeafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#86efac"></stop>
          <stop offset="100%" stopColor="#16a34a"></stop>
        </linearGradient>
      </defs>
    </svg>
  );
}
