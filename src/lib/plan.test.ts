import { beforeEach, describe, expect, it, vi } from 'vitest'
import { match, newJob, readAd, stamp } from './match'
import { answer, decide, diff, gain, questions, setLack, worth } from './plan'
import { parseCv } from './parse'
import { newMaster, resolve } from './resolve'
import { SAMPLE } from './sample'
import { emptyWorkspace, type Workspace } from './types'
import { unanswer } from './undo'

const box = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) })
const { aiTailor, brief, setAi } = await import('./ai')
const { readWorkspace } = await import('./store')
const AD = 'Lead Data Engineer\nRequirements\n- SQL, Python and Snowflake\n- ETL design\n- Kafka in production\n- Databricks\nNice to have\n- Terraform'
let ws: Workspace
const J = () => ws.jobs[0], M = () => match(ws, resolve(ws, J().cv), J())
beforeEach(() => {
  setAi({ key: 'k'.repeat(39) }); const p = parseCv(SAMPLE); ws = { ...emptyWorkspace(), profile: p.profile, entries: p.entries, skills: p.skills }
  ws.masters = [newMaster(ws)]; ws.jobs = [newJob(ws, ws.masters[0], { ...readAd(AD), title: 'Lead Data Engineer', company: 'Acme', url: '', ad: AD, readBy: 'rules' })]
})
const reply = (a: unknown) => { const f = vi.fn(async (..._: any[]) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(a) }] } }] }))); vi.stubGlobal('fetch', f); return f }

describe('questions', () => {
  it('asks about everything not shown, worth most first, and stops once told no', () => {
    const q = questions(ws, J(), M()); expect(q.map(x => x.need.name)).toEqual(expect.arrayContaining(['Databricks', 'Kafka', 'ETL', 'Terraform'])); expect(q[0].points).toBeGreaterThanOrEqual(q[q.length - 1].points)
    expect(q.find(x => x.need.name === 'ETL')!.kind).toBe('counts'); expect(q.find(x => x.need.name === 'Databricks')!.kind).toBe('have')
    ws = setLack(ws, 'Databricks', true); expect(questions(ws, J(), M()).some(x => x.need.name === 'Databricks')).toBe(false)
    const other = newJob(ws, ws.masters[0], J()); expect(questions(ws, other, match(ws, resolve(ws, other.cv), other)).some(x => x.need.name === 'Databricks')).toBe(false)
  })
  it('puts a yes into the evidence and the CV, raises the score as promised, and can be taken back', () => {
    const was = ws, n = M().needs.find(x => x.name === 'Databricks')!, before = M().score, promise = worth(J(), M(), ['Databricks']), master = stamp(ws, ws.masters[0])
    const r = answer(ws, J().id, n, ws.entries[0].id, 'Built billing jobs with Databricks for finance'); ws = r.ws
    expect(M().needs.find(x => x.name === 'Databricks')!.state).toBe('proven'); expect(Math.abs(M().score - before - promise)).toBeLessThanOrEqual(1)
    expect(ws.entries[0].facts.at(-1)!.text).toContain('Databricks'); expect(stamp(ws, ws.masters[0])).toBe(master)
    const next = newJob(ws, ws.masters[0], J()); expect(next.changes.some(c => c.kind === 'add' && c.factId === r.factId)).toBe(true)
    ws = unanswer(ws, was, was.jobs[0], r.factId); expect(ws).toEqual(was)
  })
  it('keeps a confirmed name on the fact, leaves the master alone, and forgets it on undo', () => {
    const q = questions(ws, J(), M()).find(x => x.need.name === 'ETL')!, c = q.change!, was = JSON.stringify(ws.entries), master = stamp(ws, ws.masters[0]); if (c.kind !== 'bullet') throw 0
    ws = decide(ws, J().id, [c], 'yes'); expect(M().needs.find(x => x.name === 'ETL')!.state).toBe('proven'); expect(ws.entries.flatMap(e => e.facts).find(f => f.id === c.factId)!.also).toEqual(['ETL']); expect(stamp(ws, ws.masters[0])).toBe(master)
    ws = decide(ws, J().id, J().changes.filter(x => x.id === c.id), 'open'); expect(JSON.stringify(ws.entries)).toBe(was)
    ws = decide(ws, J().id, J().changes.filter(x => x.id === c.id), 'no'); expect(questions(ws, J(), M()).find(x => x.need.name === 'ETL')?.change?.id).not.toBe(c.id)
  })
  it('asks before giving someone a rank they have not held', () => expect(J().changes.find(c => c.kind === 'headline')!.ask).toBe(true))
  it('keeps a skill added after the reorder was suggested', () => {
    ws = answer(ws, J().id, M().needs.find(x => x.name === 'Databricks')!, ws.entries[0].id, 'Used Databricks to load bills').ws; const s = J().changes.filter(c => c.kind === 'skills')
    ws = decide(ws, J().id, s, 'yes'); expect(J().cv.skills).toContain('Databricks')
  })
  it('brings an old fingerprint up to date without a false alarm, and still notices a real change', () => {
    const old = (w: Workspace) => { const t = JSON.stringify([resolve(w, w.masters[0]).blocks, w.masters[0].headline]); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36) }
    ws.jobs[0].masterStamp = old(ws); expect(readWorkspace(JSON.parse(JSON.stringify(ws)))!.jobs[0].masterStamp).toBe(stamp(ws, ws.masters[0]))
    ws.jobs[0].masterStamp = 'zzz'; expect(readWorkspace(JSON.parse(JSON.stringify(ws)))!.jobs[0].masterStamp).toBe('zzz')
    const { lacks: _, ...older } = ws; expect(readWorkspace(older)!.lacks).toEqual([])
  })
  it('marks only new words', () => expect(diff('Moved 40 systems to Snowflake', 'Moved 40 ETL systems to Snowflake').filter(x => x.add).map(x => x.t)).toEqual(['ETL']))
})
describe('one press with Gemini', () => {
  it('turns a new name into a question, drops the rest, and keeps only honest starters', async () => {
    const id = [...brief(ws, J()).ids].map(([l, x]) => ({ l, t: ws.entries.flatMap(e => e.facts).find(f => f.id === x.factId)!.text }))
    ws = setLack(ws, 'Terraform', true)
    const f = reply({ summary: 'Data engineer with Databricks experience.', lines: [{ id: id[0].l, text: id[0].t + ' as ETL work', why: 'x' }, { id: id[1].l, text: id[1].t + ' using Terraform', why: 'x' }, { id: id[2].l, text: 'Led 50 people on ETL', why: 'x' }],
      starters: [{ need: 'Databricks', place: 'P1', lines: ['Built Databricks jobs for [who used them]', 'Used Databricks daily', 'Led Databricks work for [which team]', 'Built 40 Databricks jobs for [who]', 'Built Databricks and Tableau reports for [who]'] }, { need: 'Terraform', place: 'P1', lines: ['Used Terraform to [what]'] }] })
    const r = await aiTailor(ws, J()); expect(r.changes).toHaveLength(1); expect(r.changes[0]).toMatchObject({ ask: true, claims: ['ETL'] }); expect(r.dropped).toBe(3)
    expect(Object.keys(r.starters)).toEqual(['Databricks']); expect(r.starters.Databricks.lines).toEqual(['Built Databricks jobs for [who used them]'])
    const sent = String((f.mock.calls[0][1] as RequestInit).body); for (const s of [ws.profile.name, ws.profile.email, ws.entries[0].org]) expect(sent).not.toContain(s)
    expect(gain(ws, J(), r.changes)).toBeGreaterThan(0)
  })
})
