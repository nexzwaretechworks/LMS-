import { useState, type CSSProperties, type ReactNode } from 'react';

/**
 * ALS brand assets. They are the client's own files, served from public/brand/:
 *   public/brand/als-logo.png     the official ALS logo
 *   public/brand/als-mascot.png               the ALS hedgehog mascot, as supplied (kept unchanged)
 *   public/brand/als-mascot-transparent.png   the same character with the white background removed
 * Until a file is there, the logo falls back to the name "ALS" in text and the mascot is left out
 * (or replaced by `fallback`), so no page shows a broken image.
 */
export const BRAND = {
  name: 'ALS',
  product: 'ALS High School',
  tagline: 'High School Learning Platform',
  logo: '/brand/als-logo.png',
  mascot: '/brand/als-mascot.png',
  /** The same picture with its white background removed; character pixels are untouched. */
  mascotCutout: '/brand/als-mascot-transparent.png',
};

/** Remembers a file that failed to load, so later pages skip it without a flash. */
const missing = new Set<string>();

function useAsset(src: string) {
  const [ok, setOk] = useState(!missing.has(src));
  return [ok, () => { missing.add(src); setOk(false); }] as const;
}

export function BrandLogo({ height = 52 }: { height?: number }) {
  const [ok, fail] = useAsset(BRAND.logo);
  if (!ok) return <span className="als-word">{BRAND.name}</span>;
  return <img className="brand-logo" src={BRAND.logo} style={{ '--h': `${height}px` } as CSSProperties} alt={BRAND.name} draggable={false} onError={fail} />;
}

/**
 * The ALS hedgehog on a transparent background, so it sits directly on banners and cards.
 * Height comes from --mh (stylesheets can resize it per screen size); width follows the picture,
 * so its proportions never change.
 */
export function Mascot({ height, className, fallback = null, label }: { height?: number; className?: string; fallback?: ReactNode; label?: string }) {
  const [ok, fail] = useAsset(BRAND.mascotCutout);
  if (!ok) return <>{fallback}</>;
  return (
    <img
      className={className ? `mascot ${className}` : 'mascot'} src={BRAND.mascotCutout}
      style={height ? ({ '--mh': `${height}px` } as CSSProperties) : undefined}
      alt={label ?? ''} aria-hidden={label ? undefined : true} draggable={false} decoding="async" onError={fail}
    />
  );
}

/** Short encouragement from the mascot, a different one each day. */
const CHEERS = [
  'Small steps every day add up to big results!',
  'You are doing great. Keep the streak going!',
  'One chapter at a time. You have got this!',
  'Practice today makes exams easier tomorrow.',
  'Stuck on something? Ask Lumi, your study buddy.',
  'Every question you try makes you stronger.',
  'Revise a little, rest a little, repeat!',
];
export const cheerOfTheDay = () => CHEERS[Math.floor(Date.now() / 86_400_000) % CHEERS.length];
