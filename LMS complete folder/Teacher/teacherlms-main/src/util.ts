/** Small helpers shared by the pure (React-free) modules. */
export const uid = () => Math.random().toString(36).slice(2, 9)

/** Stable 0..1 number from a string, so derived demo figures don't change between renders. */
export function hash01(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return ((h >>> 0) % 10007) / 10007
}

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Moves item i one step up (-1) or down (+1). Returns the same array when the move is out of range. */
export function move<T>(list: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir
  if (i < 0 || j < 0 || j >= list.length) return list
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]]
  return out
}
