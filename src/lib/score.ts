import { COUNTRIES, spellingSlips } from './countries'
import { monthNo, show } from './dates'
import { allBullets, cvText, type ResolvedCv } from './resolve'
import type { MasterCv, Profile } from './types'

export type Area = 'results' | 'wording' | 'complete' | 'timeline' | 'country'
export interface Fix { id: string; area: Area; level: 'must' | 'should'; text: string; hint?: string; factId?: string; replace?: [string, string]; field?: keyof Profile; entryId?: string; gap?: [string, string]; factIds?: string[]; act?: 'summary' | 'skills' | 'trim' | 'pages' | 'evidence' }
export interface AreaScore { area: Area; label: string; got: number; of: number }
export interface Quality { score: number; areas: AreaScore[]; fixes: Fix[] }

const VERBS = new Set(`accelerated achieved acted adapted administered advised aligned allocated analysed analyzed architected arranged assembled assessed assisted audited authored automated balanced boosted budgeted built calculated championed closed coached coded collaborated collected completed composed conceived conducted configured consolidated constructed consulted converted coordinated created cut debugged decreased defined delivered deployed designed developed devised diagnosed directed discovered documented doubled drafted drove earned edited educated eliminated enabled engineered enhanced ensured established evaluated examined exceeded executed expanded facilitated finalised finalized fixed forecast forecasted formulated founded gathered generated grew guided halved handled hired identified implemented improved increased influenced initiated inspected installed instituted instructed integrated interviewed introduced investigated launched led lifted lowered maintained managed mapped marketed mastered measured mentored merged migrated modelled modeled modernised modernized monitored moved negotiated onboarded operated optimised optimized orchestrated ordered organised organized oversaw owned partnered performed piloted pioneered planned prepared presented prevented prioritised prioritized processed produced profiled programmed promoted proposed provided published raised ran rebuilt recommended reconciled recovered recruited redesigned reduced refactored refined removed reorganised reorganized replaced reported researched resolved restructured retained reviewed revamped rolled saved scaled scheduled secured selected set shaped shipped simplified sold solved specified sped standardised standardized started steered streamlined strengthened structured supervised supplied supported surveyed taught tested tracked trained transformed translated treated tripled troubleshot turned unified updated upgraded validated verified won worked wrote`.split(/\s+/))
const WEAK: [RegExp, string][] = [
  [/^responsible for\b/i, 'Say what you did instead of "responsible for". Try "Managed" or "Ran".'],
  [/^(worked on|working on)\b/i, 'Name your part instead of "worked on". Try "Built", "Tested" or "Designed".'],
  [/^(helped|assisted|supported|involved in|participated in|part of)\b/i, 'Name your own contribution. What did you do that someone else didn\'t?'],
  [/^(duties included|tasked with|in charge of)\b/i, 'Start with the action itself, such as "Led" or "Prepared".'],
]
const NUM = /\d|\b(half|halved|doubled|tripled|zero|two|three|four|five|six|seven|eight|nine|ten|twelve|dozens?|hundreds?|thousands?|millions?|lakhs?|crores?)\b/i
/** Years, clock times and version numbers such as "Python 3.11" or "S3" are not results. */
export const hasResult = (t: string) => NUM.test(t
  .replace(/\b(19|20)\d{2}\b/g, '').replace(/\b\d{1,2}(:\d{2})?\s?(am|pm)\b/gi, '').replace(/\bISO[- ]?\d+/g, '')
  .replace(/\b([A-Z][A-Za-z+#]*)[- ]\d+(\.\d+)+\b/g, (m, w: string) => VERBS.has(w.toLowerCase()) ? m : '')
  .replace(/\b(?!(?:rs|inr|usd|eur|aed|aud|gbp)\d)[A-Za-z]+\d+\b/gi, ''))
const words = (t: string) => t.split(/\s+/).filter(Boolean).length
const AVOID = /\b(date of birth|d\.?o\.?b\.?|marital status|married|father'?s name|religion|gender\s*:)\b/i
const IDS = /\b(aadhaar|aadhar|passport (no|number)|pan (no|number|card)|social security|ssn|tax file number|tfn)\b/i

export const isAction = (w: string) => VERBS.has(w.toLowerCase())

export function quality(r: ResolvedCv, cv: MasterCv, profile: Profile, pages?: number, now = new Date()): Quality {
  const fixes: Fix[] = []
  const add = (area: Area, level: Fix['level'], text: string, x: Partial<Fix> = {}) => fixes.push({ id: `${area}-${fixes.length}`, area, level, text, ...x })
  const bullets = allBullets(r), jobs = r.blocks.flatMap(b => b.id === 'work' && 'entries' in b ? b.entries : [])
  const c = COUNTRIES[cv.country]

  // Results: half of the bullets under the three newest jobs should show a measurable result.
  const recent = (jobs.length ? jobs.slice(0, 3) : r.blocks.flatMap(b => 'entries' in b ? b.entries : [])).flatMap(j => j.bullets)
  const good = recent.filter(b => hasResult(b.text))
  const results = recent.length ? Math.min(1, good.length / recent.length / 0.5) : 0
  if (!recent.length) add('results', 'must', 'Add what you achieved under your most recent job.')
  else if (results < 1) for (const b of recent.filter(x => !hasResult(x.text)).slice(0, Math.ceil(recent.length / 2) - good.length))
    add('results', 'should', 'No measurable result', { factId: b.factId, hint: 'How much, how many, how often, or how much faster? An honest estimate is fine if you can explain it.' })

  // Wording: each bullet starts whole and loses marks for each problem.
  let w = 0; const first = new Map<string, number>()
  for (const b of bullets) {
    let v = 1; const t = b.text, n = words(t), f = t.toLowerCase().match(/^[a-z-]+/)?.[0] ?? ''
    first.set(f, (first.get(f) ?? 0) + 1)
    const weak = WEAK.find(([re]) => re.test(t))
    if (weak) { v -= 0.5; add('wording', 'should', 'Weak opening', { factId: b.factId, hint: weak[1] }) }
    else if (jobs.some(j => j.bullets.includes(b as never) || j.entry.id === b.entry.id) && !VERBS.has(f) && !VERBS.has(t.toLowerCase().match(/^(?:successfully|also|currently|independently|jointly)\s+([a-z]+)/)?.[1] ?? '') && !/^[a-z]+(ed|ing)$|^(lead|manage|build|design|develop|own|run|support|create|drive|deliver|maintain|teach|write|plan|work|coordinate|analy[sz]e|oversee|head)$/.test(f)) {
      v -= 0.25; add('wording', 'should', 'Doesn\'t open with an action', { factId: b.factId, hint: 'Start with what you did, such as "Built", "Cut" or "Led".' })
    }
    if (n > 35) { v -= 0.4; add('wording', 'should', `Long at ${n} words`, { factId: b.factId, hint: 'Aim for 12 to 28 words. Split it, or cut the background.' }) }
    if (n < 5) { v -= 0.4; add('wording', 'should', 'Too short to say much', { factId: b.factId, hint: 'Add what it was for, or what changed because of it.' }) }
    if (/\b(I|my|me|we|our)\b/.test(t)) { v -= 0.25; add('wording', 'should', 'Uses "I" or "we"', { factId: b.factId, hint: 'CV bullets leave the pronoun out: "Built", not "I built".' }) }
    w += Math.max(0, v)
  }
  const over = [...first].filter(([f, n]) => n >= 4 && f.length > 2 && n / bullets.length > 0.2)
  for (const [f, n] of over) add('wording', 'should', `${n} bullets start with "${f[0].toUpperCase() + f.slice(1)}"`, { hint: 'Vary the opening words.', factIds: bullets.filter(b => b.text.toLowerCase().startsWith(f)).slice(Math.max(1, Math.min(3, Math.floor(bullets.length * 0.2)))).map(b => b.factId) })
  const wording = bullets.length ? Math.max(0, w / bullets.length - over.length * 0.05) : 0

  // Completeness
  let got = 0, of = 0
  const need = (ok: boolean, weight: number, level: Fix['level'], text: string, x: Partial<Fix> = {}) => { of += weight; if (ok) got += weight; else add('complete', level, text, x) }
  need(!!profile.name, 3, 'must', 'Add your name.', { field: 'name' })
  need(!!profile.email, 3, 'must', 'Add an email address.', { field: 'email' })
  need(!!profile.phone, 2, 'must', 'Add a phone number with the country code.', { field: 'phone' })
  need(!!profile.location, 1, 'should', 'Add your city and country.', { field: 'location' })
  need(profile.links.some(l => /linkedin/i.test(l)), 1, 'should', 'Add your LinkedIn link.', { field: 'links' })
  const sw = words(cv.summary)
  need(sw >= 20 && sw <= 90, 3, sw ? 'should' : 'must', !sw ? 'Write a summary.' : sw < 20 ? 'The summary is very short.' : `The summary is ${sw} words long.`, { act: 'summary', hint: 'Two to four lines: who you are, what you\'re best at, and one result that proves it.' })
  need(cv.skills.length >= 6, 2, 'should', 'List at least six skills.', { act: 'skills' })
  need(cv.skills.length <= 35, 1, 'should', `${cv.skills.length} skills is a lot to scan.`, { act: 'trim', hint: 'Keep the ones you\'d be happy to be interviewed on.' })
  need(jobs.length > 0, 4, 'must', 'Add at least one job.', { act: 'evidence' })
  need(r.blocks.some(b => b.id === 'education'), 1, 'should', 'Add your education.', { act: 'evidence' })

  // Timeline
  let tl = 1
  for (const j of jobs) {
    const name = [j.entry.title, j.entry.org].filter(Boolean).join(', ') || 'A job'
    if (!j.entry.start || !j.entry.end) { tl -= 0.34; add('timeline', 'must', `${name} has no ${!j.entry.start ? 'start' : 'end'} date.`, { entryId: j.entry.id }) }
    else if (monthNo(j.entry.start) > monthNo(j.entry.end, true, now)) { tl -= 0.34; add('timeline', 'must', `${name} ends before it starts.`, { entryId: j.entry.id }) }
    else if (cv.country === 'de' && (!j.entry.start.includes('-') || (j.entry.end !== 'present' && !j.entry.end.includes('-')))) { tl -= 0.1; add('timeline', 'should', `Add months to the dates for ${name}.`, { entryId: j.entry.id, hint: 'German employers expect month and year.' }) }
  }
  const spans = r.blocks.flatMap(b => 'entries' in b && b.id !== 'certification' ? b.entries.map(e => e.entry) : []).filter(e => e.start && e.end)
    .map(e => ({ s: monthNo(e.start), e: monthNo(e.end, true, now), end: e.end, start: e.start })).sort((a, b) => a.s - b.s)
  let far = spans[0]
  for (const s of spans.slice(1)) {
    if (far && s.s - far.e > 7) { tl -= 0.2; add('timeline', 'should', `Gap from ${show(far.end)} to ${show(s.start)}.`, { hint: 'A short honest line is enough, such as "Career break" or "Full-time study". It goes into your evidence as an entry.', gap: [far.end, s.start] }) }
    if (!far || s.e > far.e) far = s
  }

  // Country
  let ct = 1; const text = cvText(r)
  if (pages && pages > c.pages[1]) { ct -= 0.35; add('country', 'should', `${pages} pages is long for ${c.name}.`, { hint: `Aim for ${c.pages[1]} at most. Trim the oldest jobs first.`, act: 'pages' }) }
  for (const wnt of c.wants) if (!String(profile[wnt.field] ?? '').trim()) { ct -= 0.3; add('country', 'should', `Add your ${wnt.label}.`, { hint: wnt.why, field: wnt.field as keyof Profile }) }
  if (IDS.test(text)) { ct -= 0.6; add('country', 'must', 'Remove ID numbers such as Aadhaar, PAN or passport.', { factId: bullets.find(b => IDS.test(b.text))?.factId }) }
  if (c.avoid && AVOID.test(text)) { ct -= 0.5; add('country', 'must', `Leave out personal details such as date of birth or marital status for ${c.name}.`, { factId: bullets.find(b => AVOID.test(b.text))?.factId }) }
  if (c.spelling) {
    const seen = spellingSlips(text, c.spelling)
    for (const [bad, ok] of seen.slice(0, 6)) add('country', 'should', `"${bad}" is spelt "${ok}" in ${c.name}.`, { replace: [bad, ok], factId: bullets.find(b => b.text.includes(bad))?.factId })
    ct -= Math.min(0.3, seen.length * 0.1)
  }

  const areas: AreaScore[] = ([
    ['results', 'Results you can measure', results, 30], ['wording', 'Clear wording', wording, 25], ['complete', 'Nothing missing', got / of, 20],
    ['timeline', 'Dates that add up', jobs.length ? Math.max(0, tl) : 0, 10], ['country', `Fits ${c.name}`, Math.max(0, ct), 15],
  ] as const).map(([area, label, v, max]) => ({ area, label, got: Math.round(v * max), of: max }))
  fixes.sort((a, b) => (a.level === 'must' ? 0 : 1) - (b.level === 'must' ? 0 : 1))
  return { score: areas.reduce((s, a) => s + a.got, 0), areas, fixes }
}
