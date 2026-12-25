import { COUNTRIES } from './countries'
import { monthNo } from './dates'
import { LOOKS } from './templates'
import { DEFAULT_SECTIONS, uid, type Entry, type EntryKind, type MasterCv, type SectionId, type Workspace } from './types'

export interface CvLine { factId: string; text: string; proof: string; reworded: boolean }
export interface CvEntry { entry: Entry; bullets: CvLine[] }
export type CvBlock =
  | { id: 'summary' | 'languages'; title: string; text: string }
  | { id: 'skills'; title: string; skills: string[] }
  | { id: EntryKind; title: string; entries: CvEntry[] }
export interface ResolvedCv { name: string; headline: string; contact: string[]; personal: string[]; blocks: CvBlock[] }

export const TITLES: Record<SectionId, string> = { summary: 'Summary', skills: 'Skills', work: 'Experience', project: 'Projects', education: 'Education', certification: 'Certifications', languages: 'Languages' }

export const newestFirst = (a: Entry, b: Entry) => {
  const e = (x: Entry) => (x.end || x.start ? monthNo(x.end || x.start, true) : -1)
  const s = (x: Entry) => (x.start ? monthNo(x.start) : -1)
  return e(b) - e(a) || s(b) - s(a)
}

/** Turns a CV's references into the text that gets printed. Anything whose evidence was deleted drops out. */
export function resolve(ws: Workspace, cv: MasterCv): ResolvedCv {
  const p = ws.profile, c = COUNTRIES[cv.country], names = { ...TITLES, ...LOOKS[cv.template]?.titles }
  const wants = new Set(c.wants.map(w => w.field))
  const personal = [
    wants.has('nationality') && p.nationality && `Nationality: ${p.nationality}`,
    wants.has('workRights') && p.workRights && `${cv.country === 'ae' ? 'Visa status' : 'Work rights'}: ${p.workRights}`,
    wants.has('notice') && p.notice && `Notice period: ${p.notice}`,
  ].filter(Boolean) as string[]
  const blocks: CvBlock[] = []
  for (const id of cv.sections) {
    if (id === 'summary') { if (cv.summary.trim()) blocks.push({ id, title: names[id], text: cv.summary.trim() }) }
    else if (id === 'languages') { if (p.languages.trim()) blocks.push({ id, title: names[id], text: p.languages.trim() }) }
    else if (id === 'skills') { if (cv.skills.length) blocks.push({ id, title: names[id], skills: cv.skills }) }
    else {
      const entries = cv.entries.flatMap(r => {
        const entry = ws.entries.find(e => e.id === r.entryId)
        if (!entry || entry.kind !== id) return []
        return [{ entry, bullets: r.bullets.flatMap(b => {
          const f = entry.facts.find(x => x.id === b.factId)
          const text = (b.text ?? f?.text ?? '').trim()
          return f && text ? [{ factId: f.id, text, proof: f.proof, reworded: b.text !== undefined && b.text !== f.text }] : []
        }) }]
      }).sort((a, b) => newestFirst(a.entry, b.entry))
      if (entries.length) blocks.push({ id, title: names[id], entries })
    }
  }
  return { name: p.name, headline: cv.headline, contact: [p.email, p.phone, p.location, ...p.links].filter(Boolean), personal, blocks }
}

export const allBullets = (r: ResolvedCv) => r.blocks.flatMap(b => 'entries' in b ? b.entries.flatMap(e => e.bullets.map(x => ({ ...x, entry: e.entry }))) : [])
export function cvText(r: ResolvedCv, withSkills = true): string {
  return [r.name, r.headline, ...r.blocks.flatMap(b => 'entries' in b ? b.entries.flatMap(e => [e.entry.title, e.entry.org, ...e.bullets.map(x => x.text)]) : 'skills' in b ? (withSkills ? [b.skills.join(', ')] : []) : [b.text])].join('\n')
}

export function newMaster(ws: Workspace, o: Partial<MasterCv> = {}): MasterCv {
  return {
    id: uid(), name: o.targetRole || 'Master CV', targetRole: '', country: 'in', headline: o.targetRole ?? '', summary: '',
    skills: [...ws.skills], entries: ws.entries.map(e => ({ entryId: e.id, bullets: e.facts.map(f => ({ factId: f.id })) })),
    sections: [...DEFAULT_SECTIONS], template: 'plain', accent: '#1d3fbb', size: 10, ads: [], updatedAt: new Date().toISOString(), ...o,
  }
}
