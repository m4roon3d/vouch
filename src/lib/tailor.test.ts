import { beforeEach, describe, expect, it, vi } from 'vitest'
import { notIn } from './edit'
import { apply, match, newJob, readAd, stamp, suggest, workYears } from './match'
import { parseCv } from './parse'
import { newMaster, resolve } from './resolve'
import { SAMPLE } from './sample'
import { emptyWorkspace, type Job, type Workspace } from './types'

const box = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) })
const { aiReadAd, aiTailor, brief, letterCheck, setAi, getAi } = await import('./ai')

const ws0 = (): Workspace => { const p = parseCv(SAMPLE); return { ...emptyWorkspace(), profile: p.profile, entries: p.entries, skills: p.skills } }
const AD = `Lead Data Engineer
Acme Freight, Bengaluru
We were founded 25 years ago and move goods worldwide.
Requirements
- 8+ years of experience with data platforms
- Strong SQL, Python and Snowflake
- Kafka in production
- Databricks
Nice to have
- Power BI
- Terraform is a plus`
const NOW = new Date('2026-12-24')
let ws: Workspace, job: Job
beforeEach(() => { box.clear(); ws = ws0(); const m = newMaster(ws, { targetRole: 'Senior Data Engineer', summary: parseCv(SAMPLE).summary }); ws.masters = [m]; const r = readAd(AD); job = newJob(ws, m, { ...r, company: 'Acme Freight', url: '', ad: AD, readBy: 'rules' }) })
const gemini = (answer: unknown, status = 200) => { const f = vi.fn(async (..._a: any[]) => new Response(JSON.stringify(status === 200 ? { candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: JSON.stringify(answer) }] } }], usageMetadata: { promptTokenCount: 2000, candidatesTokenCount: 400, thoughtsTokenCount: 100 } } : answer), { status })); vi.stubGlobal('fetch', f); return f }

describe('reading an ad with rules', () => {
  it('separates must-haves, finds years and title', () => {
    const r = readAd(AD); expect(r.title).toBe('Lead Data Engineer'); expect(r.years).toBe(8)
    expect(r.needs.filter(n => n.must).map(n => n.name)).toEqual(expect.arrayContaining(['SQL', 'Python', 'Snowflake', 'Kafka', 'Databricks']))
    expect(r.needs.filter(n => !n.must).map(n => n.name).sort()).toEqual(['Power BI', 'Terraform'])
  })
})
describe('match score', () => {
  it('adds up to 100 and explains itself', () => {
    const m = match(ws, resolve(ws, job.cv), job, NOW); expect(m.parts.reduce((a, p) => a + p.of, 0)).toBe(100); expect(m.score).toBe(m.parts.reduce((a, p) => a + p.got, 0))
    expect(m.needs.find(n => n.name === 'Kafka')!.state).toBe('listed'); expect(m.needs.find(n => n.name === 'Databricks')!.state).toBe('missing')
  })
  it('counts overlapping jobs once', () => { ws.entries.push({ ...ws.entries[0], id: 'x', facts: [] }); ws.masters[0].entries.push({ entryId: 'x', bullets: [] }); expect(Math.floor(workYears(resolve(ws, ws.masters[0]), NOW))).toBe(8) })
  it('finds skills that are in the evidence but not on the CV', () => {
    const e = ws.entries[0]; job.cv = { ...job.cv, skills: [], entries: job.cv.entries.map(x => ({ ...x, bullets: [] })), summary: '' }
    expect(match(ws, resolve(ws, job.cv), job).needs.find(n => n.name === 'Snowflake')!.state).toBe('evidence')
    expect(suggest(ws, job, job.cv).some(c => c.kind === 'add' && c.entryId === e.id)).toBe(true)
  })
})
describe('changes', () => {
  it('every change can be accepted and undone, and never touches the master', () => {
    const master = JSON.stringify(ws.masters[0]); expect(job.changes.length).toBeGreaterThan(0)
    for (const c of job.changes) { const on = apply(job.cv, c); expect(on).not.toEqual(job.cv); expect(apply(on, c, true)).toEqual(job.cv) }
    expect(JSON.stringify(ws.masters[0])).toBe(master)
  })
  it('accepting them never lowers the score', () => { const cv = job.changes.reduce((c, x) => apply(c, x), job.cv); expect(match(ws, resolve(ws, cv), job).score).toBeGreaterThanOrEqual(job.before) })
  it('notices when the master changes', () => { const a = stamp(ws, ws.masters[0]); ws.entries[0].facts[0].text += '!'; expect(stamp(ws, ws.masters[0])).not.toBe(a) })
})
describe('claims that are not in the evidence', () => {
  it('catches numbers, skills, sizes and leadership', () => {
    expect(notIn('Led a team that doubled sales using Tableau, up 30%', 'Worked on sales reports', true).sort()).toEqual(['30', 'Tableau', 'Team leadership', 'doubled', 'led'].sort())
    expect(notIn('Led the team', 'Leading the team', true)).toEqual([]); expect(notIn('Managed scheduling', 'Handled scheduling', true)).toEqual(['managed'])
  })
})
describe('Gemini', () => {
  beforeEach(() => { setAi({ key: 'k'.repeat(39) }) })
  it('keeps only requirements that are really in the ad', async () => {
    gemini({ title: 'Lead Data Engineer', company: 'Globex', years: 12, needs: [{ name: 'Kafka', must: true, terms: ['Apache Kafka'] }, { name: 'COBOL', must: true, terms: [] }] })
    const r = await aiReadAd(AD); expect(r.needs.map(n => n.name)).toEqual(['Kafka']); expect(r.company).toBe(''); expect(r.years).toBeNull(); expect(r.cost).toBeGreaterThan(0); expect(getAi().spent).toBe(r.cost)
  })
  it('throws away rewordings that change the facts', async () => {
    const lines = [...brief(ws, job).ids.keys()]
    gemini({ summary: 'Award-winning data engineer with 15 years in banking.', lines: [
      { id: lines[0], text: 'Migrated 40 source systems from an on-premise warehouse to Snowflake, cutting nightly loads from 6 hours to 50 minutes', why: 'ok' },
      { id: lines[1], text: 'Built 200 dbt models with tests', why: 'wrong number' },
      { id: lines[2], text: 'Led Airflow and Databricks scheduling', why: 'new skill' },
      { id: lines[3], text: 'Mentored engineers', why: 'number lost? none in digits' },
      { id: 'L99', text: 'Invented', why: 'no such line' }] })
    const r = await aiTailor(ws, job); expect(r.changes.filter(c => c.kind === 'bullet').map(c => 'after' in c && c.after)).toEqual(['Migrated 40 source systems from an on-premise warehouse to Snowflake, cutting nightly loads from 6 hours to 50 minutes', 'Mentored engineers']); expect(r.dropped).toBe(3)
  })
  it('never sends name, contact details, employers or proof notes', async () => {
    ws.entries[0].facts[0].proof = 'SECRETNOTE'; const f = gemini({ summary: '', lines: [] }); await aiTailor(ws, job)
    const body = f.mock.calls[0][1].body as string; for (const x of ['Meera', 'Kulkarni', '98765', 'example.com', 'Northwind', 'SECRETNOTE']) expect(body).not.toContain(x)
    expect(String(f.mock.calls[0][0])).not.toContain('kkkk'); expect(body).toContain('Moved 40 source systems')
  })
  it('explains a bad key and a used-up limit', async () => {
    gemini({ error: { message: 'API key not valid. Please pass a valid API key.' } }, 400); await expect(aiReadAd(AD)).rejects.toThrow(/didn't accept that key/)
    gemini({}, 429); await expect(aiReadAd(AD)).rejects.toThrow(/limit/)
  })
  it('points out letter claims that need checking', () => { job.cv = { ...job.cv, headline: 'Lead Data Engineer' }; job.letter = 'I want the Lead Data Engineer role. I led 12 people at Acme Freight using Databricks and SQL.'; expect(letterCheck(ws, job)).toEqual(expect.arrayContaining(['12', 'Databricks', 'led'])); expect(letterCheck(ws, job)).not.toContain('SQL') })
})
