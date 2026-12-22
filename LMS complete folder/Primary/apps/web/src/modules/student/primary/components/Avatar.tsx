import { img } from '../assets';

const KNOWN: Record<string, string> = {
  aarav: 'characters/aarav-avatar.webp',
  arjun: 'icons/achievements/avatar-arjun.webp',
  divya: 'icons/achievements/avatar-divya.webp',
  hasmitha: 'icons/achievements/avatar-hasmitha.webp',
  kavin: 'icons/achievements/avatar-kavin.webp',
  rohit: 'icons/achievements/avatar-rohit.webp',
};

/** Resolves an API avatar value: a URL, a built-in avatar key ("avatar:aarav"), or null. */
export function avatarSrc(avatarUrl: string | null | undefined): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('avatar:')) {
    const key = KNOWN[avatarUrl.slice(7)];
    return key ? img(key) : null;
  }
  return /^(https?:|\/)/.test(avatarUrl) ? avatarUrl : null;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

/** Picture if we have one, otherwise initials. Decorative by default (names are always shown as text nearby). */
export function Avatar({ url, name, className, alt = '' }: { url: string | null | undefined; name: string; className?: string; alt?: string }) {
  const src = avatarSrc(url);
  return src ? (
    <img src={src} alt={alt} className={className} />
  ) : (
    <span className={`als-avatar-initials ${className ?? ''}`} aria-hidden={alt ? undefined : true}>
      {initials(name)}
    </span>
  );
}
