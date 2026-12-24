const M = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const LONG = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const MON = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const YEAR = "(?:(?:19|20)\\d{2}|['’]\\d{2})"
const POINT = `(?:${MON}\\.?,?\\s*${YEAR}|(?:0?[1-9]|1[0-2])\\s*[/.]\\s*(?:19|20)\\d{2}|(?:19|20)\\d{2}-(?:0[1-9]|1[0-2])|(?:19|20)\\d{2})`
const NOW = '(?:present|current(?:ly)?|now|till date|to date|ongoing|today)'
export const RANGE = new RegExp(`\\(?\\b(${POINT})\\s*(?:-|–|—|to|until)\\s*(${POINT}|${NOW})\\b\\)?`, 'i')
export const SINGLE = new RegExp(`\\(?\\b(${POINT})\\)?\\s*$`, 'i')

export function toMonth(s: string): string {
  const t = s.trim().toLowerCase()
  if (new RegExp(`^${NOW}$`).test(t)) return 'present'
  let m = t.match(/^(\d{4})-(\d{2})$/); if (m) return t
  m = t.match(/^(\d{1,2})\s*[/.]\s*(\d{4})$/); if (m) return `${m[2]}-${m[1].padStart(2, '0')}`
  const i = M.findIndex(x => t.startsWith(x))
  const y = t.match(/(\d{4})/)?.[1] ?? (t.match(/['’](\d{2})/) ? ((n: number) => String(n > 50 ? 1900 + n : 2000 + n))(+t.match(/['’](\d{2})/)![1]) : '')
  if (!y) return ''
  return i >= 0 ? `${y}-${String(i + 1).padStart(2, '0')}` : y
}
export function show(s: string): string {
  if (!s) return ''
  if (s === 'present') return 'Present'
  const [y, m] = s.split('-'); return m ? `${LONG[+m - 1]} ${y}` : y
}
export const showRange = (a: string, b: string) => [show(a), show(b)].filter(Boolean).join(' – ')
/** Months since year 0. A bare year counts from January at the start and December at the end. */
export function monthNo(s: string, end = false, now = new Date()): number {
  if (s === 'present') return now.getFullYear() * 12 + now.getMonth()
  const [y, m] = s.split('-').map(Number); return y * 12 + (m ? m - 1 : end ? 11 : 0)
}
