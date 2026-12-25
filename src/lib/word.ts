import { AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, LevelFormat, Packer, Paragraph, ShadingType, TabStopType, TextRun, type ParagraphChild } from 'docx'
import { COUNTRIES } from './countries'
import { showRange } from './dates'
import type { ResolvedCv } from './resolve'
import { figures, LOOKS, wash } from './templates'
import type { MasterCv } from './types'

const href = (l: string) => l.includes('@') ? `mailto:${l}` : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(l) ? `https://${l}` : ''
const page = (cv: MasterCv) => { const m = Math.round(LOOKS[cv.template].margin * 20), us = COUNTRIES[cv.country].paper !== 'A4', width = us ? 12240 : 11906; return { inner: width - 2 * m, properties: { page: { size: { width, height: us ? 15840 : 16838 }, margin: { top: m, bottom: m, left: m, right: m } } } } }
const base = (cv: MasterCv, title: string, by: string) => { const l = LOOKS[cv.template]; return { creator: by, title, styles: { default: { document: { run: { font: l.word, size: Math.round(cv.size * 2) + 1, color: '111111' }, paragraph: { spacing: { line: Math.round(l.lead * 190) } } } } } } }

/** The same CV as an editable Word file. Every template becomes one column here, because that's what screening software reads best. */
export function cvDocx(r: ResolvedCv, cv: MasterCv): Document {
  const l = LOOKS[cv.template], ink = cv.accent.slice(1), z = Math.round(cv.size * 2) + 1, p = page(cv), hc = l.head === 'center' && !l.left ? AlignmentType.CENTER : AlignmentType.LEFT, say = (t: string) => l.nums ? figures(t).map(x => new TextRun({ text: x.t, bold: x.big })) : [new TextRun(t)], c = l.head === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT, band = l.head === 'band'
  // Word draws shaded paragraphs unevenly, so Banner becomes a coloured name over a heavy rule.
  const contact = [...r.contact, ...r.personal].flatMap((t, i): ParagraphChild[] => [...(i ? [new TextRun({ text: l.dots ? '  •  ' : '  |  ' })] : []), href(t) ? new ExternalHyperlink({ link: href(t), children: [new TextRun({ text: t })] }) : new TextRun({ text: t })])
  const kids: Paragraph[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, alignment: c, spacing: { after: 20 }, children: [new TextRun({ text: r.name || 'Your name', bold: true, size: Math.round(z * Math.min(l.name, 2.6)), color: band ? ink : '111111' })] }),
    ...(r.headline ? [new Paragraph({ alignment: c, spacing: { after: 40 }, children: [new TextRun({ text: r.headline, size: Math.round(z * 1.15), color: ink })] })] : []),
    new Paragraph({ alignment: c, spacing: { after: 160 }, border: band ? { bottom: { style: BorderStyle.SINGLE, size: 24, space: 6, color: ink } } : undefined, children: contact }),
  ]
  for (const b of r.blocks) {
    const line = { style: BorderStyle.SINGLE, size: l.rule === 'thick' ? 18 : 6, space: 2, color: l.rule === 'over' ? '999999' : l.rule === 'hair' ? 'B5B5B5' : ink }
    kids.push(new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: hc, shading: l.rule === 'tint' ? { type: ShadingType.CLEAR, color: 'auto', fill: wash(cv.accent).slice(1) } : undefined, keepNext: true, spacing: { before: 200, after: 80 }, border: l.rule === 'none' || l.rule === 'short' || l.rule === 'tint' ? undefined : l.rule === 'under' || l.rule === 'hair' ? { bottom: line } : { top: line }, children: [new TextRun({ text: b.title, bold: true, size: Math.round(z * 1.18), color: ink })] }))
    if ('text' in b) kids.push(new Paragraph({ children: say(b.text) })); else if ('skills' in b) kids.push(new Paragraph(b.skills.join(', ')))
    else for (const [i, e] of b.entries.entries()) {
      const where = [e.entry.org, e.entry.location].filter(Boolean).join(', '), dates = showRange(e.entry.start, e.entry.end)
      if (l.org && e.entry.kind !== 'certification' && e.entry.org) {
        const tabs = [{ type: TabStopType.RIGHT, position: p.inner }], same = i > 0 && b.entries[i - 1].entry.org === e.entry.org
        if (!same) kids.push(new Paragraph({ keepNext: true, spacing: { before: 100 }, tabStops: tabs, children: [new TextRun({ text: e.entry.org, bold: true }), ...(e.entry.location ? [new TextRun({ text: `\t${e.entry.location}`, color: '444444' })] : [])] }))
        kids.push(new Paragraph({ keepNext: e.bullets.length > 0, spacing: { before: same ? 70 : 0, after: 30 }, tabStops: tabs, children: [new TextRun({ text: e.entry.title, color: ink }), ...(dates ? [new TextRun({ text: `\t${dates}`, color: '444444' })] : [])] }))
      } else kids.push(new Paragraph({ keepNext: e.bullets.length > 0, spacing: { before: 90, after: 30 }, tabStops: [{ type: TabStopType.RIGHT, position: p.inner }], children: [new TextRun({ text: e.entry.title || where, bold: true }), ...(e.entry.title && where ? [new TextRun(`, ${where}`)] : []), ...(dates ? [new TextRun({ text: `\t${dates}`, color: '444444' })] : [])] }))
      for (const x of e.bullets) kids.push(new Paragraph({ numbering: { reference: 'dots', level: 0 }, spacing: { after: 20 }, children: say(x.text) }))
    }
  }
  return new Document({ ...base(cv, `${r.name} ${COUNTRIES[cv.country].doc}`, r.name), numbering: { config: [{ reference: 'dots', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 280, hanging: 220 } } } }] }] }, sections: [{ properties: p.properties, children: kids }] })
}
export function letterDocx(r: ResolvedCv, cv: MasterCv, letter: string): Document {
  const p = page({ ...cv, template: 'plain' })
  return new Document({ ...base(cv, `${r.name} cover letter`, r.name), sections: [{ properties: p.properties, children: [
    new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: r.name, bold: true, size: 30 })] }), new Paragraph({ spacing: { after: 360 }, children: [new TextRun({ text: r.contact.join('  |  '), color: '444444' })] }),
    ...letter.trim().split(/\n\s*\n/).map(t => new Paragraph({ spacing: { after: 180 }, children: t.split('\n').map((x, i) => new TextRun({ text: x, break: i ? 1 : 0 })) }))] }] })
}
export const toBlob = (d: Document) => Packer.toBlob(d)
