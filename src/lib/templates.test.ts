import { expect, it } from 'vitest'
import { stamp } from './match'
import { parseCv } from './parse'
import { newMaster, resolve } from './resolve'
import { SAMPLE } from './sample'
import { figures, INKS, wash } from './templates'
import { emptyWorkspace } from './types'

it('bolds figures, leaves names alone, and never changes the words', () => {
  const big = (t: string) => { const f = figures(t); expect(f.map(x => x.t).join('')).toBe(t); return f.filter(x => x.big).map(x => x.t) }
  expect(big('Cut load time by 40%, saving ₹2 crore a year.')).toEqual(['40%', '₹2 crore'])
  expect(big('Moved 1,200 files to S3 for 30 B2B clients, 2.5x faster.')).toEqual(['1,200', '30', '2.5x'])
  expect(big('Ran ISO-27001 checks on SAP S/4HANA')).toEqual([]); expect(big('No figures here')).toEqual([])
})
it('uses a template\'s own section names without looking like a changed CV', () => {
  const p = parseCv(SAMPLE), ws = { ...emptyWorkspace(), profile: p.profile, entries: p.entries, skills: p.skills }, m = newMaster(ws, { summary: 'Hello.' })
  expect(resolve(ws, m).blocks[1].title).toBe('Skills'); expect(resolve(ws, { ...m, template: 'director' }).blocks[1].title).toBe('Areas of Expertise')
  expect(stamp(ws, { ...m, template: 'director' })).toBe(stamp(ws, m))
})
it('keeps every tint pale enough to read on', () => { for (const [c] of INKS) expect(wash(c)).toMatch(/^#[d-f][0-9a-f][d-f][0-9a-f][d-f][0-9a-f]$/) })
