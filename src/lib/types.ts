export type CountryId = 'in' | 'us' | 'uk' | 'de' | 'ae' | 'au'
export type EntryKind = 'work' | 'project' | 'education' | 'certification'
export type TemplateId = 'plain' | 'classic' | 'compact'

/** One thing you did. `proof` is how you would back it up if someone asked. */
export interface Fact { id: string; text: string; proof: string }

/** A job, project, degree or certificate, with the facts that belong to it. */
export interface Entry {
  id: string; kind: EntryKind; title: string; org: string; location: string
  start: string; end: string // YYYY-MM, or YYYY; end = 'present' when ongoing
  facts: Fact[]
}

export interface Profile {
  name: string; email: string; phone: string; location: string; links: string[]
  languages: string; notice: string; workRights: string; nationality: string
}

/** A bullet on a CV always points at a fact. `text` is an optional rewording. */
export interface Bullet { factId: string; text?: string }

export interface MasterCv {
  id: string; name: string; targetRole: string; country: CountryId
  headline: string; summary: string; skills: string[]
  entries: { entryId: string; bullets: Bullet[] }[]
  sections: SectionId[]
  template: TemplateId; accent: string; size: number
  ads: string[]
  updatedAt: string
}
export type SectionId = 'summary' | 'skills' | 'work' | 'project' | 'education' | 'certification' | 'languages'

export interface Workspace { version: 1; profile: Profile; entries: Entry[]; skills: string[]; masters: MasterCv[] }

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3)
export const emptyProfile = (): Profile => ({ name: '', email: '', phone: '', location: '', links: [], languages: '', notice: '', workRights: '', nationality: '' })
export const emptyWorkspace = (): Workspace => ({ version: 1, profile: emptyProfile(), entries: [], skills: [], masters: [] })
export const KIND_LABEL: Record<EntryKind, string> = { work: 'Work', project: 'Projects', education: 'Education', certification: 'Certifications' }
export const DEFAULT_SECTIONS: SectionId[] = ['summary', 'skills', 'work', 'project', 'education', 'certification', 'languages']
