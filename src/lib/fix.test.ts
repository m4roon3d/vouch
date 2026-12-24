import { beforeEach, describe, expect, it, vi } from 'vitest'
import { gapEntry, lineWork, mergePrep, past, plainPrep, quickFixes, quickLine, shorter, unlisted } from './fix'
import { newJob, readAd } from './match'
import { parseCv } from './parse'
import { newMaster, resolve } from './resolve'
import { SAMPLE } from './sample'
import { quality } from './score'
import { readKith } from './tracker'
import { LOOKS } from './templates'
import { cvDocx, letterDocx } from './word'
import { Packer } from 'docx'
import mammoth from 'mammoth'
import { emptyWorkspace, type MasterCv, type Workspace } from './types'

const box = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) })
const { aiFix, aiPrep, blanksIn, setAi } = await import('./ai')
const reply = (a: unknown) => { const f = vi.fn(async (..._: any[]) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(a) }] } }] }))); vi.stubGlobal('fetch', f); return f }

let ws: Workspace, cv: MasterCv
const fact = (text: string, proof = '') => ({ id: 'f' + Math.random().toString(36).slice(2), text, proof })
beforeEach(() => {
  setAi({ key: 'test-key-for-unit-tests' }); const p = parseCv(SAMPLE); ws = { ...emptyWorkspace(), profile: p.profile, entries: p.entries, skills: p.skills }
  ws.entries[0].facts = [fact('Responsible for managing the nightly loads and testing the reports', 'ask Dev, my old manager'), fact('Helped building dashboards for the sales team in Power BI'), fact('Cut load time by 40% for the orders pipeline')]
  cv = newMaster(ws)
})
describe('fixes by rule', () => {
  it('turns duties into actions without mangling words', () => {
    expect(past('managing')).toBe('managed'); expect(past('planning')).toBe('planned'); expect(past('running')).toBe('ran'); expect(past('string')).toBe('')
    expect(quickLine('Responsible for managing the loads and testing reports')).toBe('Managed the loads and tested reports')
    expect(quickLine('I built the feed')).toBe('Built the feed'); expect(quickLine('Built the feed')).toBe('')
  })
  it('never upgrades a share of the work into the whole of it', () => { for (const t of ['Helped building dashboards', 'Involved in designing the model', 'Worked on migrating data']) expect(quickLine(t)).toBe('') })
  it('groups every problem on a line into one job, and offers a fix', () => {
    const w = lineWork(quality(resolve(ws, cv), cv, ws.profile)); expect(new Set(w.map(x => x.factId)).size).toBe(w.length)
    expect(Object.values(quickFixes(ws, cv, w)).map(s => s.text)).toContain('Managed the nightly loads and tested the reports')
  })
  it('finds skills the evidence shows, keeps evidence when shortening, and closes a gap', () => {
    expect(unlisted(ws, { ...cv, skills: [] })).toContain('Power BI')
    ws.entries = Array.from({ length: 5 }, (_, i) => ({ id: 'e' + i, kind: 'work' as const, title: 'T' + i, org: 'O', location: '', start: `${2010 + i}-01`, end: `${2011 + i}-01`, facts: [1, 2, 3, 4].map(n => ({ id: `${i}${n}`, text: 'Built ' + n, proof: '' })) }))
    cv = newMaster(ws); const s = shorter(ws, cv); expect(s.gone).toBe(4); expect(ws.entries[0].facts).toHaveLength(4)
    ws.entries = [{ ...ws.entries[0], end: '2011-01' }, { ...ws.entries[4], start: '2013-01', end: '2014-01' }]; cv = newMaster(ws)
    const gap = quality(resolve(ws, cv), cv, ws.profile).fixes.find(f => f.gap)!; expect(gap.gap).toEqual(['2011-01', '2013-01'])
    ws.entries.push(gapEntry('Career break', gap.gap!)); cv = newMaster(ws); expect(quality(resolve(ws, cv), cv, ws.profile).fixes.some(f => f.gap)).toBe(false)
  })
})
describe('fixes by Gemini', () => {
  it('keeps blanks, drops inventions, and sends no names, employers or proof notes', async () => {
    const [a, b, c] = ws.entries[0].facts, f = reply({ summary: 'Data engineer who saved 9999 hours.', lines: [{ id: 'L1', text: 'Managed nightly loads and tested reports, covering [how many reports]', why: 'x' }, { id: 'L2', text: 'Led 12 people building dashboards in Tableau', why: 'x' }, { id: 'L3', text: 'Cut load time for the orders pipeline', why: 'x' }] })
    const r = await aiFix(ws, cv, { lines: [a, b, c].map(x => ({ factId: x.id, problems: ['No measurable result'] })), summary: true })
    expect(Object.keys(r.lines)).toEqual([a.id]); expect(blanksIn(r.lines[a.id].text)).toEqual(['how many reports']); expect(r.summary).toBeUndefined(); expect(r.dropped).toBe(3)
    const sent = String((f.mock.calls[0][1] as RequestInit).body); for (const s of [ws.profile.name, ws.profile.email, ws.entries[0].org, 'ask Dev', 'test-key']) expect(sent).not.toContain(s)
  })
})
describe('interview prep', () => {
  const AD = 'Lead Data Engineer\nRequirements\n- SQL and Python\n- Kafka in production\n- Snowflake'
  it('asks about real lines and real gaps, and merging keeps answers', () => {
    const j = newJob(ws, cv, { ...readAd(AD), company: 'Acme', url: '', ad: AD, readBy: 'rules' } as never), p = plainPrep(ws, j)
    expect(p.some(a => a.kind === 'line' && a.q.includes('Cut load time by 40%'))).toBe(true); expect(p.every(a => !a.q.includes('undefined') && !a.draft?.includes('undefined'))).toBe(true)
    const kept = mergePrep([{ ...p[0], answer: 'mine', ready: true }], p); expect(kept).toHaveLength(p.length); expect(kept[0].answer).toBe('mine')
  })
  it('drops a drafted answer that invents, but keeps the question', async () => {
    const j = newJob(ws, cv, { ...readAd(AD), company: 'Acme', url: '', ad: AD, readBy: 'rules' } as never)
    reply({ questions: [{ q: 'How did you cut load time?', why: 'x', line: 'L3', answer: 'I led 30 engineers and saved 5 crore.' }, { q: 'How do you test your reports?', why: 'x', line: 'L1', answer: 'I tested the reports by [how you tested].' }] })
    const r = await aiPrep(ws, j); expect(r.dropped).toBe(1); expect(r.asks[0].draft).toBeUndefined(); expect(r.asks[1].draft).toContain('[how you tested]')
  })
})
it('Word files hold every line of the CV, in every template', async () => {
  const r = resolve(ws, cv)
  for (const t of Object.keys(LOOKS) as (keyof typeof LOOKS)[]) {
    const text = (await mammoth.extractRawText({ buffer: await Packer.toBuffer(cvDocx(r, { ...cv, template: t })) })).value
    for (const b of r.blocks) { expect(text).toContain(b.title); if ('entries' in b) for (const e of b.entries) for (const x of e.bullets) expect(text).toContain(x.text) }
    for (const x of [r.name, ...r.contact]) expect(text).toContain(x)
  }
  expect((await mammoth.extractRawText({ buffer: await Packer.toBuffer(letterDocx(r, cv, 'Dear team,\n\nHello.\nBye.')) })).value).toContain('Hello.')
})
it('takes only known stages from a Kith link', () => { expect(readKith('%7Bbad')).toBeNull(); expect(readKith(encodeURIComponent(JSON.stringify({ moves: [{ id: 'a<b', stage: 'offer' }, { id: 'c', stage: 'x' }] })))!.moves).toEqual([{ id: 'ab', stage: 'offer' }]) })
