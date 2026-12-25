import type { SectionId, TemplateId } from './types'
export interface Look { label: string; note: string; font: string; margin: number; lead: number; gap: number; name: number; head: 'left' | 'center' | 'band' | 'mono' | 'split'; body: 'stack' | 'margin' | 'timeline' | 'side'; rule: 'under' | 'over' | 'none' | 'thick' | 'short' | 'hair' | 'tint'; bold: 600 | 700; word: string; warn?: string
  /** Employer on its own line, with the role and dates under it. */
  org?: boolean
  /** Figures in the lines are set in bold. */
  nums?: boolean
  /** Contact details separated by dots, and headings that stay left under a centred name. */
  dots?: boolean; left?: boolean
  /** The side column's background. */
  fill?: 'pale' | 'ink' | 'none'
  titles?: Partial<Record<SectionId, string>> }
const NARROW = 'Two columns can confuse screening software. Best kept to one page and sent straight to a person.'
export const LOOKS: Record<TemplateId, Look> = {
  plain: { label: 'Plain', note: 'Clean and quiet', font: 'Sans', margin: 48, lead: 1.35, gap: 12, name: 2.2, head: 'left', body: 'stack', rule: 'under', bold: 600, word: 'Calibri' },
  classic: { label: 'Classic', note: 'Serif and centred, for formal employers', font: 'Serif', margin: 54, lead: 1.4, gap: 13, name: 2.1, head: 'center', body: 'stack', rule: 'over', bold: 600, word: 'Georgia' },
  compact: { label: 'Compact', note: 'Fits more on the page', font: 'Plex', margin: 38, lead: 1.25, gap: 8, name: 1.8, head: 'left', body: 'stack', rule: 'none', bold: 600, word: 'Calibri' },
  banner: { label: 'Banner', note: 'Your name on a band of colour', font: 'Figtree', margin: 46, lead: 1.38, gap: 13, name: 2.5, head: 'band', body: 'stack', rule: 'none', bold: 600, word: 'Calibri' },
  margin: { label: 'Margin', note: 'Headings at the side, lots of air', font: 'Franklin', margin: 50, lead: 1.4, gap: 15, name: 2.3, head: 'left', body: 'margin', rule: 'over', bold: 600, word: 'Calibri' },
  timeline: { label: 'Timeline', note: 'Dates lead, so your path is easy to follow', font: 'Work', margin: 46, lead: 1.36, gap: 13, name: 2.2, head: 'split', body: 'timeline', rule: 'under', bold: 600, word: 'Calibri' },
  executive: { label: 'Executive', note: 'Book type for senior roles', font: 'Garamond', margin: 60, lead: 1.32, gap: 14, name: 2.7, head: 'center', body: 'stack', rule: 'short', bold: 600, word: 'Garamond' },
  bold: { label: 'Bold', note: 'Strong headings that get noticed', font: 'Archivo', margin: 46, lead: 1.36, gap: 14, name: 3.2, head: 'left', body: 'stack', rule: 'thick', bold: 700, word: 'Arial' },
  monogram: { label: 'Monogram', note: 'Your initials as a mark', font: 'Spectral', margin: 50, lead: 1.4, gap: 13, name: 2.2, head: 'mono', body: 'stack', rule: 'under', bold: 600, word: 'Cambria' },
  sidebar: { label: 'Sidebar', note: 'Skills and contact in their own column', font: 'DM', margin: 40, lead: 1.36, gap: 13, name: 2.3, head: 'left', body: 'side', rule: 'none', bold: 600, word: 'Calibri', fill: 'pale', warn: NARROW },
  director: { label: 'Director', note: 'Centred name, fine rules, calm and senior', font: 'Franklin', margin: 54, lead: 1.42, gap: 16, name: 2.3, head: 'center', body: 'stack', rule: 'hair', bold: 600, word: 'Calibri', dots: true, left: true, titles: { summary: 'Professional Summary', skills: 'Areas of Expertise', work: 'Professional Experience' } },
  ledger: { label: 'Ledger', note: 'Employer first, with your numbers in bold', font: 'Sans', margin: 44, lead: 1.32, gap: 12, name: 2.3, head: 'left', body: 'stack', rule: 'under', bold: 600, word: 'Calibri', org: true, nums: true, titles: { summary: 'Professional Summary', work: 'Work Experience' } },
  tint: { label: 'Tint', note: 'Headings on a soft tint, easy to scan', font: 'Work', margin: 44, lead: 1.34, gap: 13, name: 2.2, head: 'left', body: 'stack', rule: 'tint', bold: 600, word: 'Calibri', org: true, nums: true, titles: { work: 'Work Experience' } },
  duo: { label: 'Duo', note: 'Two clean columns under ruled headings', font: 'Figtree', margin: 42, lead: 1.35, gap: 13, name: 2.4, head: 'left', body: 'side', rule: 'under', bold: 600, word: 'Calibri', org: true, nums: true, fill: 'none', warn: NARROW },
  panel: { label: 'Panel', note: 'A solid colour column for skills and contact', font: 'DM', margin: 40, lead: 1.36, gap: 13, name: 2.3, head: 'left', body: 'side', rule: 'under', bold: 600, word: 'Calibri', org: true, nums: true, fill: 'ink', warn: NARROW },
}
/** A pale wash of the accent, for tinted headings. */
export const wash = (hex: string, k = 0.12) => '#' + [1, 3, 5].map(i => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * k).toString(16).padStart(2, '0')).join('')
const FIGURE = /((?:[₹$€£]\s?)?\d[\d,.]*\d*(?:\s?(?:%|percent\b|x\b|\+|k\b|m\b|bn\b|lakhs?\b|crores?\b|million\b|billion\b))?)/gi
/** Splits a line into plain text and figures. Digits inside a name, such as S3 or B2B, stay plain. */
export const figures = (t: string): { t: string; big: boolean }[] => {
  const out: { t: string; big: boolean }[] = []; let at = 0
  for (const m of t.matchAll(FIGURE)) { const i = m.index!, end = i + m[0].length; if (/[A-Za-z0-9/-]/.test(t[i - 1] ?? '') || /[A-Za-z0-9]/.test(t[end] ?? '')) continue; const w = m[0].replace(/[.,]+$/, ''); if (i > at) out.push({ t: t.slice(at, i), big: false }); out.push({ t: w, big: true }); at = i + w.length }
  if (at < t.length) out.push({ t: t.slice(at), big: false })
  return out
}
export const INKS: [string, string][] = [['#1d3fbb', 'Blue'], ['#111111', 'Black'], ['#0b5d57', 'Teal'], ['#7a1f3d', 'Wine'], ['#4a5568', 'Slate'], ['#14213d', 'Navy'], ['#1f5c3a', 'Forest'], ['#5b2a6e', 'Plum'], ['#9a3d12', 'Rust']]
