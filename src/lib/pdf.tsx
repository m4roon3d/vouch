import { Document, Font, Link, Page, Text, View, pdf } from '@react-pdf/renderer'
import sans400 from '@expo-google-fonts/source-sans-3/400Regular/SourceSans3_400Regular.ttf?url'
import sans600 from '@expo-google-fonts/source-sans-3/600SemiBold/SourceSans3_600SemiBold.ttf?url'
import serif400 from '@expo-google-fonts/source-serif-4/400Regular/SourceSerif4_400Regular.ttf?url'
import serif600 from '@expo-google-fonts/source-serif-4/600SemiBold/SourceSerif4_600SemiBold.ttf?url'
import plex400 from '@expo-google-fonts/ibm-plex-sans/400Regular/IBMPlexSans_400Regular.ttf?url'
import plex600 from '@expo-google-fonts/ibm-plex-sans/600SemiBold/IBMPlexSans_600SemiBold.ttf?url'
import { COUNTRIES } from './countries'
import { showRange } from './dates'
import type { CvEntry, ResolvedCv } from './resolve'
import type { MasterCv, TemplateId } from './types'

const reg = (family: string, a: string, b: string) => Font.register({ family, fonts: [{ src: a, fontWeight: 400 }, { src: b, fontWeight: 600 }] })
reg('Sans', sans400, sans600); reg('Serif', serif400, serif600); reg('Plex', plex400, plex600)
Font.registerHyphenationCallback(w => [w])

interface Style { font: string; margin: number; lead: number; gap: number; center: boolean; rule: 'under' | 'over' | 'none'; name: number }
export const STYLES: Record<TemplateId, Style & { label: string; note: string }> = {
  plain: { label: 'Plain', note: 'Clean and quiet. Safe anywhere.', font: 'Sans', margin: 48, lead: 1.35, gap: 12, center: false, rule: 'under', name: 2.2 },
  classic: { label: 'Classic', note: 'Serif and centred. Suits formal employers.', font: 'Serif', margin: 54, lead: 1.4, gap: 13, center: true, rule: 'over', name: 2.1 },
  compact: { label: 'Compact', note: 'Fits more on the page for long careers.', font: 'Plex', margin: 38, lead: 1.25, gap: 8, center: false, rule: 'none', name: 1.8 },
}
const url = (l: string) => l.includes('@') ? `mailto:${l}` : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(l) ? `https://${l}` : ''

function Entry({ e, s, z }: { e: CvEntry; s: Style; z: number }) {
  const where = [e.entry.org, e.entry.location].filter(Boolean).join(', ')
  const small = e.entry.kind === 'certification'
  return <View style={{ marginBottom: small ? 2 : s.gap * 0.65 }}>
    <View wrap={false} style={{ flexDirection: 'row', justifyContent: 'space-between' }} minPresenceAhead={small ? 0 : 28}>
      <Text style={{ flex: 1, paddingRight: 12 }}><Text style={{ fontWeight: 600 }}>{e.entry.title || where}</Text>{e.entry.title && where ? `, ${where}` : ''}</Text>
      <Text style={{ color: '#444' }}>{showRange(e.entry.start, e.entry.end)}</Text>
    </View>
    {e.bullets.map(b => <View key={b.factId} style={{ flexDirection: 'row', marginTop: 1.5 }}>
      <Text style={{ width: z * 1.1 }}>•</Text><Text style={{ flex: 1 }}>{b.text}</Text>
    </View>)}
  </View>
}
export function CvDoc({ r, cv }: { r: ResolvedCv; cv: MasterCv }) {
  const s = STYLES[cv.template], z = cv.size, c = COUNTRIES[cv.country], a = cv.accent
  return <Document title={`${r.name} ${c.doc}`} author={r.name}>
    <Page size={c.paper} style={{ fontFamily: s.font, fontSize: z, lineHeight: s.lead, color: '#111', paddingVertical: s.margin, paddingHorizontal: s.margin }}>
      <View style={{ marginBottom: s.gap, textAlign: s.center ? 'center' : 'left' }}>
        <Text style={{ fontSize: z * s.name, fontWeight: 600, lineHeight: 1.15 }}>{r.name || 'Your name'}</Text>
        {r.headline ? <Text style={{ fontSize: z * 1.2, color: a, marginTop: 2 }}>{r.headline}</Text> : null}
        <View style={{ marginTop: 3, flexDirection: 'row', flexWrap: 'wrap', justifyContent: s.center ? 'center' : 'flex-start' }}>{r.contact.map((t, i) => <Text key={i} style={{ color: '#333' }}>{url(t) ? <Link src={url(t)} style={{ color: '#333', textDecoration: 'none' }}>{t}</Link> : t}{i < r.contact.length - 1 ? '  |  ' : ''}</Text>)}</View>
        {r.personal.length ? <Text style={{ color: '#333' }}>{r.personal.join('  |  ')}</Text> : null}
      </View>
      {r.blocks.map(b => <View key={b.id} style={{ marginBottom: s.gap * 0.7 }}>
        <Text minPresenceAhead={40} style={{ fontWeight: 600, fontSize: z * 1.15, color: a, marginBottom: 4, paddingBottom: s.rule === 'under' ? 2 : 0, paddingTop: s.rule === 'over' ? 4 : 0, borderBottomWidth: s.rule === 'under' ? 0.75 : 0, borderTopWidth: s.rule === 'over' ? 0.75 : 0, borderColor: s.rule === 'over' ? '#999' : a, textAlign: s.center ? 'center' : 'left' }}>{b.title}</Text>
        {'entries' in b ? b.entries.map(e => <Entry key={e.entry.id} e={e} s={s} z={z} />) : <Text>{'skills' in b ? b.skills.join(', ') : b.text}</Text>}
      </View>)}
    </Page>
  </Document>
}
export const makePdf = (r: ResolvedCv, cv: MasterCv) => pdf(<CvDoc r={r} cv={cv} />).toBlob()
export const fileName = (r: ResolvedCv, cv: MasterCv, company = '') => `${[r.name, company || cv.headline || cv.targetRole, COUNTRIES[cv.country].doc].filter(Boolean).join(' ').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ')}.pdf`
