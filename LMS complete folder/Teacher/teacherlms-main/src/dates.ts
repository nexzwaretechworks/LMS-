/** The sample data is built around one school morning, so the app's clock is pinned here.
 *  When a real backend is connected, return `new Date()` instead. */
export const now = () => new Date(2026, 10, 26, 10, 40)

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => iso(now())
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const fmt = (s: string) => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtLong = (s: string) => parse(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
export const isWeekend = (s: string) => [0, 6].includes(parse(s).getDay())
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d) }
export const stepSchoolDay = (s: string, dir: 1 | -1) => {
  let d = addDays(s, dir)
  while (isWeekend(d)) d = addDays(d, dir)
  return d
}
export const lastSchoolDays = (n: number, end = today()) => {
  const out: string[] = []
  let d = isWeekend(end) ? stepSchoolDay(end, -1) : end
  while (out.length < n) { out.unshift(d); d = stepSchoolDay(d, -1) }
  return out
}
export const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }
export const nowStamp = () => { const d = now(); return `Today, ${clock(`${d.getHours()}:${d.getMinutes()}`)}` }
/** Timestamps for Phase 1 records: `yyyy-mm-ddThh:mm`, sortable as text. */
const two = (n: number) => String(n).padStart(2, '0')
export const stamp = (d = now()) => `${iso(d)}T${two(d.getHours())}:${two(d.getMinutes())}`
export const at = (day: string, time: string) => `${day}T${time}`
export const stampDate = (s: string) => s.slice(0, 10)
export const stampTime = (s: string) => s.slice(11, 16)
export const toDate = (s: string) => { const d = parse(stampDate(s)); const [h, m] = (stampTime(s) || '00:00').split(':').map(Number); d.setHours(h, m); return d }
/** "Today, 10:40 AM", "Yesterday, 4:00 PM", "Mon 23 Nov, 9:15 AM" */
export function fmtStamp(s: string) {
  const day = stampDate(s), t = stampTime(s) ? clock(stampTime(s)) : ''
  const diff = Math.round((parse(day).getTime() - parse(today()).getTime()) / 864e5)
  const d = diff === 0 ? 'Today' : diff === -1 ? 'Yesterday' : diff === 1 ? 'Tomorrow' : parse(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  return t ? `${d}, ${t}` : d
}
export const daysFrom = (s: string) => Math.round((parse(stampDate(s)).getTime() - parse(today()).getTime()) / 864e5)
export const dueLabel = (s: string) => {
  const days = Math.round((parse(s).getTime() - parse(today()).getTime()) / 864e5)
  return days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : days > 0 ? `Due ${fmt(s)}` : `Closed ${fmt(s)}`
}
