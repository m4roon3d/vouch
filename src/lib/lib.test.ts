import { describe, expect, it } from 'vitest'
import { spellingSlips } from './countries'
import { RANGE, monthNo, showRange, toMonth } from './dates'
import { htmlText } from './extract'
import { parseCv } from './parse'
import { bundled, dataRole, demandFor, readiness } from './readiness'
import { newMaster, resolve } from './resolve'
import { SAMPLE } from './sample'
import { hasResult, quality } from './score'
import { findSkills } from './skills'
import { emptyWorkspace, type Workspace } from './types'

const from = (t: string): Workspace => { const p = parseCv(t); return { ...emptyWorkspace(), profile: p.profile, entries: p.entries, skills: p.skills } }
const NOW = new Date('2026-12-24')

describe('dates', () => {
  it('reads the ways people write them', () => {
    expect(['Apr 2021', 'April, 2021', '04/2021', '2021-04', "Apr '21"].map(toMonth)).toEqual(Array(5).fill('2021-04'))
    expect(toMonth('till date')).toBe('present'); expect(toMonth('2019')).toBe('2019')
    expect('Jan 2020 – Present'.match(RANGE)).toBeTruthy(); expect('Sept 2019 to Dec 2020'.match(RANGE)).toBeTruthy()
    expect(showRange('2020-01', 'present')).toBe('Jan 2020 – Present')
    expect(monthNo('2020', true) - monthNo('2020')).toBe(11)
  })
})
describe('reading a CV', () => {
  it('reads the sample', () => {
    const p = parseCv(SAMPLE)
    expect(p.profile).toMatchObject({ name: 'Meera Kulkarni', email: 'meera.kulkarni@example.com', phone: '+91 98765 43210', location: 'Pune, India', links: ['linkedin.com/in/meera-kulkarni-example'] })
    const w = p.entries.filter(e => e.kind === 'work')
    expect(w.map(e => [e.title, e.org, e.start, e.end, e.facts.length])).toEqual([['Senior Data Engineer', 'Northwind Retail, Pune', '2021-04', 'present', 4], ['Data Engineer', 'Harbour Logistics, Mumbai', '2017-07', '2020-03', 3]])
    expect(p.entries.filter(e => e.kind === 'education')).toHaveLength(1)
    expect(p.entries.filter(e => e.kind === 'certification').map(e => e.end)).toEqual(['2023', '2024'])
    expect(p.skills).toContain('Snowflake'); expect(p.warnings).toEqual([])
  })
  it('handles company first, dates on their own line and wrapped bullets', () => {
    const p = parseCv(`RAHUL SHARMA
rahul@example.com  9876543210
Professional Experience
Acme Bank Ltd
Accounts Manager
January 2019 - December 2022
- Prepared monthly statements for 14 branches and
answered every audit question within two days
- Trained four new accountants

Globex
Junior Accountant
06/2015 – 12/2018
- Reconciled supplier ledgers
Academic Qualifications
B.Com, Delhi University, 2015`)
    expect(p.profile.name).toBe('Rahul Sharma')
    const w = p.entries.filter(e => e.kind === 'work')
    expect(w.map(e => [e.title, e.org, e.start])).toEqual([['Accounts Manager', 'Acme Bank Ltd', '2019-01'], ['Junior Accountant', 'Globex', '2015-06']])
    expect(w[0].facts[0].text).toBe('Prepared monthly statements for 14 branches and answered every audit question within two days')
    expect(w[0].facts).toHaveLength(2)
  })
  it('never invents: every fact is text from the file', () => {
    const flat = SAMPLE.replace(/\s+/g, ' ')
    for (const e of parseCv(SAMPLE).entries) for (const f of e.facts) expect(flat).toContain(f.text)
  })
  it('keeps text it cannot place, with a warning', () => {
    const p = parseCv('Asha Rao\nasha@example.com\nI fix bicycles.')
    expect(p.entries).toEqual([]); expect(p.warnings[0]).toMatch(/No jobs/)
  })
  it('turns Word lists into bullets', () => expect(htmlText('<p>Experience</p><ul><li>Built &amp; ran it</li></ul>')).toContain('• Built & ran it'))
})
describe('skills', () => {
  it('needs whole words and right capitals for everyday words', () => {
    expect(findSkills('We go to lean on staff who excel')).toEqual([])
    expect(findSkills('Go, Excel and C++ with ci/cd')).toEqual(['CI/CD', 'C++', 'Go', 'Excel'])
    expect(findSkills('JavaScript')).toEqual(['JavaScript'])
    expect(findSkills('apache airflow and PostgreSQL')).toEqual(['Airflow', 'PostgreSQL'])
  })
})
describe('quality score', () => {
  const ws = from(SAMPLE), cv = newMaster(ws, { targetRole: 'Senior Data Engineer', summary: parseCv(SAMPLE).summary })
  const run = (w = ws, c = cv, pages = 1) => quality(resolve(w, c), c, w.profile, pages, NOW)
  it('adds up and explains itself', () => {
    const q = run(); expect(q.score).toBe(q.areas.reduce((a, b) => a + b.got, 0)); expect(q.areas.reduce((a, b) => a + b.of, 0)).toBe(100)
    expect(q.fixes.some(f => f.text === 'Weak opening')).toBe(true)
    expect(q.fixes.some(f => /Gap from Mar 2020 to Apr 2021/.test(f.text))).toBe(true)
    expect(q.fixes.some(f => /notice period/.test(f.text))).toBe(true)
  })
  it('goes up when a fix is made', () => expect(run({ ...ws, profile: { ...ws.profile, notice: '30 days' } }).score).toBeGreaterThan(run().score))
  it('changes with the country', () => {
    expect(run(ws, { ...cv, country: 'us' }).fixes.some(f => f.text.includes('"modelling" is spelt "modeling"') || f.text.includes('"Modelling"') || f.text.includes('modelling'))).toBe(true)
    expect(run(ws, { ...cv, country: 'uk' }, 3).fixes.some(f => /3 pages is long/.test(f.text))).toBe(true)
  })
  it('gives an empty CV a low score', () => { const w = emptyWorkspace(); expect(run(w, newMaster(w), 1).score).toBeLessThan(20) })
  it('knows a result from a version number', () => { expect(hasResult('Cut costs by 30%')).toBe(true); expect(hasResult('Used Python 3.11 in 2021')).toBe(false); expect(hasResult('Doubled sign-ups')).toBe(true)
    expect(hasResult('Built 120 dbt models')).toBe(true); expect(hasResult('Raised 2.5 crore')).toBe(true); expect(hasResult('Stored files in S3 before 8 am')).toBe(false) })
})
describe('spelling', () => it('suggests the right form', () => {
  expect(spellingSlips('Organised and optimised colour models', 'us')).toEqual(expect.arrayContaining([['Organised', 'Organized'], ['optimised', 'optimized'], ['colour', 'color']]))
  expect(spellingSlips('Analyzed data', 'uk')).toEqual([['Analyzed', 'Analysed']])
}))
describe('role readiness', () => {
  const ws = from(SAMPLE), cv = newMaster(ws, { targetRole: 'Senior Data Engineer' }), r = resolve(ws, cv)
  it('uses shoreless.dev for data roles only', () => {
    expect(dataRole('Lead Data Analyst')).toBe('Analytics'); expect(dataRole('Data Architect')).toBe('Architecture'); expect(dataRole('HR Manager')).toBeNull()
    const d = demandFor('Senior Data Engineer', [], bundled)!; const x = readiness(r, d)
    expect(x.score).toBeGreaterThan(20); expect(x.score).toBeLessThan(100)
    expect(x.needs.find(n => n.name === 'Python')!.state).toBe('proven'); expect(x.needs.find(n => n.name === 'Kafka')!.state).toBe('listed')
    expect(demandFor('HR Manager', [], bundled)).toBeNull()
  })
  it('uses pasted ads for anything else', () => {
    const ad = 'We need an HR manager who knows recruitment, payroll and onboarding, with strong communication skills and stakeholder management experience.'
    expect(demandFor('HR Manager', [ad, ad], bundled)!.skills.map(s => s.name)).toEqual(expect.arrayContaining(['Recruitment', 'Payroll', 'Onboarding']))
  })
})
describe('master CV', () => it('drops a bullet when its evidence is deleted', () => {
  const ws = from(SAMPLE), cv = newMaster(ws); const n = (w: Workspace) => JSON.stringify(resolve(w, cv)).split('"factId"').length
  const less = structuredClone(ws); less.entries[0].facts.pop(); expect(n(less)).toBe(n(ws) - 1)
}))
import { merge, unbacked } from './edit'
import { readWorkspace } from './store'
describe('editing', () => {
  it('importing the same CV twice adds nothing', () => { const a = from(SAMPLE); expect(merge(a, parseCv(SAMPLE))).toEqual(a) })
  it('spots numbers and skills that are not in the evidence', () => {
    const e = from(SAMPLE).entries[0], f = { id: 'x', text: 'Built 120 dbt models', proof: '' }
    expect(unbacked('Built 120 dbt models on Snowflake, saving 30%', f, e)).toEqual(['30', 'Snowflake'])
    expect(unbacked('Created 120 dbt models', f, e)).toEqual([])
  })
  it('refuses a backup that is not a workspace', () => { expect(readWorkspace({ hello: 1 })).toBeNull(); expect(readWorkspace(null)).toBeNull(); const a = from(SAMPLE); expect(readWorkspace(JSON.parse(JSON.stringify(a)))).toEqual(a) })
})
