import { describe, expect, it } from 'vitest'
import { match, newJob } from './match'
import { parseCv } from './parse'
import { newMaster, resolve } from './resolve'
import { SAMPLE } from './sample'
import { readWorkspace } from './store'
import { bookmarklet, due, fromShare, knownAt, move, plusDays, readDraft, readKith, toKith } from './tracker'
import { emptyWorkspace, type Workspace } from './types'

const p = parseCv(SAMPLE), ws: Workspace = { ...emptyWorkspace(), profile: p.profile, entries: p.entries, skills: p.skills }; ws.masters = [newMaster(ws, { targetRole: 'Data Engineer' })]
const job = () => newJob(ws, ws.masters[0], { title: 'Lead Data Engineer', company: 'Acme Freight Pvt Ltd', url: 'https://x.co/1', ad: '', needs: [{ name: 'SQL', must: true, terms: [] }], years: null, readBy: 'rules' })
const NOW = new Date(2026, 11, 24, 20)

describe('tracker', () => {
  it('applying freezes the CV and sets a reminder; closing clears it', () => {
    const j = job(), a = move(ws, j, 'applied', NOW); expect(a.sent!.cv).toEqual(j.cv); expect(a.followUp).toBe('2026-12-31'); expect(a.log.map(l => l.stage)).toEqual(['saved', 'applied'])
    expect(due([a], '2026-12-30')).toEqual([]); expect(due([a], '2026-12-31')).toHaveLength(1)
    const c = move(ws, a, 'closed', NOW); expect(c.followUp).toBe(''); expect(c.sent).toEqual(a.sent); expect(move(ws, a, 'interview', NOW).sent).toEqual(a.sent)
    expect(plusDays(10, NOW)).toBe('2027-01-03')
  })
  it('older jobs without a stage still open', () => {
    const { stage: _s, log: _l, followUp: _f, notes: _n, contact: _c, place: _p, ...old } = move(ws, job(), 'applied', NOW)
    const w = readWorkspace(JSON.parse(JSON.stringify({ ...ws, known: undefined, jobs: [old] })))!; expect(w.jobs[0].stage).toBe('applied'); expect(w.jobs[0].log).toHaveLength(2); expect(w.known).toEqual([])
  })
})
describe('saving from other sites', () => {
  const enc = (o: object) => encodeURIComponent(JSON.stringify(o))
  it('cleans what arrives', () => {
    expect(readDraft(enc({ title: 'X', url: 'javascript:alert(1)', stack: ['SQL', 3] }))).toMatchObject({ title: 'X', url: '', stack: ['SQL'] })
    expect(readDraft('%%%')).toBeNull(); expect(readDraft(enc({}))).toBeNull(); expect(readDraft(enc({ title: 'a'.repeat(999) }))!.title).toHaveLength(200)
  })
  it('finds the link in shared text', () => expect(fromShare(new URLSearchParams({ text: 'Check out this job at Acme: https://www.linkedin.com/jobs/view/1' }))).toMatchObject({ url: 'https://www.linkedin.com/jobs/view/1', title: 'Check out this job at Acme:' }))
  it('the bookmark is one valid script', () => { const b = bookmarklet('https://m4roon3d.github.io/vouch/'); expect(() => new Function(decodeURIComponent(b.slice(11)))).not.toThrow() })
})
describe('Kith', () => {
  it('writes records its Restore box accepts, with the same ids each time', () => {
    const j = { ...move(ws, job(), 'interview', NOW), contact: { name: 'Ravi Menon', role: 'Recruiter', email: 'r@x.co' } }
    const go = (x: typeof j) => toKith([x], y => match(ws, resolve(ws, y.cv), y).score, NOW), a = go(j), r = JSON.parse(a.json)
    expect(r.map((x: any) => x.kind)).toEqual(['board', 'contact', 'card']); for (const x of r) expect(x.id).toMatch(/^[A-Za-z0-9_.~:@+-]{1,200}$/)
    expect(r[2]).toMatchObject({ board: r[0].id, cid: r[1].id, stage: 3 }); expect(r[0].stages[3]).toBe('Interview'); expect(a.people).toEqual([j.id])
    expect(JSON.parse(go({ ...j, inKith: true }).json).map((x: any) => x.kind)).toEqual(['board', 'card'])
  })
  it('takes only name, role and company, and matches companies loosely', () => {
    const k = readKith(encodeURIComponent(JSON.stringify({ people: [{ name: 'Asha', role: 'CTO', company: 'Acme Freight', email: 'x@y.z' }, { name: 'No firm', company: '' }], moves: [{ id: 'j1', stage: 'offer' }, { id: 'j2', stage: 'hacked' }, 5] })))!.people
    expect(k).toEqual([{ name: 'Asha', role: 'CTO', company: 'Acme Freight' }]); expect(knownAt(k, 'Acme Freight Pvt Ltd')).toHaveLength(1); expect(knownAt(k, 'Acme Foods')).toHaveLength(0); expect(readKith('hi')).toBeNull()
  })
})
