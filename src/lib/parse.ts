import { RANGE, SINGLE, toMonth } from './dates'
import { findSkills } from './skills'
import { emptyProfile, uid, type Entry, type EntryKind, type Profile } from './types'

export interface Parsed { profile: Profile; entries: Entry[]; skills: string[]; summary: string; warnings: string[] }

type Sec = 'summary' | 'skills' | 'languages' | 'other' | EntryKind
const HEADS: [RegExp, Sec][] = [
  [/^(professional |career |executive |personal )?(summary|profile|statement|objective|overview)( summary)?$|^about( me)?$/, 'summary'],
  [/^(professional |work |employment |career |relevant )?(experience|history|employment)( history| summary| details)?$|^employment$|^work$|^berufserfahrung$/, 'work'],
  [/^((key|personal|selected|side|academic|major|notable|recent) )?projects?( experience| details)?$/, 'project'],
  [/^(education|academics?|academic (background|qualifications?|details)|qualifications?|education(al)? (and|&) (training|qualifications?|certifications?)|educational (qualifications?|background|details)|ausbildung)$/, 'education'],
  [/^(professional )?(certifications?|certificates?|licen[cs]es?|courses|training)(( and | & |, ?)(certifications?|certificates?|licen[cs]es?|courses|training))*$/, 'certification'],
  [/^(key |core |technical |professional |it |relevant )?(skills?|competenc(y|ies)|technolog(y|ies)|tech stack|expertise|tools)(( set| summary)|( and | & |, ?)(tools|technologies|expertise|competencies|skills))*$|^areas of expertise$/, 'skills'],
  [/^languages?( known| skills)?$|^sprachkenntnisse$/, 'languages'],
  [/^(interests|hobbies|references|referees|awards|achievements|key achievements|publications|declaration|personal (details|information|data)|volunteering|volunteer experience|honou?rs|honou?rs (and|&) awards|activities)$/, 'other'],
]
const BUL = /^\s*(?:[•●▪■◦○‣⁃∙·*➢➤✓✔❖o]|[-–—](?=\s)|\uf0b7|\uf0a7|\d{1,2}[.)](?=\s))\s*/
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/
const PHONE = /(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?){2,4}\d{2,5}/
const LINK = /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/[\w%-]+|github\.com\/[\w-]+|[\w-]+\.github\.io[\w/.-]*|[\w-]+\.(?:dev|io|me|in|com|net|org|co)(?:\/[\w./-]*)?)/gi
const ROLE = /\b(engineer|developer|architect|analyst|manager|lead|head|director|consultant|scientist|specialist|officer|executive|administrator|coordinator|assistant|associate|intern|trainee|designer|teacher|lecturer|accountant|auditor|nurse|supervisor|president|vp|founder|owner|tester|programmer|recruiter|partner|representative|writer|editor|advisor|adviser|technician)\b/i

function head(line: string): Sec | null {
  const t = line.trim().replace(/[:：]\s*$/, '').replace(/^[^\p{L}]+|[^\p{L})]+$/gu, '').toLowerCase()
    .replace(/\s+/g, ' ')
  if (!t || t.length > 45) return null
  // "S K I L L S" style letter-spacing
  const tight = /^(?:\p{L} )+\p{L}$/u.test(t) ? t.replace(/ /g, '') : t
  for (const [re, s] of HEADS) if (re.test(tight)) return s
  return null
}
const clean = (s: string) => s.replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').replace(/[ \t]+/g, ' ').trim()
const strip = (s: string) => clean(s).replace(/^[\s,|–—·•-]+|[\s,|–—·•-]+$/g, '')

function heading(lines: string[], kind: EntryKind): Entry {
  let start = '', end = ''
  const parts: string[] = []
  for (const l of lines) {
    let t = l
    const r = t.match(RANGE)
    if (r && !start) { start = toMonth(r[1]); end = toMonth(r[2]); t = t.replace(r[0], ' | ') }
    else if (!start && kind !== 'work') {
      const s = t.match(SINGLE); if (s) { end = toMonth(s[1]); t = t.slice(0, s.index) }
    }
    for (const p of t.split(/\s*[|·•]\s*|\s{3,}|\t|\s+[–—-]\s+/)) { const c = strip(p); if (c) parts.push(c) }
  }
  let title = '', org = '', location = ''
  if (kind === 'work') {
    // "Data Engineer at Acme" and "Data Engineer, Acme, Pune"
    const flat = parts.flatMap(p => { const m = p.match(/^(.*?)\s+(?:at|@)\s+(.+)$/); return m && ROLE.test(m[1]) ? [m[1], m[2]] : [p] })
      .flatMap((p, _i, a) => a.length < 2 && p.includes(',') ? p.split(/,\s*/) : [p])
    const i = flat.findIndex(p => ROLE.test(p))
    title = flat[i < 0 ? 0 : i] ?? ''
    const rest = flat.filter((_, k) => k !== (i < 0 ? 0 : i))
    org = rest[0] ?? ''; location = rest.slice(1).join(', ')
  } else { title = parts[0] ?? ''; org = parts[1] ?? ''; location = parts.slice(2).join(', ') }
  return { id: uid(), kind, title, org, location, start, end, facts: [] }
}

function entriesOf(lines: string[], kind: EntryKind): Entry[] {
  const out: Entry[] = []
  if (kind === 'certification') {
    for (const l of lines) { const t = strip(l.replace(BUL, '')); if (t) out.push(heading([t], kind)) }
    return out
  }
  const isBul = (l: string) => BUL.test(l)
  const dated = (l: string) => RANGE.test(l) || (kind !== 'work' && SINGLE.test(l) && l.length < 110)
  const anyBul = lines.some(isBul)
  let hd: string[] = [], cur: Entry | null = null
  const open = () => { if (hd.length) { cur = heading(hd, kind); out.push(cur); hd = [] } }
  const add = (t: string) => { if (!cur) { cur = heading([], kind); out.push(cur) } cur.facts.push({ id: uid(), text: t, proof: '' }) }
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (isBul(l)) { open(); const t = clean(l.replace(BUL, '')); if (t) add(t); continue }
    if (dated(l)) {
      // Heading lines above a dated line belong to it, unless they already hold a date.
      if (hd.some(dated)) open()
      hd.push(l); cur = null
      continue
    }
    if (hd.length && hd.some(dated)) {
      const short = l.length < 80 && !/[.;]$/.test(l)
      const nextBul = lines[i + 1] !== undefined && isBul(lines[i + 1])
      if (short && hd.length < 3 && (nextBul || !anyBul || (lines[i + 1] && !dated(lines[i + 1]) && hd.length < 2))) { hd.push(l); continue }
      open(); add(l); continue
    }
    const c = cur as Entry | null
    if (c && c.facts.length) {
      const last = c.facts[c.facts.length - 1]
      // Is a new dated heading coming in the next two lines? Then this is its first line.
      const soon = [1, 2].some(k => lines[i + k] !== undefined && !isBul(lines[i + k]) && dated(lines[i + k]) && !lines.slice(i + 1, i + k).some(isBul))
      const wraps = /^[a-z(&%,]/.test(l) || (!/[.!?]$/.test(last.text) && last.text.length > 55)
      if (soon && (!wraps || (l.length < 70 && !/^[a-z]/.test(l) && !/[.]$/.test(l)))) { hd.push(l); continue }
      if (wraps) { last.text += (last.text.endsWith('-') ? '' : ' ') + l; continue }
      if (anyBul && kind !== 'work' && l.length < 90 && !/[.]$/.test(l)) { hd.push(l); continue }
      add(l); continue
    }
    hd.push(l)
    if (hd.length === 1 && kind === 'project' && lines[i + 1] && !dated(lines[i + 1])) open()
  }
  open()
  return out.filter(e => e.title || e.org || e.facts.length)
}

export function parseCv(raw: string): Parsed {
  const lines = raw.replace(/\r/g, '').split('\n').map(l => l.replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').trimEnd()).filter(l => l.trim())
  const secs: { s: Sec | 'top'; lines: string[] }[] = [{ s: 'top', lines: [] }]
  for (const l of lines) {
    const h = head(l)
    if (h) { secs.push({ s: h, lines: [] }); continue }
    // "Skills: SQL, Python" on one line
    const m = l.match(/^([\p{L} &]{3,30}):\s+(.+)$/u), mh = m && secs[secs.length - 1].s !== 'skills' ? head(m[1]) : null
    if (m && (mh === 'skills' || mh === 'languages')) { const back = secs[secs.length - 1].s; secs.push({ s: mh, lines: [m[2]] }, { s: back, lines: [] }); continue }
    secs[secs.length - 1].lines.push(l.trim())
  }
  const get = (s: Sec | 'top') => secs.filter(x => x.s === s).flatMap(x => x.lines)
  const profile = emptyProfile()
  const top = get('top')
  const all = lines.join('\n')
  profile.email = all.match(EMAIL)?.[0] ?? ''
  const noMail = top.map(l => l.replace(new RegExp(EMAIL, 'g'), ' '))
  profile.links = [...new Set(noMail.join('\n').match(LINK) ?? [])].map(l => l.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')).slice(0, 4)
  const ph = noMail.join('\n').replace(LINK, ' ').match(PHONE)?.[0].trim() ?? ''
  profile.phone = ph.replace(/\D/g, '').length >= 8 ? ph : ''
  const nameLine = noMail.map(l => strip(l.replace(LINK, ' ').replace(PHONE, ' ').split(/[|•·]/)[0])).find(l => /^[\p{L}][\p{L}.'’ -]{1,45}$/u.test(l) && !/^(resume|résumé|cv|curriculum vitae|lebenslauf)$/i.test(l))
  profile.name = nameLine ? (nameLine === nameLine.toUpperCase() ? nameLine.toLowerCase().replace(/(^|[\s.'-])\p{L}/gu, c => c.toUpperCase()) : nameLine) : ''
  for (const l of noMail) for (const p of l.replace(LINK, ' ').replace(profile.phone || '\u0000', ' ').split(/\s*[|•·]\s*|\s{3,}/)) {
    const c = strip(p.replace(/^(address|location|city)\s*:\s*/i, ''))
    if (!profile.location && /^[\p{L} .'-]{2,30},\s*[\p{L} .'-]{2,30}(,\s*[\p{L} .'-]{2,30})?$/u.test(c) && !ROLE.test(c)) profile.location = c
  }
  profile.languages = get('languages').map(l => strip(l.replace(BUL, ''))).join(', ')
  profile.notice = strip(all.match(/notice period\s*[:-]\s*([^\n|•·]{2,40})/i)?.[1] ?? '')
  const entries = (['work', 'project', 'education', 'certification'] as EntryKind[]).flatMap(k => entriesOf(get(k), k))
  const listed = get('skills').flatMap(l => l.replace(BUL, '').replace(/^[\p{L} &/]{2,40}:\s*/u, '').split(/\s*[,;|•·●]\s*|\s{3,}/)).map(s => strip(s).replace(/[.]$/, '')).filter(s => s.length > 1 && s.length < 40)
  const lower = new Set<string>()
  const skills = [...listed, ...(listed.length ? [] : findSkills(all))].filter(s => !lower.has(s.toLowerCase()) && lower.add(s.toLowerCase()))
  const summary = get('summary').map(l => strip(l.replace(BUL, ''))).join(' ')
  const warnings: string[] = []
  if (!entries.some(e => e.kind === 'work')) warnings.push('No jobs were found. Check that the file has a heading such as "Experience".')
  const undated = entries.filter(e => e.kind === 'work' && !e.start).length
  if (undated) warnings.push(`${undated === 1 ? 'One job has' : undated + ' jobs have'} no dates.`)
  if (!profile.email) warnings.push('No email address was found.')
  return { profile, entries, skills, summary, warnings }
}
