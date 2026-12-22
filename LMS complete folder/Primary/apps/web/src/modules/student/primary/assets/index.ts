// Optimised (WebP, kebab-case) copies of the demo's assets. Each file is emitted with a hashed name and is only
// downloaded when an <img> or CSS rule that uses it is rendered.
const urls = import.meta.glob('./**/*.{webp,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export function img(path: string): string {
  const url = urls[`./${path}`];
  if (!url && import.meta.env.DEV) console.warn(`[primary] missing asset: ${path}`);
  return url ?? '';
}
