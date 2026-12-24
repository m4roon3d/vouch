import type { Suggestion } from './ai'
import { uid, type Ask, type Entry, type Job, type MasterCv, type Workspace } from './types'
import { isAction, type Quality } from './score'
import { findSkills, hasAny } from './skills'
import { newestFirst, resolve, allBullets } from './resolve'
import { question } from './edit'
import { monthNo, show } from './dates'

const cap = (s: string) => s && s[0].toUpperCase() + s.slice(1)
const ODD: Record<string, string> = { building: 'built', running: 'ran', leading: 'led', writing: 'wrote', teaching: 'taught', driving: 'drove', making: 'made', overseeing: 'oversaw', selling: 'sold', growing: 'grew', setting: 'set', cutting: 'cut', giving: 'gave', keeping: 'kept', doing: 'did', holding: 'held', buying: 'bought', sending: 'sent', winning: 'won', speeding: 'sped' }
/** "managing" to "managed", but only for verbs vouch knows, so it can't mangle a word. */
export function past(ing: string): string {
  const w = ing.toLowerCase(); if (ODD[w]) return ODD[w]
  const stem = w.replace(/ing$/, ''); if (stem === w) return ''
  return [stem + 'ed', stem + 'd', stem.replace(/y$/, 'i') + 'ed'].find(isAction) ?? ''
}
/** Openers that can be swapped without changing what the line claims. */
const SWAP: Record<string, string[]> = { built: ['created', 'developed'], developed: ['built', 'created'], created: ['built', 'prepared'], designed: ['devised', 'planned'], managed: ['ran', 'coordinated'], improved: ['strengthened', 'enhanced'], reduced: ['cut', 'lowered'], automated: ['scripted'], implemented: ['introduced', 'installed'], worked: [], wrote: ['drafted', 'authored'], analysed: ['examined', 'studied'], analyzed: ['examined'], tested: ['checked', 'verified'], prepared: ['produced', 'compiled'] }

/** What can be fixed by rule alone: no key, no connection, nothing added. Returns '' when a person or Gemini has to write it. */
export function quickLine(text: string, avoid: string[] = []): string {
  let t = text.trim().replace(/^(I|we)\s+(?:have\s+|also\s+)?(?=[a-z])/i, '').replace(/^(?:was|were|am|is)\s+(?=responsible|tasked|in charge|involved)/i, '')
  const m = t.match(/^(?:responsible for|duties included|tasked with|in charge of|(?:worked|working) on|involved in|(?:helped|assisted|supported)(?: with| in)?)\s+([a-z]+ing)\b(.*)$/i)
  // "Helped" and "involved in" were a share of the work, so they can't become "Built" without the person saying so.
  if (m && !/^(helped|assisted|supported|involved|worked|working)/i.test(t)) { const p = past(m[1]); if (p) t = p + m[2].replace(/\band ([a-z]+ing)\b/gi, (x, g: string) => past(g) ? `and ${past(g)}` : x) }
  t = cap(t.replace(/\s+/g, ' ').trim())
  const w = t.split(' ')[0].toLowerCase()
  if (avoid.includes(w)) { const s = (SWAP[w] ?? []).find(x => !avoid.includes(x)); if (s) t = cap(s) + t.slice(w.length) }
  return t === text.trim() ? '' : t
}

export interface LineWork { factId: string; problems: string[]; hints: string[]; replace: [string, string][]; vary: boolean; level: 'must' | 'should' }
/** One item per line, however many problems it has, so one press can clear all of them. */
export function lineWork(q: Quality): LineWork[] {
  const by = new Map<string, LineWork>()
  const at = (id: string) => by.get(id) ?? by.set(id, { factId: id, problems: [], hints: [], replace: [], vary: false, level: 'should' }).get(id)!
  for (const f of q.fixes) {
    if (f.factId) { const w = at(f.factId); w.problems.push(f.text); if (f.hint) w.hints.push(f.hint); if (f.replace) w.replace.push(f.replace); if (f.level === 'must') w.level = 'must' }
    for (const id of f.factIds ?? []) { const w = at(id); w.problems.push(f.text); w.vary = true }
  }
  return [...by.values()].sort((a, b) => +(b.level === 'must') - +(a.level === 'must'))
}
export function quickFixes(ws: Workspace, cv: MasterCv, work: LineWork[]): Record<string, Suggestion> {
  const out: Record<string, Suggestion> = {}, lines = allBullets(resolve(ws, cv)), used = new Map<string, number>()
  for (const l of lines) { const w = l.text.split(' ')[0].toLowerCase(); used.set(w, (used.get(w) ?? 0) + 1) }
  for (const w of work) {
    const now = lines.find(l => l.factId === w.factId)?.text; if (!now) continue
    let t = now; for (const [a, b] of w.replace) t = t.replaceAll(a, b)
    t = quickLine(t, w.vary ? [...used].filter(([, n]) => n >= 3).map(([k]) => k) : []) || t
    if (t === now) continue
    const o = t.split(' ')[0].toLowerCase(); used.set(o, (used.get(o) ?? 0) + 1)
    out[w.factId] = { text: t, why: w.replace.length && t.split(' ')[0] === now.split(' ')[0] ? 'Fixes the spelling.' : 'Fixes the opening. Nothing else changes.', ai: false }
  }
  return out
}
/** Skills the person's own lines already show but the list leaves out. */
export const unlisted = (ws: Workspace, cv: MasterCv) => { const t = ws.entries.flatMap(e => [e.title, ...e.facts.map(f => f.text)]).join('\n'); return [...new Set([...ws.skills, ...findSkills(t)])].filter(s => !cv.skills.some(x => x.toLowerCase() === s.toLowerCase())) }
export const unshown = (ws: Workspace, cv: MasterCv) => { const t = allBullets(resolve(ws, cv)).map(b => b.text).join('\n'); return cv.skills.filter(s => !hasAny(t, [s])).slice(-(cv.skills.length - 35 > 0 ? cv.skills.length - 30 : 0)) }
/** Keeps two lines for every job after the third newest. Nothing leaves the evidence. */
export function shorter(ws: Workspace, cv: MasterCv): { entries: MasterCv['entries']; gone: number } {
  const old = new Set(ws.entries.filter(e => e.kind === 'work' && cv.entries.some(x => x.entryId === e.id)).sort(newestFirst).slice(3).map(e => e.id)); let gone = 0
  return { entries: cv.entries.map(e => { if (!old.has(e.entryId) || e.bullets.length <= 2) return e; gone += e.bullets.length - 2; return { ...e, bullets: e.bullets.slice(0, 2) } }), gone }
}
export const gapEntry = (title: string, gap: [string, string]): Entry => ({ id: uid(), kind: title.includes('study') ? 'education' : 'work', title, org: '', location: '', start: gap[0], end: gap[1], facts: [] })

// ---- interview prep without AI
/** Questions any interviewer could build from this CV and this ad. Answers start from the person's own evidence. */
export function plainPrep(ws: Workspace, job: Job, now = new Date()): Ask[] {
  const r = resolve(ws, job.cv), lines = allBullets(r), out: Ask[] = [], src = lines.map(l => `${l.text} ${l.proof}`).join('\n')
  const ask = (kind: Ask['kind'], q: string, why: string, x: Partial<Ask> = {}) => out.push({ id: uid(), kind, q, why, answer: '', ...x })
  const jobs = r.blocks.flatMap(b => b.id === 'work' && 'entries' in b ? b.entries : [])
  const real = jobs.filter(e => e.entry.org), dot = (t: string) => /[.!?]$/.test(t) ? t : t + '.', best = lines.find(l => /\d/.test(l.text) && l.text.split(' ').length > 6) ?? lines[0]
  ask('you', 'Tell me about yourself.', 'They want a two-minute path from where you started to why you\'re here.', real.length ? { draft: [`I'm ${/^[aeiou]/i.test(real[0].entry.title) ? 'an' : 'a'} ${real[0].entry.title}${real[0].entry.org ? ` at ${real[0].entry.org}` : ''}.`.replace(/^I'm/, real[0].entry.end === 'present' ? 'I\'m' : 'Most recently I was'), real[1] ? `Before that I was ${real[1].entry.title}${real[1].entry.org ? ` at ${real[1].entry.org}` : ''}.` : '', best ? `The work I'd point to first: ${dot(best.text)}` : '', 'I\'m interested in this role because [your real reason].'].filter(Boolean).join(' ') } : {})
  const wanted = (t: string) => job.needs.filter(n => hasAny(t, [n.name, ...n.terms])).length
  const pick = [...lines].map((l, i) => ({ l, n: wanted(l.text) * 2 + (/\d/.test(l.text) ? 1 : 0) - i * 0.05 })).sort((a, b) => b.n - a.n).slice(0, 6)
  for (const { l } of pick) {
    const t = l.text, said = /[.!?]$/.test(t) ? t : t + '.', num = t.match(/\d[\d,.]*\s?(?:%|percent|hours?|minutes?|days?|x\b|k\b|lakhs?|crores?)?/i)?.[0].trim()
    const q = num && /reduc|cut|sav|improv|increas|grew|boost|faster|from .* to/i.test(t) ? `Your CV says "${said}" How did you get there, and how was it measured?` : /^(led|lead|mentor|coach|supervis|managed (a|the|our)?\s?(\d+ (people|staff|engineers|analysts)|team|people|staff|engineers|analysts))/i.test(t) ? `Your CV says "${said}" What was hard about leading that, and what would you do differently?` : `Walk me through this: "${said}" What was your part, and which decisions were yours?`
    ask('line', q, l.proof ? 'They\'re checking that you did it yourself.' : question(t), { factId: l.factId, draft: `The situation was [what was going on]. ${said} ${l.proof ? `I can show it by: ${l.proof}${/[.!?]$/.test(l.proof) ? '' : '.'}` : 'We knew it had worked because [how you could tell].'}` })
  }
  for (const n of job.needs.filter(n => !hasAny(src, [n.name, ...n.terms])).slice(0, 4)) {
    const listed = hasAny(job.cv.skills.join(', '), [n.name, ...n.terms])
    ask('gap', `What's your experience with ${n.name}?`, listed ? 'It\'s in your skills list, but no line on your CV shows it.' : `The ad ${n.must ? 'asks for it' : 'mentions it'} and your CV doesn't show it. A plain answer beats a stretched one.`, { draft: listed ? `I've used ${n.name} for [where and what for]. ` : `I haven't used ${n.name} in a job. The closest I've done is [your nearest real experience], and I'd get up to speed by [how].` })
  }
  const spans = ws.entries.filter(e => e.start && e.end && e.kind !== 'certification').map(e => ({ s: monthNo(e.start), e: monthNo(e.end, true, now), a: e.start, b: e.end })).sort((a, b) => a.s - b.s)
  let far = spans[0]; for (const s of spans.slice(1)) { if (s.s - far.e > 7) ask('you', `What were you doing between ${show(far.b)} and ${show(s.a)}?`, 'One calm sentence is enough, then move on to what came next.'); if (s.e > far.e) far = s }
  if (jobs[0]?.entry.end === 'present') ask('you', `Why do you want to leave ${jobs[0].entry.org || 'what you do now'}?`, 'They\'re listening for what you\'re moving towards, not complaints.')
  ask('job', `Why ${job.company || 'this company'}, and why this role?`, 'Name one thing about them you couldn\'t say about any other employer.')
  ask('job', 'What questions do you have for us?', 'Having none reads as not being interested.', { draft: 'What would a good first six months look like in this role? What is the team finding hardest right now? How will you decide who to hire, and by when?' })
  return out
}
/** Adds new questions without touching any the person has worked on. */
export const mergePrep = (old: Ask[], add: Ask[]): Ask[] => { const k = (s: string) => s.toLowerCase().replace(/\W+/g, ' ').trim(); return [...old, ...add.filter(a => !old.some(o => k(o.q) === k(a.q)))] }
