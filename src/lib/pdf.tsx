import { Document, Font, Link, Page, Text, View, pdf } from '@react-pdf/renderer'
import Sans4 from '@expo-google-fonts/source-sans-3/400Regular/SourceSans3_400Regular.ttf?url'
import Sans6 from '@expo-google-fonts/source-sans-3/600SemiBold/SourceSans3_600SemiBold.ttf?url'
import Serif4 from '@expo-google-fonts/source-serif-4/400Regular/SourceSerif4_400Regular.ttf?url'
import Serif6 from '@expo-google-fonts/source-serif-4/600SemiBold/SourceSerif4_600SemiBold.ttf?url'
import Plex4 from '@expo-google-fonts/ibm-plex-sans/400Regular/IBMPlexSans_400Regular.ttf?url'
import Plex6 from '@expo-google-fonts/ibm-plex-sans/600SemiBold/IBMPlexSans_600SemiBold.ttf?url'
import Figtree4 from '@expo-google-fonts/figtree/400Regular/Figtree_400Regular.ttf?url'
import Figtree6 from '@expo-google-fonts/figtree/600SemiBold/Figtree_600SemiBold.ttf?url'
import Franklin4 from '@expo-google-fonts/libre-franklin/400Regular/LibreFranklin_400Regular.ttf?url'
import Franklin6 from '@expo-google-fonts/libre-franklin/600SemiBold/LibreFranklin_600SemiBold.ttf?url'
import Work4 from '@expo-google-fonts/work-sans/400Regular/WorkSans_400Regular.ttf?url'
import Work6 from '@expo-google-fonts/work-sans/600SemiBold/WorkSans_600SemiBold.ttf?url'
import Garamond4 from '@expo-google-fonts/eb-garamond/400Regular/EBGaramond_400Regular.ttf?url'
import Garamond6 from '@expo-google-fonts/eb-garamond/600SemiBold/EBGaramond_600SemiBold.ttf?url'
import Archivo4 from '@expo-google-fonts/archivo/400Regular/Archivo_400Regular.ttf?url'
import Archivo6 from '@expo-google-fonts/archivo/700Bold/Archivo_700Bold.ttf?url'
import Spectral4 from '@expo-google-fonts/spectral/400Regular/Spectral_400Regular.ttf?url'
import Spectral6 from '@expo-google-fonts/spectral/600SemiBold/Spectral_600SemiBold.ttf?url'
import DM4 from '@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf?url'
import DM6 from '@expo-google-fonts/dm-sans/600SemiBold/DMSans_600SemiBold.ttf?url'
import type { ReactNode } from 'react'
import { COUNTRIES } from './countries'
import { showRange } from './dates'
import type { CvBlock, CvEntry, ResolvedCv } from './resolve'
import { LOOKS, type Look } from './templates'
import type { MasterCv } from './types'

/** Only the fonts a template uses are fetched, when it is first drawn. */
const reg = (family: string, a: string, b: string, w: number) => Font.register({ family, fonts: [{ src: a, fontWeight: 400 }, { src: b, fontWeight: w }] })
reg('Sans', Sans4, Sans6, 600)
reg('Serif', Serif4, Serif6, 600)
reg('Plex', Plex4, Plex6, 600)
reg('Figtree', Figtree4, Figtree6, 600)
reg('Franklin', Franklin4, Franklin6, 600)
reg('Work', Work4, Work6, 600)
reg('Garamond', Garamond4, Garamond6, 600)
reg('Archivo', Archivo4, Archivo6, 700)
reg('Spectral', Spectral4, Spectral6, 600)
reg('DM', DM4, DM6, 600)
// Never break inside a word, and never add a hyphen where two pieces of text meet.
Font.registerHyphenationCallback(w => [{ string: w, hyphen: null }])
const url = (l: string) => l.includes('@') ? `mailto:${l}` : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(l) ? `https://${l}` : ''
const Bit = ({ t, color }: { t: string; color: string }) => url(t) ? <Link src={url(t)} style={{ color, textDecoration: 'none' }}>{t}</Link> : <>{t}</>

function Entry({ e, s, z }: { e: CvEntry; s: Look; z: number }) {
  const where = [e.entry.org, e.entry.location].filter(Boolean).join(', '), small = e.entry.kind === 'certification', dates = showRange(e.entry.start, e.entry.end)
  const lines = e.bullets.map(b => <View key={b.factId} wrap={false} style={{ flexDirection: 'row', marginTop: 1.5 }}><Text style={{ width: z * 1.1 }}>•</Text><Text style={{ flex: 1 }}>{b.text}</Text></View>)
  const inRow = s.body !== 'timeline' && s.body !== 'side' // in a column, flex: 1 would give the title no height
  const what = <Text style={inRow ? { flex: 1, paddingRight: 12 } : {}}><Text style={{ fontWeight: s.bold }}>{e.entry.title && where ? `${e.entry.title},` : e.entry.title || where}</Text>{e.entry.title && where ? ` ${where}` : ''}</Text>
  if (s.body === 'timeline') return <View style={{ flexDirection: 'row', marginBottom: small ? 2 : s.gap * 0.65 }}><Text style={{ width: z * 10.6, color: '#444' }}>{dates}</Text><View style={{ flex: 1 }}><View wrap={false} minPresenceAhead={small ? 0 : 28}>{what}</View>{lines}</View></View>
  if (s.body === 'side') return <View style={{ marginBottom: small ? 4 : s.gap * 0.65 }}><View wrap={false} minPresenceAhead={small ? 0 : 28}>{what}<Text style={{ color: '#555' }}>{dates}</Text></View>{lines}</View>
  return <View style={{ marginBottom: small ? 2 : s.gap * 0.65 }}><View wrap={false} style={{ flexDirection: 'row', justifyContent: 'space-between' }} minPresenceAhead={small ? 0 : 28}>{what}<Text style={{ color: '#444' }}>{dates}</Text></View>{lines}</View>
}
function Section({ b, s, z, a }: { b: CvBlock; s: Look; z: number; a: string }) {
  const content = 'entries' in b ? b.entries.map(e => <Entry key={e.entry.id} e={e} s={s} z={z} />) : <Text>{'skills' in b ? b.skills.join(s.body === 'side' ? '\n' : ', ') : b.text}</Text>
  const h = { fontWeight: s.bold, fontSize: z * (s.rule === 'thick' ? 1.35 : 1.15), color: a }
  if (s.body === 'margin') return <View style={{ flexDirection: 'row', borderTopWidth: 0.75, borderColor: '#bbb', paddingTop: 7, marginBottom: s.gap * 0.7 }}><Text style={{ ...h, width: '21%', paddingRight: 8 }}>{b.title}</Text><View style={{ flex: 1 }}>{content}</View></View>
  return <View style={{ marginBottom: s.gap * 0.7 }}>
    {s.rule === 'thick' && <View style={{ height: 3, backgroundColor: a, marginBottom: 5 }} />}
    <Text minPresenceAhead={40} style={{ ...h, marginBottom: 4, textAlign: s.head === 'center' ? 'center' : 'left', paddingBottom: s.rule === 'under' ? 2 : 0, paddingTop: s.rule === 'over' ? 4 : 0, borderBottomWidth: s.rule === 'under' ? 0.75 : 0, borderTopWidth: s.rule === 'over' ? 0.75 : 0, borderColor: s.rule === 'over' ? '#999' : a }}>{b.title}</Text>
    {s.rule === 'short' && <View style={{ width: 34, height: 1, backgroundColor: a, alignSelf: 'center', marginTop: -1, marginBottom: 6 }} />}
    {content}</View>
}
function Head({ r, s, z, a }: { r: ResolvedCv; s: Look; z: number; a: string }) {
  const on = s.head === 'band', fg = on ? '#ffffff' : '#111', soft = on ? '#ffffff' : '#333', c = s.head === 'center', side = s.body === 'side'
  const name = <Text style={{ fontSize: z * s.name, fontWeight: s.bold, lineHeight: 1.12, color: fg, letterSpacing: s.rule === 'thick' ? -0.6 : 0 }}>{r.name || 'Your name'}</Text>
  const line = r.headline ? <Text style={{ fontSize: z * 1.2, color: on ? '#ffffff' : a, marginTop: 2 }}>{r.headline}</Text> : null
  const contact = <View style={{ marginTop: 3, flexDirection: 'row', flexWrap: 'wrap', justifyContent: c ? 'center' : 'flex-start' }}>{r.contact.map((t, i) => <Text key={i} style={{ color: soft }}><Bit t={t} color={soft} />{i < r.contact.length - 1 ? '  |  ' : ''}</Text>)}</View>
  const personal = r.personal.length ? <Text style={{ color: soft }}>{r.personal.join('  |  ')}</Text> : null
  if (on) return <View style={{ backgroundColor: a, marginTop: -s.margin - 1, marginHorizontal: -s.margin, paddingHorizontal: s.margin, paddingTop: s.margin * 0.8 + 1, paddingBottom: s.margin * 0.55, marginBottom: s.gap * 1.4 }}>{name}{line}{contact}{personal}</View>
  if (s.head === 'split') return <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: s.gap * 1.2 }}><View style={{ flex: 1, paddingRight: 16 }}>{name}{line}</View><View style={{ maxWidth: '46%' }}>{[...r.contact, ...r.personal].map((t, i) => <Text key={i} style={{ color: soft, textAlign: 'right' }}><Bit t={t} color={soft} /></Text>)}</View></View>
  if (s.head === 'mono') { const ini = r.name.split(/\s+/).filter(Boolean).map(w => w[0]).filter((_, i, x) => !i || i === x.length - 1).join('').toUpperCase()
    return <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: s.gap * 1.2 }}>{ini ? <View style={{ width: z * 5, height: z * 5, borderRadius: z * 2.5, borderWidth: 1.25, borderColor: a, marginRight: 16, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: z * 1.9, color: a, lineHeight: 1.1 }}>{ini}</Text></View> : null}<View style={{ flex: 1 }}>{name}{line}{contact}{personal}</View></View> }
  return <View style={{ marginBottom: s.gap, textAlign: c ? 'center' : 'left' }}>{name}{line}{side ? null : contact}{side ? null : personal}</View>
}
export function CvDoc({ r, cv }: { r: ResolvedCv; cv: MasterCv }) {
  const s = LOOKS[cv.template] ?? LOOKS.plain, z = cv.size * (s.font === 'Garamond' ? 1.1 : 1), c = COUNTRIES[cv.country], a = cv.accent
  const page = (kids: ReactNode) => <Document title={`${r.name} ${c.doc}`} author={r.name}><Page size={c.paper} style={{ fontFamily: s.font, fontSize: z, lineHeight: s.lead, color: '#111', paddingVertical: s.margin, paddingHorizontal: s.margin }}>{kids}</Page></Document>
  const sec = (b: CvBlock) => <Section key={b.id} b={b} s={s} z={z} a={a} />
  if (s.body !== 'side') return page(<><Head r={r} s={s} z={z} a={a} />{r.blocks.map(sec)}</>)
  const right = new Set(['skills', 'education', 'certification', 'languages'])
  return page(<><View fixed style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: '35.5%', backgroundColor: '#f0f2f5' }} />
    <View style={{ flexDirection: 'row' }}><View style={{ width: '63%', paddingRight: 8 }}><Head r={r} s={s} z={z} a={a} />{r.blocks.filter(b => !right.has(b.id)).map(sec)}</View>
      <View style={{ width: '37%', paddingLeft: 34 }}><View style={{ marginBottom: s.gap }}><Text style={{ fontWeight: s.bold, fontSize: z * 1.15, color: a, marginBottom: 4 }}>Contact</Text>{[...r.contact, ...r.personal].map((t, i) => <Text key={i} style={{ fontSize: z * 0.94 }}><Bit t={t} color="#111" /></Text>)}</View>{r.blocks.filter(b => right.has(b.id)).map(sec)}</View></View></>)
}
export const makePdf = (r: ResolvedCv, cv: MasterCv) => pdf(<CvDoc r={r} cv={cv} />).toBlob()
export const fileName = (r: ResolvedCv, cv: MasterCv, company = '') => `${[r.name, company || cv.headline || cv.targetRole, COUNTRIES[cv.country].doc].filter(Boolean).join(' ').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ')}.pdf`
