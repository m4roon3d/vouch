import { monthNo } from './dates'
import { cvText, resolve, TITLES, type ResolvedCv } from './resolve'
import { findSkills, hasAny } from './skills'
import { uid, type Change, type Job, type JobNeed, type MasterCv, type Workspace } from './types'

const NICE = /\b(nice[- ]to[- ]have|good to have|preferred|preferably|bonus|desirable|desired|a plus|advantage(ous)?|ideally|optional)\b/i
const HEAD = /\b(requirements?|required|must[- ]haves?|responsibilit|what you|who you|qualifications?|skills?|about|experience|benefits|you will|role|we offer)\b/i
const FILL = new Set('and or of the a an for in at to with senior sr junior jr lead principal staff head i ii iii remote hybrid onsite full part time contract permanent'.split(' '))
const RANK = /\b(lead|principal|staff|head|director|chief|manager|architect|vp)\b/gi
const words = (t: string) => t.toLowerCase().split(/[^a-z0-9+#]+/).filter(w => w && !FILL.has(w))

/** Reads an ad with plain rules: known skills, whether each is a must or a nice-to-have, and years asked for. */
export function readAd(ad: string): { needs: JobNeed[]; years: number | null; title: string } {
  const lines = ad.split(/\n+/).map(l => l.trim()).filter(Boolean)
  const seen = new Map<string, boolean>(); let nice = false
  for (const l of lines) {
    const heading = l.length < 60 && !/[.;]$/.test(l) && (NICE.test(l) || HEAD.test(l)) && !/^[•\-*·]/.test(l)
    if (heading) nice = NICE.test(l)
    for (const s of l.split(/(?<=[.;])\s+/)) for (const k of findSkills(s)) seen.set(k, !!seen.get(k) || !(nice || NICE.test(s)))
  }
  let years: number | null = null
  for (const m of ad.matchAll(/(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)\b([^.\n]{0,60})/gi)) {
    const n = +m[1], near = ad.slice(Math.max(0, m.index! - 40), m.index!) + m[2]
    if (n > 0 && n <= 25 && /experience|exp\b|minimum|at least|working|hands-on/i.test(near) && !/\b(company|founded|history|we have|our)\b/i.test(near)) { years = n; break }
  }
  const title = lines.slice(0, 4).find(l => l.length < 80 && !/[.!?:]$/.test(l) && /\b(engineer|developer|architect|analyst|manager|lead|head|director|consultant|scientist|specialist|officer|executive|administrator|coordinator|assistant|associate|designer|teacher|accountant|auditor|nurse|supervisor|partner|writer|editor|recruiter)\b/i.test(l)) ?? ''
  return { needs: [...seen].map(([name, must]) => ({ name, must, terms: [] })).sort((a, b) => +b.must - +a.must), years, title: title.replace(/^(job title|title|position|role)\s*:\s*/i, '') }
}

export type NeedState = 'proven' | 'listed' | 'evidence' | 'missing'
export interface Match { score: number; parts: { label: string; got: number; of: number; note: string }[]; needs: (JobNeed & { state: NeedState })[] }
export const terms = (n: JobNeed) => [n.name, ...n.terms]

/** Years covered by jobs, counting overlaps once. */
export function workYears(r: ResolvedCv, now = new Date()): number {
  const s = r.blocks.flatMap(b => b.id === 'work' && 'entries' in b ? b.entries.map(e => e.entry) : []).filter(e => e.start && e.end).map(e => [monthNo(e.start), monthNo(e.end, true, now) + 1]).sort((a, b) => a[0] - b[0])
  let tot = 0, to = -1
  for (const [a, b] of s) { if (b > to) { tot += b - Math.max(a, to); to = b } }
  return tot / 12
}
export function match(ws: Workspace, r: ResolvedCv, job: Pick<Job, 'needs' | 'years' | 'title'>, now = new Date()): Match {
  const shown = cvText(r, false), all = cvText(r), ev = ws.entries.flatMap(e => [e.title, ...e.facts.flatMap(f => [f.text, ...(f.also ?? [])])]).join('\n')
  const needs = job.needs.map(n => ({ ...n, state: (hasAny(shown, terms(n)) ? 'proven' : hasAny(all, terms(n)) ? 'listed' : hasAny(ev, terms(n)) ? 'evidence' : 'missing') as NeedState }))
  const weight = (n: JobNeed) => n.must ? 2 : 1
  const tot = needs.reduce((a, n) => a + weight(n), 0), hit = needs.reduce((a, n) => a + weight(n) * (n.state === 'proven' ? 1 : n.state === 'listed' ? 0.5 : 0), 0)
  const tw = [...new Set(words(job.title))], mine = new Set(words([r.headline, ...r.blocks.flatMap(b => b.id === 'work' && 'entries' in b ? b.entries.map(e => e.entry.title) : [])].join(' ')))
  const have = workYears(r, now), on = { t: tw.length > 0, y: !!job.years }
  const of = { y: on.y ? 15 : 0, t: on.t ? 15 : 0 }, skills = 100 - of.y - of.t
  const parts = [{ label: 'Skills they ask for', got: tot ? Math.round(skills * hit / tot) : 0, of: skills, note: tot ? `${needs.filter(n => n.state === 'proven').length} of ${needs.length} shown in your lines. Must-haves count double.` : 'No skills were found in the ad. Add them below.' }]
  if (on.t) { const k = tw.filter(w => mine.has(w)).length; parts.push({ label: 'Job title', got: Math.round(15 * k / tw.length), of: 15, note: k === tw.length ? 'Your headline and titles cover it.' : `Not in your headline or titles: ${tw.filter(w => !mine.has(w)).join(', ')}.` }) }
  if (on.y) parts.push({ label: 'Years of experience', got: Math.round(15 * Math.min(1, have / job.years!)), of: 15, note: `They ask for ${job.years}. Your dates add up to ${Math.floor(have)}.` })
  return { score: parts.reduce((a, p) => a + p.got, 0), parts, needs }
}

const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) }
/** A short fingerprint of what a master prints, to notice later that it has changed. New evidence that isn't on the master doesn't count. */
export const stamp = (ws: Workspace, cv: MasterCv): string => '2-' + hash(JSON.stringify([resolve(ws, cv).blocks.map(b => 'entries' in b ? b.entries.map(e => [e.entry.title, e.entry.org, e.entry.location, e.entry.start, e.entry.end, e.bullets.map(x => x.text)]) : { ...b, title: TITLES[b.id] }), cv.headline]))
/** Fingerprints from before "2-" covered unprinted evidence too. Ones that still match are brought up to date when a profile loads. */
export const restamp = (ws: Workspace): Workspace => ws.jobs.some(j => j.masterStamp && !j.masterStamp.startsWith('2-')) ? { ...ws, jobs: ws.jobs.map(j => { const m = ws.masters.find(x => x.id === j.masterId); return m && !j.masterStamp.startsWith('2-') && hash(JSON.stringify([resolve(ws, m).blocks, m.headline])) === j.masterStamp ? { ...j, masterStamp: stamp(ws, m) } : j }) } : ws

/** Edits that only choose, order and surface evidence. None of them write new claims. */
export function suggest(ws: Workspace, job: Pick<Job, 'needs' | 'title'>, cv: MasterCv): Change[] {
  const out: Change[] = [], r = resolve(ws, cv), hits = (t: string) => job.needs.filter(n => hasAny(t, terms(n)))
  const base = { state: 'open' as const }
  const tw = words(job.title), mine = new Set(words([cv.headline, ...ws.entries.filter(e => e.kind === 'work').map(e => e.title)].join(' ')))
  if (job.title && job.title.trim().toLowerCase() !== cv.headline.trim().toLowerCase() && tw.length) {
    // A title that's a stretch, or a rank above any they've held, is put to them as a question.
    const held = [cv.headline, ...ws.entries.map(e => e.title)].join(' ').toLowerCase(), up = (job.title.match(RANK) ?? []).filter(w => !held.includes(w.toLowerCase())), far = tw.filter(w => mine.has(w)).length / tw.length < 0.5
    out.push({ ...base, id: uid(), kind: 'headline', before: cv.headline, after: job.title.trim(), why: up.length || far ? 'Say yes only if it describes you fairly. It\'s the first thing they read.' : 'Uses the title from the ad.', ...(up.length || far ? { ask: true } : {}) })
  }
  const ev = ws.entries.flatMap(e => [e.title, ...e.facts.flatMap(f => [f.text, ...(f.also ?? [])])]).join('\n')
  const add = job.needs.filter(n => hasAny(ev, terms(n)) && !cv.skills.some(s => hasAny(s, terms(n)))).map(n => n.name)
  const hot = cv.skills.filter(s => hits(s).length), skills = [...hot, ...add, ...cv.skills.filter(s => !hot.includes(s))]
  if (skills.join() !== cv.skills.join()) out.push({ ...base, id: uid(), kind: 'skills', before: cv.skills, after: skills, why: [hot.length ? 'Puts the skills they ask for first.' : '', add.length ? `Adds ${add.join(', ')}, which your evidence already shows.` : ''].filter(Boolean).join(' ') })
  const shown = cvText(r, false)
  const spare = cv.entries.flatMap(ce => {
    const e = ws.entries.find(x => x.id === ce.entryId); if (!e) return []
    return e.facts.filter(f => f.text && !ce.bullets.some(b => b.factId === f.id)).map(f => ({ e, f, h: hits(f.text).filter(n => !hasAny(shown, terms(n))) })).filter(x => x.h.length)
  }).sort((a, b) => b.h.length - a.h.length).slice(0, 4)
  for (const x of spare) out.push({ ...base, id: uid(), kind: 'add', entryId: x.e.id, factId: x.f.id, why: `Shows ${x.h.map(n => n.name).join(', ')}, which this CV doesn't yet.` })
  for (const ce of cv.entries) {
    const e = ws.entries.find(x => x.id === ce.entryId); if (!e || ce.bullets.length < 2) continue
    const s = ce.bullets.map((b, i) => ({ id: b.factId, i, n: hits(b.text ?? e.facts.find(f => f.id === b.factId)?.text ?? '').reduce((a, n) => a + (n.must ? 2 : 1), 0) }))
    const after = [...s].sort((a, b) => b.n - a.n || a.i - b.i)
    if (after[0].i !== 0) out.push({ ...base, id: uid(), kind: 'order', entryId: e.id, before: s.map(x => x.id), after: after.map(x => x.id), why: 'Puts the most relevant lines first, where they get read.' })
  }
  return out
}
const onEntry = (cv: MasterCv, id: string, fn: (b: MasterCv['entries'][0]['bullets']) => MasterCv['entries'][0]['bullets']): MasterCv => ({ ...cv, entries: cv.entries.map(e => e.entryId === id ? { ...e, bullets: fn(e.bullets) } : e) })
const sorted = (ids: string[]) => (b: MasterCv['entries'][0]['bullets']) => { const at = (x: string) => { const i = ids.indexOf(x); return i < 0 ? 999 : i }; return [...b].sort((x, y) => at(x.factId) - at(y.factId)) }
/** Accepts a change, or takes it back with `undo`. */
export function apply(cv: MasterCv, c: Change, undo = false): MasterCv {
  switch (c.kind) {
    case 'headline': return { ...cv, headline: undo ? c.before : c.after }
    case 'summary': return { ...cv, summary: undo ? c.before : c.after }
    case 'skills': { // Skills added or removed by hand since this was suggested stay that way.
      const now = cv.skills, [from, to] = undo ? [c.after, c.before] : [c.before, c.after]
      return { ...cv, skills: [...to.filter(s => now.includes(s) || !from.includes(s)), ...now.filter(s => !to.includes(s) && !from.includes(s))] }
    }
    case 'order': return onEntry(cv, c.entryId, sorted(undo ? c.before : c.after))
    case 'add': return onEntry(cv, c.entryId, b => undo ? b.filter(x => x.factId !== c.factId) : b.some(x => x.factId === c.factId) ? b : [...b, { factId: c.factId }])
    case 'bullet': return onEntry(cv, c.entryId, b => b.map(x => x.factId === c.factId ? { factId: c.factId, text: undo ? c.before : c.after } : x))
  }
}
export function newJob(ws: Workspace, master: MasterCv, j: Pick<Job, 'title' | 'company' | 'url' | 'ad' | 'needs' | 'years' | 'readBy'> & { place?: string }): Job {
  const cv: MasterCv = { ...structuredClone(master), id: uid(), name: j.title || 'Job', ads: [] }
  const at = new Date().toISOString()
  return { ...j, place: j.place ?? '', stage: 'saved', log: [{ stage: 'saved', at }], followUp: '', notes: '', contact: { name: '', role: '', email: '' }, id: uid(), cv, masterId: master.id, masterStamp: stamp(ws, master), before: match(ws, resolve(ws, master), j).score, changes: suggest(ws, j, cv), letter: '', createdAt: at }
}
