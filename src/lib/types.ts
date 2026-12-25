export type CountryId = 'in' | 'us' | 'uk' | 'de' | 'ae' | 'au'
export type EntryKind = 'work' | 'project' | 'education' | 'certification'
export type TemplateId = 'plain' | 'classic' | 'compact' | 'banner' | 'margin' | 'timeline' | 'executive' | 'bold' | 'monogram' | 'sidebar' | 'director' | 'ledger' | 'tint' | 'duo' | 'panel'

/** One thing you did. `proof` is how you would back it up if someone asked. */
/** `also` holds names the person confirmed this counts as, such as "ETL" for an Informatica line. */
export interface Fact { id: string; text: string; proof: string; also?: string[] }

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

/** Something the job ad asks for. `terms` are the other ways the ad or a CV might write it. */
export interface JobNeed { name: string; must: boolean; terms: string[] }
/** `claims` are names the line doesn't use itself, so accepting means the person confirms them. `ask` marks any change that needs a decision and never goes in with "approve all". */
/** One proposed edit to a tailored CV. Nothing changes until it is accepted. */
export type Change = { id: string; why: string; state: 'open' | 'yes' | 'no'; ai?: boolean; ask?: boolean; claims?: string[] } & (
  | { kind: 'headline' | 'summary'; before: string; after: string }
  | { kind: 'skills'; before: string[]; after: string[] }
  | { kind: 'order'; entryId: string; before: string[]; after: string[] }
  | { kind: 'add'; entryId: string; factId: string }
  | { kind: 'bullet'; entryId: string; factId: string; before: string; after: string })

export type Stage = 'saved' | 'applied' | 'screening' | 'interview' | 'offer' | 'closed'
export interface Contact { name: string; role: string; email: string }
/** Someone from Kith, kept only so vouch can say who you know at a company. */
export interface Known { name: string; role: string; company: string }

/** A CV tailored to one job. `cv` starts as a copy of a master and never changes it. */
export interface Job {
  id: string; title: string; company: string; url: string; ad: string
  needs: JobNeed[]; years: number | null; readBy: 'rules' | 'ai'
  cv: MasterCv; masterId: string; masterStamp: string; before: number
  changes: Change[]; letter: string; createdAt: string
  stage: Stage; log: { stage: Stage; at: string }[]
  followUp: string // YYYY-MM-DD, or empty
  notes: string; place: string; contact: Contact; inKith?: boolean
  prep?: Ask[]
  /** Gemini's half-written lines for skills the CV doesn't show, by need. Each has a blank only the person can fill. */
  starters?: Record<string, { entryId: string; lines: string[] }>
  /** Exactly what was sent, frozen, so later edits to evidence can't alter it. */
  sent?: { at: string; r: unknown; cv: MasterCv; letter: string }
}

/** One thing an interviewer may ask. `answer` is the person's own notes; `draft` is a suggestion until they keep it. */
export interface Ask { id: string; q: string; why: string; kind: 'line' | 'gap' | 'you' | 'job'; factId?: string; answer: string; draft?: string; ai?: boolean; ready?: boolean }
export interface Workspace { version: 1; profile: Profile; entries: Entry[]; skills: string[]; masters: MasterCv[]; jobs: Job[]; known: Known[]
  /** Skills the person said they don't have, so no job asks again. */
  lacks: string[] }

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3)
export const emptyProfile = (): Profile => ({ name: '', email: '', phone: '', location: '', links: [], languages: '', notice: '', workRights: '', nationality: '' })
export const emptyWorkspace = (): Workspace => ({ version: 1, profile: emptyProfile(), entries: [], skills: [], masters: [], jobs: [], known: [], lacks: [] })
export const KIND_LABEL: Record<EntryKind, string> = { work: 'Work', project: 'Projects', education: 'Education', certification: 'Certifications' }
export const DEFAULT_SECTIONS: SectionId[] = ['summary', 'skills', 'work', 'project', 'education', 'certification', 'languages']
