import { resolve } from './resolve'
import type { Job, Known, Stage, Workspace } from './types'

/** The same six stages Kith's Job hunt board uses, in the same order. */
export const STAGES: Stage[] = ['saved', 'applied', 'screening', 'interview', 'offer', 'closed']
export const STAGE: Record<Stage, string> = { saved: 'Saved', applied: 'Applied', screening: 'Screening', interview: 'Interview', offer: 'Offer', closed: 'Closed' }

const pad = (n: number) => String(n).padStart(2, '0')
/** A calendar day in the person's own time zone. */
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const plusDays = (n: number, from = new Date()) => dayOf(new Date(from.getFullYear(), from.getMonth(), from.getDate() + n))
export const daysSince = (iso: string, now = new Date()) => { const a = new Date(iso); return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5) }
export const ago = (iso: string, now = new Date()) => { const n = daysSince(iso, now); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago` }
export const since = (j: Job) => j.log.findLast(l => l.stage === j.stage)?.at ?? j.createdAt

/** Moves a job on. Applying keeps a copy of what was sent and sets a reminder a week out; closing clears it. */
export function move(ws: Workspace, j: Job, stage: Stage, now = new Date()): Job {
  if (stage === j.stage) return j
  const at = now.toISOString(), n: Job = { ...j, stage, log: [...j.log, { stage, at }] }
  if (stage === 'applied') {
    if (!n.sent && n.cv.entries.length) n.sent = { at, r: resolve(ws, n.cv), cv: structuredClone(n.cv), letter: n.letter }
    if (!n.followUp) n.followUp = plusDays(7, now)
  }
  if (stage === 'closed') n.followUp = ''
  return n
}
export const due = (jobs: Job[], today = dayOf()) => jobs.filter(j => j.followUp && j.followUp <= today && j.stage !== 'closed').sort((a, b) => a.followUp.localeCompare(b.followUp))

// ---- saving from elsewhere
export interface Draft { title: string; company: string; url: string; ad: string; place: string; stack: string[] }
const cut = (v: unknown, n: number) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n) : ''
export const safeUrl = (v: unknown) => { const s = cut(v, 2000); return /^https?:\/\//i.test(s) ? s : '' }
/** Anything can link to vouch, so what arrives is only ever a draft for the person to check. */
export function readDraft(raw: string): Draft | null {
  try {
    const d = JSON.parse(decodeURIComponent(raw)); if (!d || typeof d !== 'object') return null
    const out = { title: cut(d.title, 200), company: cut(d.company, 120), url: safeUrl(d.url), ad: cut(d.ad, 20000), place: cut(d.place, 160), stack: (Array.isArray(d.stack) ? d.stack : []).map((s: unknown) => cut(s, 40)).filter(Boolean).slice(0, 12) }
    return out.title || out.url || out.ad ? out : null
  } catch { return null }
}
/** What Android's share menu sends: usually a title, and a link somewhere in the text. */
export function fromShare(q: URLSearchParams): Draft | null {
  const text = q.get('text') ?? '', url = safeUrl(q.get('url')) || safeUrl(text.match(/https?:\/\/\S+/)?.[0])
  const rest = text.replace(/https?:\/\/\S+/g, '').trim(), title = cut(q.get('title'), 200) || cut(rest.split('\n')[0], 200)
  return url || title ? { title, company: '', url, ad: rest.length > 200 ? cut(rest, 20000) : '', place: '', stack: [] } : null
}
/** Runs on the job page itself when tapped. It reads the page's own job data if there is any, else the selected or visible text. */
export function bookmarklet(base: string): string {
  const f = `(function(){var j=null,q=document.querySelectorAll('script[type="application/ld+json"]');function w(x){if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(w);return}var t=x['@type'];if(t==='JobPosting'||(Array.isArray(t)&&t.indexOf('JobPosting')>=0))j=j||x;if(x['@graph'])w(x['@graph'])}for(var i=0;i<q.length;i++){try{w(JSON.parse(q[i].textContent))}catch(e){}}function p(h){try{var d=new DOMParser().parseFromString(String(h||'').replace(/<(br|\\/p|\\/li|\\/h\\d|\\/div)[^>]*>/gi,'$&\\n').replace(/<li[^>]*>/gi,'$&- '),'text/html');return d.body.textContent}catch(e){return ''}}var s=String(getSelection()||''),m=document.querySelector('main,[role=main],article')||document.body,o=j&&j.hiringOrganization,l=j&&(Array.isArray(j.jobLocation)?j.jobLocation[0]:j.jobLocation),a=l&&l.address,h=document.querySelector('h1');var d={title:(j&&j.title)||(h&&h.innerText)||document.title,company:o?(o.name||(typeof o==='string'?o:'')):'',place:a?[a.addressLocality,a.addressRegion].filter(Boolean).join(', '):'',url:location.href,ad:(s.length>200?s:(j&&p(j.description))||m.innerText||'').slice(0,12000)};window.open(${JSON.stringify(base)}+'#/save/'+encodeURIComponent(JSON.stringify(d)),'_blank')})()`
  return 'javascript:' + encodeURIComponent(f)
}

// ---- Kith
const slug = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, '')
/** Records for Kith's Restore box. Ids stay the same each time, so pasting again updates cards instead of doubling them. */
export function toKith(jobs: Job[], score: (j: Job) => number | null, now = new Date()): { json: string; people: string[] } {
  const board = 'vouch-jobs', out: object[] = [{ id: board, kind: 'board', name: 'Job hunt (vouch)', stages: STAGES.map(s => STAGE[s]), created: dayOf(now) }], people: string[] = []
  for (const j of jobs) {
    const cid = j.contact.name ? 'vouch-p-' + slug(j.id) : '', n = score(j)
    // A person is sent once. After that Kith's own notes about them win.
    if (cid && !j.inKith) { people.push(j.id); out.push({ id: cid, kind: 'contact', name: j.contact.name, role: j.contact.role, company: j.company, email: j.contact.email, phone: '', tags: ['Job hunt'], cadence: 0, last: '', created: dayOf(now) }) }
    out.push({ id: 'vouch-j-' + slug(j.id), kind: 'card', board, stage: STAGES.indexOf(j.stage), title: [j.title, j.company].filter(Boolean).join(', '), cid, value: n === null ? '' : `Match ${n}`, note: [j.followUp && `Follow up ${j.followUp}`, j.sent && `CV sent ${dayOf(new Date(j.sent.at))}`, j.notes, j.url].filter(Boolean).join('. ').slice(0, 600), created: j.createdAt.slice(0, 10) })
  }
  return { json: JSON.stringify(out), people }
}
/** What Kith's "Send to vouch" link carries: cards that moved, and who is known at the companies on the board. */
export function readKith(raw: string): { moves: { id: string; stage: Stage }[]; people: Known[] } | null {
  try {
    const d = JSON.parse(decodeURIComponent(raw)); if (!d || typeof d !== 'object') return null
    const arr = (x: unknown): any[] => Array.isArray(x) ? x : []
    return { moves: arr(d.moves).filter(m => typeof m?.id === 'string' && STAGES.includes(m.stage)).slice(0, 500).map(m => ({ id: slug(m.id), stage: m.stage })),
      people: arr(d.people).filter(p => typeof p?.name === 'string' && typeof p.company === 'string' && p.name.trim() && p.company.trim()).slice(0, 500).map(p => ({ name: cut(p.name, 80), role: cut(p.role, 80), company: cut(p.company, 80) })) }
  } catch { return null }
}
const firm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(pvt|private|ltd|limited|inc|llc|llp|plc|gmbh|corp|corporation|company|co|group|technologies|india)\b/g, ' ').replace(/\s+/g, ' ').trim()
export function knownAt(known: Known[], company: string): Known[] { const f = firm(company); return f.length < 2 ? [] : known.filter(k => { const g = firm(k.company); return g === f || (g.length > 3 && f.startsWith(g + ' ')) || (f.length > 3 && g.startsWith(f + ' ')) }) }
