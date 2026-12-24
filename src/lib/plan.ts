import { apply, match, terms, type Match, type NeedState } from './match'
import { bullets } from './edit'
import { allBullets, newestFirst, resolve } from './resolve'
import { hasAny } from './skills'
import { uid, type Change, type Entry, type Fact, type Job, type JobNeed, type MasterCv, type Workspace } from './types'

const low = (s: string) => s.trim().toLowerCase()
export const lacks = (ws: Workspace, name: string) => ws.lacks.some(x => low(x) === low(name))
const scoreWith = (ws: Workspace, j: Job, cv: MasterCv) => match(ws, resolve(ws, cv), j).score
/** Points a change is worth right now. */
export const gain = (ws: Workspace, j: Job, cs: Change[]) => scoreWith(ws, j, cs.reduce((cv, c) => apply(cv, c), j.cv)) - scoreWith(ws, j, j.cv)
/** Points a skill would add if a line showed it. */
export function worth(j: Job, m: Match, names: string[]): number {
  const w = (n: JobNeed) => n.must ? 2 : 1, tot = j.needs.reduce((a, n) => a + w(n), 0), of = m.parts[0].of
  return tot ? Math.round(of * m.needs.filter(n => names.includes(n.name)).reduce((a, n) => a + w(n) * (n.state === 'proven' ? 0 : n.state === 'listed' ? 0.5 : 1), 0) / tot) : 0
}

/** Work that is, by its nature, an example of something broader. Always asked, never assumed. */
const IS_A: [string, string[]][] = [
  ['ETL', ['Informatica', 'Airflow', 'dbt', 'Talend/SSIS', 'AWS Glue', 'Azure Data', 'Fivetran']], ['Data warehousing', ['Snowflake', 'BigQuery', 'Redshift']], ['SQL', ['dbt', 'Snowflake', 'BigQuery', 'Redshift', 'PostgreSQL', 'MySQL', 'SQL Server', 'Oracle']],
  ['Data modelling', ['dbt']], ['Spark', ['Databricks']], ['Python', ['Airflow']], ['Azure', ['Azure Data']], ['AWS', ['Redshift', 'AWS Glue']], ['GCP', ['BigQuery']], ['CI/CD', ['Test automation']], ['Mentoring', ['Team leadership']], ['Team leadership', ['Mentoring']],
  ['Logistics', ['EDI']], ['Supply chain', ['Logistics', 'EDI', 'Procurement', 'Inventory management']], ['Agile', ['Jira']], ['Financial reporting', ['Accounting']], ['Customer service', ['Customer success']], ['Quality assurance', ['Test automation', 'Manual testing']],
]
const TOOL = /^(SQL|Python|Spark|Azure|AWS|GCP)$/
export interface Question { need: JobNeed & { state: NeedState }; kind: 'where' | 'have' | 'counts'; change?: Change; points: number }

/** A line on this CV that may already be an example of the need. Used when Gemini hasn't found one. */
function bridge(ws: Workspace, j: Job, n: JobNeed): Change | undefined {
  const from = IS_A.find(([k]) => low(k) === low(n.name) || n.terms.some(t => low(t) === low(k))); if (!from) return
  const taken = new Set(j.changes.flatMap(c => c.kind === 'bullet' && c.state === 'yes' && c.claims ? [c.factId] : [])) // two on one line reads badly
  const l = allBullets(resolve(ws, j.cv)).find(b => !taken.has(b.factId) && from[1].some(s => hasAny(b.text, [s]))); if (!l) return
  const t = l.text.replace(/[.\s]+$/, ''), after = TOOL.test(from[0]) ? `${t}, using ${n.name}` : `${t}, as part of ${n.name} work`
  return { id: `b-${l.factId}-${low(n.name).replace(/\W+/g, '-')}`, kind: 'bullet', entryId: l.entry.id, factId: l.factId, before: l.text, after, why: `This line looks like an example of ${n.name}.`, state: 'open', ask: true, claims: [n.name] }
}
/** Everything only the person can decide, worth most first. One question for each thing the CV doesn't show. */
export function questions(ws: Workspace, j: Job, m: Match): Question[] {
  const open = j.changes.filter(c => c.state === 'open'), out: Question[] = []
  for (const n of m.needs) {
    if (n.state === 'proven' || lacks(ws, n.name)) continue
    if (open.some(c => c.kind === 'add' && hasAny(factText(ws, c.factId), terms(n)))) continue // one tap away in the ready list
    if (open.some(c => c.kind === 'bullet' && !c.ask && hasAny(c.after, terms(n)))) continue
    const turned = (id: string) => j.changes.some(c => c.state === 'no' && c.kind === 'bullet' && c.factId === id && c.claims?.includes(n.name))
    const ai = open.find(c => c.claims?.includes(n.name)), br = ai ?? bridge(ws, j, n), change = br && br.kind === 'bullet' && (ai || !turned(br.factId)) ? br : undefined
    out.push({ need: n, kind: change ? 'counts' : n.state === 'listed' ? 'where' : 'have', change, points: worth(j, m, change?.claims ?? [n.name]) })
  }
  const seen = new Set<string>()
  return out.filter(q => !q.change || (!seen.has(q.change.id) && !!seen.add(q.change.id))).sort((a, b) => b.points - a.points || +(b.kind === 'counts') - +(a.kind === 'counts'))
}
const factText = (ws: Workspace, id: string) => { const f = ws.entries.flatMap(e => e.facts).find(x => x.id === id); return f ? [f.text, ...(f.also ?? [])].join('\n') : '' }
export const places = (ws: Workspace, first = ''): Entry[] => ws.entries.filter(e => (e.kind === 'work' || e.kind === 'project') && (e.title || e.org)).sort((a, b) => +(b.id === first) - +(a.id === first) || newestFirst(a, b))
/** Lines to finish when there are none from Gemini. */
export const plainStarters = (name: string): string[] => [`Used ${name} to [what you did with it]`, `Built [what you built] with ${name} for [who used it]`, `Worked on ${name} for [which project or team]`]

const onJob = (ws: Workspace, id: string, fn: (j: Job) => Job): Workspace => ({ ...ws, jobs: ws.jobs.map(j => j.id === id ? fn(j) : j) })
const onFact = (ws: Workspace, id: string, fn: (f: Fact) => Fact): Workspace => ({ ...ws, entries: ws.entries.map(e => e.facts.some(f => f.id === id) ? { ...e, facts: e.facts.map(f => f.id === id ? fn(f) : f) } : e) })
/** Accepts, turns down or takes back changes. Confirmed names go on the fact itself, so later jobs can use them. The master CV is never touched. */
export function decide(ws: Workspace, id: string, cs: Change[], state: Change['state']): Workspace {
  let w = onJob(ws, id, j => ({ ...j,
    cv: cs.reduce((cv, c) => state === 'yes' ? apply(cv, c) : c.state === 'yes' ? apply(cv, c, true) : cv, j.cv),
    changes: [...j.changes.map(c => cs.some(x => x.id === c.id) ? { ...c, state } : c), ...cs.filter(c => !j.changes.some(x => x.id === c.id)).map(c => ({ ...c, state }))] }))
  for (const c of cs) if (c.kind === 'bullet' && c.claims?.length) {
    const kept = (n: string) => w.jobs.some(j => j.changes.some(x => x.state === 'yes' && x.kind === 'bullet' && x.factId === c.factId && x.claims?.includes(n)))
    w = onFact(w, c.factId, f => { const also = state === 'yes' ? [...new Set([...(f.also ?? []), ...c.claims!])] : (f.also ?? []).filter(n => !c.claims!.includes(n) || kept(n)); const { also: _, ...rest } = f; return also.length ? { ...rest, also } : rest })
  }
  return w
}
/** The person says they've used it, where, and for what. It becomes evidence first, and a line on this CV second. */
export function answer(ws: Workspace, id: string, need: JobNeed, entryId: string, text: string): { ws: Workspace; factId: string } {
  const f: Fact = { id: uid(), text: text.trim(), proof: '', ...(hasAny(text, terms(need)) ? {} : { also: [need.name] }) }, has = (a: string[]) => a.some(s => hasAny(s, terms(need)))
  const w: Workspace = { ...ws, skills: has(ws.skills) ? ws.skills : [...ws.skills, need.name], lacks: ws.lacks.filter(x => low(x) !== low(need.name)), entries: ws.entries.map(e => e.id === entryId ? { ...e, facts: [...e.facts, f] } : e) }
  return { factId: f.id, ws: onJob(w, id, j => ({ ...j, cv: { ...j.cv, skills: has(j.cv.skills) ? j.cv.skills : [need.name, ...j.cv.skills], ...bullets(j.cv, entryId, b => [{ factId: f.id }, ...b]) } })) }
}
export const setLack = (ws: Workspace, name: string, on: boolean): Workspace => ({ ...ws, lacks: on ? [...ws.lacks.filter(x => low(x) !== low(name)), name] : ws.lacks.filter(x => low(x) !== low(name)) })

/** Marks the words a rewording brought in, so the eye goes straight to them. */
export function diff(before: string, after: string): { t: string; add: boolean }[] {
  const a = before.split(/\s+/), b = after.split(/\s+/), k = (s: string) => s.toLowerCase().replace(/[^\w%₹$€£+#]/g, ''), L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let x = b.length - 1; x >= 0; x--) L[i][x] = k(a[i]) === k(b[x]) ? L[i + 1][x + 1] + 1 : Math.max(L[i + 1][x], L[i][x + 1])
  const out: { t: string; add: boolean }[] = [], put = (t: string, add: boolean) => { const l = out[out.length - 1]; if (l && l.add === add) l.t += ' ' + t; else out.push({ t, add }) }
  let i = 0, x = 0
  while (x < b.length) { if (i < a.length && k(a[i]) === k(b[x])) { put(b[x], false); i++; x++ } else if (i < a.length && L[i + 1][x] >= L[i][x + 1]) i++; else put(b[x++], true) }
  return out
}
