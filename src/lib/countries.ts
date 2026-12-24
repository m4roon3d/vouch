import type { CountryId, Profile } from './types'
export interface Country {
  id: CountryId; name: string; doc: string; paper: 'A4' | 'LETTER'
  pages: [number, number]; spelling: 'us' | 'uk' | null
  /** Personal details that recruiters in this market don't expect to see. */
  avoid: boolean
  /** Details recruiters look for near the top. */
  wants: { field: keyof Profile; label: string; why: string }[]
  notes: string[]
}
/** General conventions, checked against careers services and job boards in Dec 2026. Employers vary. */
export const COUNTRIES: Record<CountryId, Country> = {
  in: { id: 'in', name: 'India', doc: 'Resume', paper: 'A4', pages: [1, 3], spelling: null, avoid: false,
    wants: [{ field: 'notice', label: 'notice period', why: 'Many recruiters in India filter on it.' }],
    notes: ['Two pages is usual with experience, three for very senior roles.', 'Naukri searches match exact skill names, so write them the way the job ad does.', 'Never put Aadhaar, PAN or passport numbers on it.'] },
  us: { id: 'us', name: 'United States', doc: 'Resume', paper: 'LETTER', pages: [1, 2], spelling: 'us', avoid: true, wants: [],
    notes: ['One page is common, two for senior roles.', 'No photo, age or marital status.'] },
  uk: { id: 'uk', name: 'United Kingdom', doc: 'CV', paper: 'A4', pages: [1, 2], spelling: 'uk', avoid: true, wants: [],
    notes: ['Up to two A4 pages.', 'No photo, date of birth or marital status.', 'If you need a visa, one plain line is enough.'] },
  de: { id: 'de', name: 'Germany', doc: 'Lebenslauf', paper: 'A4', pages: [1, 2], spelling: null, avoid: false,
    wants: [{ field: 'languages', label: 'language levels', why: 'Employers expect them, ideally as A1 to C2.' }],
    notes: ['Newest job first, with month and year on every date.', 'Explain gaps rather than leaving them blank.', 'A photo and date of birth are common but optional.'] },
  ae: { id: 'ae', name: 'UAE and Gulf', doc: 'CV', paper: 'A4', pages: [1, 3], spelling: null, avoid: false,
    wants: [{ field: 'nationality', label: 'nationality', why: 'It is a standard line on Gulf CVs.' }, { field: 'workRights', label: 'visa status', why: 'Recruiters often filter on it first.' }, { field: 'notice', label: 'notice period', why: 'It saves a screening question.' }],
    notes: ['Two pages is normal.', 'Some employers expect a photo. vouch leaves it out because photos can confuse applicant tracking systems.'] },
  au: { id: 'au', name: 'Australia', doc: 'Resume', paper: 'A4', pages: [1, 3], spelling: 'uk', avoid: true,
    wants: [{ field: 'workRights', label: 'work rights', why: 'Employers want to know this early.' }],
    notes: ['Two to three pages is normal with experience.', 'No photo, date of birth or marital status.', 'Two referees are often listed. Add them if the ad asks.'] },
}
const PAIRS: [string, string][] = [['organize', 'organise'], ['optimize', 'optimise'], ['analyze', 'analyse'], ['modernize', 'modernise'], ['standardize', 'standardise'], ['prioritize', 'prioritise'], ['minimize', 'minimise'], ['maximize', 'maximise'], ['utilize', 'utilise'], ['automatize', 'automatise'], ['customize', 'customise'], ['centralize', 'centralise'], ['visualize', 'visualise'], ['summarize', 'summarise'], ['recognize', 'recognise'], ['specialize', 'specialise'], ['modeling', 'modelling'], ['modeled', 'modelled'], ['labeled', 'labelled'], ['traveled', 'travelled'], ['color', 'colour'], ['behavior', 'behaviour'], ['favor', 'favour'], ['labor', 'labour'], ['center', 'centre'], ['program', 'programme'], ['fulfill', 'fulfil'], ['catalog', 'catalogue'], ['defense', 'defence']]
const SKIP = new Set(['program', 'catalog', 'center']) // too often part of a name
/** Words spelt the other country's way, as [found, expected]. */
export function spellingSlips(text: string, want: 'us' | 'uk'): [string, string][] {
  const out: [string, string][] = []
  for (const [us, uk] of PAIRS) {
    if (SKIP.has(us)) continue
    const [bad, good] = want === 'us' ? [uk, us] : [us, uk]
    const stem = (w: string) => w.replace(/e$/, '')
    const re = new RegExp(`\\b${stem(bad)}(e|ed|es|er|ing|s|al|ation|ations)?\\b`, 'gi')
    for (const m of text.matchAll(re)) {
      const g = stem(good) + (m[1] ?? (bad.endsWith('e') ? 'e' : ''))
      if (!out.some(o => o[0] === m[0])) out.push([m[0], /^[A-Z]/.test(m[0]) ? g[0].toUpperCase() + g.slice(1) : g])
    }
  }
  return out
}
