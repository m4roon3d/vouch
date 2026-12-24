import type { TemplateId } from './types'
export interface Look { label: string; note: string; font: string; margin: number; lead: number; gap: number; name: number; head: 'left' | 'center' | 'band' | 'mono' | 'split'; body: 'stack' | 'margin' | 'timeline' | 'side'; rule: 'under' | 'over' | 'none' | 'thick' | 'short'; bold: 600 | 700; word: string; warn?: string }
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
  sidebar: { label: 'Sidebar', note: 'Skills and contact in their own column', font: 'DM', margin: 40, lead: 1.36, gap: 13, name: 2.3, head: 'left', body: 'side', rule: 'none', bold: 600, word: 'Calibri', warn: 'Two columns can confuse screening software. Best kept to one page and sent straight to a person.' },
}
export const INKS: [string, string][] = [['#1d3fbb', 'Blue'], ['#111111', 'Black'], ['#0b5d57', 'Teal'], ['#7a1f3d', 'Wine'], ['#4a5568', 'Slate'], ['#14213d', 'Navy'], ['#1f5c3a', 'Forest'], ['#5b2a6e', 'Plum'], ['#9a3d12', 'Rust']]
