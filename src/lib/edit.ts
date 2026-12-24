import type { Parsed } from './parse'
import { uid, type Bullet, type Entry, type Fact, type MasterCv, type Workspace } from './types'
import { findSkills } from './skills'
import { hasResult } from './score'

const same = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, ' ') === b.trim().toLowerCase().replace(/\s+/g, ' ')
/** Adds imported evidence without duplicating what's already there. */
export function merge(ws: Workspace, p: Pick<Parsed, 'profile' | 'entries' | 'skills'>): Workspace {
  const entries = ws.entries.map(e => ({ ...e, facts: [...e.facts] }))
  for (const n of p.entries) {
    const old = entries.find(e => e.kind === n.kind && same(e.title, n.title) && same(e.org, n.org) && e.start === n.start)
    if (old) old.facts.push(...n.facts.filter(f => !old.facts.some(x => same(x.text, f.text)))); else entries.push(n)
  }
  const o = ws.profile, n = p.profile
  const profile = { name: o.name || n.name, email: o.email || n.email, phone: o.phone || n.phone, location: o.location || n.location, links: [...new Set([...o.links, ...n.links])], languages: o.languages || n.languages, notice: o.notice || n.notice, workRights: o.workRights || n.workRights, nationality: o.nationality || n.nationality }
  return { ...ws, profile, entries, skills: [...ws.skills, ...p.skills.filter(s => !ws.skills.some(x => same(x, s)))] }
}
export const patchEntry = (ws: Workspace, id: string, p: Partial<Entry>): Workspace => ({ ...ws, entries: ws.entries.map(e => e.id === id ? { ...e, ...p } : e) })
export const patchFact = (ws: Workspace, id: string, p: Partial<Fact>): Workspace => ({ ...ws, entries: ws.entries.map(e => e.facts.some(f => f.id === id) ? { ...e, facts: e.facts.map(f => f.id === id ? { ...f, ...p } : f) } : e) })
export const patchCv = (ws: Workspace, id: string, p: Partial<MasterCv>): Workspace => ({ ...ws, masters: ws.masters.map(m => m.id === id ? { ...m, ...p, updatedAt: new Date().toISOString() } : m) })
export const bullets = (cv: MasterCv, entryId: string, fn: (b: Bullet[]) => Bullet[]): Pick<MasterCv, 'entries'> => ({
  entries: cv.entries.some(e => e.entryId === entryId) ? cv.entries.map(e => e.entryId === entryId ? { ...e, bullets: fn(e.bullets) } : e) : [...cv.entries, { entryId, bullets: fn([]) }],
})
export const newEntry = (kind: Entry['kind']): Entry => ({ id: uid(), kind, title: '', org: '', location: '', start: '', end: '', facts: [] })

const nums = (t: string) => t.match(/\d[\d,.]*\d|\d/g)?.map(n => n.replace(/,/g, '')) ?? []
const SIZE = /\b(half|halved|halving|doubled|doubling|tripled|tripling|dozens?|hundreds?|thousands?|millions?|billions?|lakhs?|crores?)\b/gi
const CLAIM = /\b(led|leading|leads?|headed|managed|managing|directed|spearheaded|owned|founded|oversaw|overseeing|supervised|mentored|award(?:-winning|ed)?|expert|certified|global|first-ever|sole(?:ly)?|single-handedly)\b/gi
const uniq = (a: string[]) => [...new Set(a.map(x => x.toLowerCase()))]
/** Numbers and skills in a text that its sources don't mention. With `claims`, words that raise your role count too. */
export function notIn(text: string, src: string, claims = false): string[] {
  const have = new Set(nums(src)), low = src.toLowerCase(), known = findSkills(src)
  const word = (re: RegExp) => uniq(text.match(re) ?? []).filter(w => /^lea?d/.test(w) ? !/\b(led|lead|leads|leading)\b/.test(low) : !new RegExp('\\b' + (w.length > 5 ? w.replace(/(ing|ed|s)$/, '') : w + '\\b')).test(low))
  return [...new Set([...nums(text).filter(n => !have.has(n)), ...findSkills(text).filter(s => !known.includes(s)), ...word(SIZE), ...(claims ? word(CLAIM) : [])])]
}
export const unbacked = (text: string, fact: Fact, entry: Entry, claims = false): string[] => notIn(text, [fact.text, fact.proof, ...(fact.also ?? []), entry.title, entry.org].join(' '), claims)
/** A question that helps turn a duty into a result. */
export function question(t: string): string {
  if (hasResult(t)) return 'How would you back this up if an interviewer asked?'
  const q: [RegExp, string][] = [
    [/\b(team|mentor|train|coach|hire|led|lead|manag|supervis)/i, 'How many people, and what were they able to do afterwards?'],
    [/\b(dashboard|report|analy)/i, 'Who used it, how often, and what did it help them decide?'],
    [/\b(pipeline|etl|data|schedul|migrat|process|load|integrat)/i, 'How much data or how many jobs, and how much faster or more reliable did it get?'],
    [/\b(test|quality|bug|defect|audit|review|complian)/i, 'How many problems did it catch or prevent?'],
    [/\b(customer|client|sales|support|account|revenue|market)/i, 'How many customers, or how much money, did it affect?'],
    [/\b(teach|student|class|lesson|patient)/i, 'How many people did you help, and how did they do?'],
    [/\b(automat|improv|reduc|optimi|streamlin|speed)/i, 'What was it before, and what was it after?'],
  ]
  return q.find(([re]) => re.test(t))?.[1] ?? 'What changed because you did this? Think of time, money, volume or quality.'
}
