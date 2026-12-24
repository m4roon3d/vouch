import snapshot from './demand.json'
import { cvText, type ResolvedCv } from './resolve'
import { findSkills, hasSkill } from './skills'

export type DataRole = 'Engineering' | 'Analytics' | 'Architecture' | 'Science'
export interface Demand { source: 'shoreless' | 'ads'; label: string; sample: number; asOf?: string; skills: { name: string; share: number }[] }
export interface Need { name: string; share: number; state: 'proven' | 'listed' | 'missing' }
export interface Readiness { score: number; needs: Need[]; demand: Demand }
type Snap = { updated: number; roles: Record<string, { n: number; skills: Record<string, number> }> }

export function dataRole(target: string): DataRole | null {
  const t = target.toLowerCase()
  if (!/\bdata\b|analytics|\bbi\b|business intelligence|machine learning|\bml\b|\betl\b|database/.test(t)) return null
  if (/architect/.test(t)) return 'Architecture'
  if (/scien|machine learning|\bml\b/.test(t)) return 'Science'
  if (/analy|\bbi\b|business intelligence/.test(t) && !/engineer/.test(t)) return 'Analytics'
  return /engineer|etl|database|platform|developer|lead|manager/.test(t) ? 'Engineering' : null
}
export function summarise(jobs: { role: string; stack?: string[] }[], updated: number): Snap {
  const roles: Snap['roles'] = {}
  for (const j of jobs) {
    if (!j.stack?.length) continue // no tools were named in the ad, so it says nothing about demand
    const r = (roles[j.role] ??= { n: 0, skills: {} }); r.n++
    for (const s of j.stack) r.skills[s] = (r.skills[s] ?? 0) + 1
  }
  return { updated, roles }
}
let live: Promise<Snap> | null = null
/** Reads today's shoreless.dev feed, or the copy that shipped with the app when it can't be reached. */
export function loadSnap(): Promise<Snap> {
  return live ??= fetch('https://raw.githubusercontent.com/m4roon3d/shorelessdev/main/static/jobs.json')
    .then(r => { if (!r.ok) throw 0; return r.json() }).then(d => { const s = summarise(d.jobs, d.updated); if (!Object.keys(s.roles).length) throw 0; return s })
    .catch(() => snapshot as unknown as Snap)
}
export const bundled = snapshot as unknown as Snap

export function demandFor(target: string, ads: string[], snap: Snap, own: string[] = []): Demand | null {
  const real = ads.filter(a => a.trim().length > 80)
  if (real.length) {
    const n = new Map<string, number>()
    for (const a of real) for (const s of new Set([...findSkills(a), ...own.filter(o => !findSkills(o).length && hasSkill(a, o))])) n.set(s, (n.get(s) ?? 0) + 1)
    return { source: 'ads', label: `${real.length} job ${real.length === 1 ? 'ad' : 'ads'} you pasted`, sample: real.length, skills: top(n, real.length, real.length > 2 ? 0.3 : 0) }
  }
  const role = dataRole(target), r = role && snap.roles[role]
  if (!r) return null
  return { source: 'shoreless', label: `${r.n} open data ${role!.toLowerCase()} jobs on shoreless.dev`, sample: r.n, asOf: new Date(snap.updated * 1000).toISOString(), skills: top(new Map(Object.entries(r.skills)), r.n, 0.1) }
}
const top = (m: Map<string, number>, n: number, min: number) => [...m].map(([name, c]) => ({ name, share: c / n })).filter(s => s.share >= min).sort((a, b) => b.share - a.share).slice(0, 18)

/** A skill counts in full when a bullet, title or summary shows it, and half when it only sits in the skills list. */
export function readiness(r: ResolvedCv, d: Demand): Readiness {
  const shown = cvText(r, false), all = cvText(r)
  const needs = d.skills.map(s => ({ ...s, state: hasSkill(shown, s.name) ? 'proven' : hasSkill(all, s.name) ? 'listed' : 'missing' }) as Need)
  const tot = needs.reduce((a, n) => a + n.share, 0)
  const got = needs.reduce((a, n) => a + n.share * (n.state === 'proven' ? 1 : n.state === 'listed' ? 0.5 : 0), 0)
  return { score: tot ? Math.round(100 * got / tot) : 0, needs, demand: d }
}
