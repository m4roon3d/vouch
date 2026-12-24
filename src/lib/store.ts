import { useSyncExternalStore } from 'react'
import * as drive from './drive'
import { DEFAULT_SECTIONS, emptyProfile, emptyWorkspace, uid, type Job, type Known, type MasterCv, type Stage, type Workspace } from './types'
import { STAGES } from './tracker'
import { LOOKS } from './templates'
import { restamp } from './match'

/** Everything is saved on this device first. Google Drive, when connected, is a second copy that other devices can open. */
export interface Person { id: string; name: string }
/** Links a profile to its file. `seen` is the checksum of the last version both sides agreed on; `dirty` means this device has newer changes. */
export interface Link { fileId: string; email: string; seen: string; dirty: boolean }
export type Sync = 'none' | 'saved' | 'saving' | 'signin' | 'offline' | 'conflict' | 'gone'
export interface State { people: Person[]; active: string; ws: Workspace; blocked: boolean; link: Link | null; sync: Sync; problem: string }

const K = { people: 'vouch:people', active: 'vouch:active', old: 'vouch:ws', ws: (id: string) => `vouch:ws:${id}`, link: (id: string) => `vouch:drive:${id}` }
const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
const drop = (k: string) => { try { localStorage.removeItem(k) } catch { /* storage is off */ } }

const arr = <T,>(v: unknown) => (Array.isArray(v) ? v : []) as T[]
const str = (v: unknown) => typeof v === 'string' ? v : ''
const readCv = (m: MasterCv): MasterCv => ({ ...m, name: str(m.name), targetRole: str(m.targetRole), headline: str(m.headline), summary: str(m.summary), skills: arr<string>(m.skills), ads: arr<string>(m.ads), template: m.template in LOOKS ? m.template : 'plain', sections: m.sections?.length ? m.sections : [...DEFAULT_SECTIONS], entries: arr<MasterCv['entries'][0]>(m.entries).map(e => ({ entryId: e.entryId, bullets: arr(e.bullets) })) })
/** Accepts only something shaped like a workspace, and fills in fields that newer versions added. */
export function readWorkspace(x: unknown): Workspace | null {
  const w = x as Workspace
  if (!w || typeof w !== 'object' || w.version !== 1 || !Array.isArray(w.entries) || !Array.isArray(w.masters)) return null
  try {
    return restamp({
      version: 1, profile: { ...emptyProfile(), ...w.profile, links: arr<string>(w.profile?.links).map(String) },
      skills: arr<string>(w.skills).map(String),
      entries: w.entries.map(e => ({ ...e, title: str(e.title), org: str(e.org), location: str(e.location), start: str(e.start), end: str(e.end), facts: (e.facts ?? []).map(f => ({ id: String(f.id), text: str(f.text), proof: str(f.proof), ...(arr<string>(f.also).length ? { also: arr<string>(f.also).map(String) } : {}) })) })),
      masters: w.masters.map(readCv),
      jobs: arr<Job>(w.jobs).map(j => ({ ...j, title: str(j.title), company: str(j.company), url: str(j.url), ad: str(j.ad), needs: arr(j.needs), changes: arr(j.changes), letter: str(j.letter), masterStamp: str(j.masterStamp), cv: readCv(j.cv), ...track(j), prep: arr<NonNullable<Job['prep']>[0]>(j.prep).map(a => ({ ...a, q: str(a.q), why: str(a.why), answer: str(a.answer) })) })),
      known: arr<Known>(w.known).map(k => ({ name: str(k.name), role: str(k.role), company: str(k.company) })),
      lacks: arr<string>(w.lacks).map(String),
    })
  } catch { return null }
}
/** Jobs saved before the tracker existed get a stage from whether they were marked as sent. */
function track(j: Job): Pick<Job, 'stage' | 'log' | 'followUp' | 'notes' | 'place' | 'contact'> {
  const stage: Stage = (STAGES as string[]).includes(j.stage) ? j.stage : j.sent ? 'applied' : 'saved'
  const log = arr<Job['log'][0]>(j.log)
  return { stage, log: log.length ? log : [{ stage: 'saved', at: str(j.createdAt) }, ...(j.sent ? [{ stage: 'applied' as Stage, at: str(j.sent.at) }] : [])], followUp: str(j.followUp), notes: str(j.notes), place: str(j.place), contact: { name: str(j.contact?.name), role: str(j.contact?.role), email: str(j.contact?.email) } }
}
export const hasContent = (w: Workspace | null) => !!w && (w.entries.length > 0 || w.masters.length > 0 || w.jobs.length > 0)

let st: State = { people: [], active: '', ws: emptyWorkspace(), blocked: false, link: null, sync: 'none', problem: '' }
const subs = new Set<() => void>()
const set = (p: Partial<State>) => { st = { ...st, ...p }; subs.forEach(f => f()) }
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => st)
export const getWs = () => st.ws
export const getState = () => st
export const personName = (p: Person | undefined) => p?.name || (p?.id === st.active ? st.ws.profile.name : readWorkspace(read(K.ws(p?.id ?? '')))?.profile.name) || 'Me'

function open(id: string) {
  clearTimeout(timer)
  const link = read(K.link(id)) as Link | null
  set({ active: id, ws: readWorkspace(read(K.ws(id))) ?? emptyWorkspace(), link, problem: '', sync: !link ? 'none' : drive.tokenFor(link.email) ? 'saving' : 'signin' })
  if (link && drive.CLIENT_ID) { void drive.prepare().catch(() => {}); if (drive.tokenFor(link.email)) void syncNow() }
}
export function start() {
  let people = arr<Person>(read(K.people)).filter(p => p && typeof p.id === 'string').map(p => ({ id: p.id, name: str(p.name) }))
  if (!people.length) {
    // The first version kept one unnamed workspace. It becomes the first profile, and the old copy is left in place.
    people = [{ id: uid(), name: '' }]
    const old = read(K.old), ok = old === null || write(K.ws(people[0].id), old)
    if (!ok || !write(K.people, people)) set({ blocked: true })
  }
  const a = read(K.active)
  set({ people }); open(people.some(p => p.id === a) ? a : people[0].id)
}
if (typeof addEventListener === 'function') {
  addEventListener('storage', e => { // another tab saved
    if (e.key === K.ws(st.active)) { const w = readWorkspace(read(K.ws(st.active))); if (w) set({ ws: w, link: read(K.link(st.active)) }) }
    if (e.key === K.people) set({ people: arr<Person>(read(K.people)) })
  })
  addEventListener('online', () => { if (st.link) void syncNow() })
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st.link && Date.now() - lastSync > 60000) void syncNow() })
}

// ---- profiles
export function switchTo(id: string) { if (id === st.active || !st.people.some(p => p.id === id)) return; write(K.active, id); open(id) }
export function addPerson(name: string, ws?: Workspace, link?: Link): string {
  const p = { id: uid(), name: name.trim().slice(0, 40) }, people = [...st.people, p]
  if (ws) write(K.ws(p.id), ws)
  if (link) write(K.link(p.id), link)
  write(K.people, people); write(K.active, p.id); set({ people }); open(p.id); return p.id
}
export function rename(id: string, name: string) { const people = st.people.map(p => p.id === id ? { ...p, name: name.slice(0, 40) } : p); write(K.people, people); set({ people }) }
/** Removes a profile from this device. Its Google Drive file, if there is one, stays. */
export function removePerson(id: string) {
  const people = st.people.filter(p => p.id !== id); drop(K.ws(id)); drop(K.link(id))
  if (!people.length) { drop(K.old); people.push({ id: uid(), name: '' }) }
  write(K.people, people); set({ people }); if (id === st.active) { write(K.active, people[0].id); open(people[0].id) }
}

// ---- saving
let timer: ReturnType<typeof setTimeout> | undefined, busy: Promise<void> | null = null, lastSync = 0
const setLink = (id: string, link: Link | null) => { if (link) write(K.link(id), link); else drop(K.link(id)); if (id === st.active) set({ link }) }
export function update(fn: (w: Workspace) => Workspace) {
  const ws = fn(st.ws); if (ws === st.ws) return
  const blocked = !write(K.ws(st.active), ws); set({ ws, blocked })
  if (!st.link) return
  if (!st.link.dirty) setLink(st.active, { ...st.link, dirty: true })
  if (st.sync === 'conflict' || st.sync === 'gone') return
  if (!drive.tokenFor(st.link.email)) { set({ sync: 'signin' }); return }
  set({ sync: 'saving' }); clearTimeout(timer); timer = setTimeout(() => void syncNow(), 1500)
}
const trouble = (e: unknown) => {
  const d = e instanceof drive.DriveError ? e : null
  if (d?.kind === 'signin') set({ sync: 'signin', problem: '' })
  else if (d?.kind === 'gone') set({ sync: 'gone', problem: d.message })
  else set({ sync: 'offline', problem: d?.message ?? 'Google Drive couldn\'t be updated.' })
}
/** Brings this device and Drive into step: takes newer changes from Drive, or sends ours, and stops to ask when both changed. */
export function syncNow(): Promise<void> {
  if (busy) return busy.then(() => st.link?.dirty && st.sync === 'saving' ? syncNow() : undefined)
  const id = st.active, link = st.link
  if (!link || st.sync === 'conflict') return Promise.resolve()
  if (!drive.tokenFor(link.email)) { set({ sync: 'signin' }); return Promise.resolve() }
  return busy = (async () => {
    try {
      const f = await drive.info(link.fileId)
      if (st.active !== id || !st.link) return
      const theirs = !!f.md5Checksum && f.md5Checksum !== link.seen
      if (theirs && st.link.dirty) { set({ sync: 'conflict' }); return }
      if (theirs) {
        const w = readWorkspace(await drive.download(link.fileId))
        if (st.active !== id) return
        if (!w) { set({ sync: 'offline', problem: 'The file in Google Drive can\'t be read. Nothing here was changed.' }); return }
        if (st.link.dirty) { set({ sync: 'conflict' }); return }
        write(K.ws(id), w); set({ ws: w }); setLink(id, { ...st.link, seen: f.md5Checksum! })
      } else if (st.link.dirty) {
        const sent = JSON.stringify(st.ws), g = await drive.overwrite(link.fileId, sent)
        const l = { ...link, seen: g.md5Checksum ?? '', dirty: JSON.stringify(st.active === id ? st.ws : read(K.ws(id))) !== sent }
        setLink(id, l)
      }
      if (st.active === id) { set({ sync: st.link?.dirty ? 'saving' : 'saved', problem: '' }); if (st.link?.dirty) { clearTimeout(timer); timer = setTimeout(() => void syncNow(), 1500) } }
    } catch (e) { if (st.active === id) { trouble(e); if (st.sync === 'offline') { clearTimeout(timer); timer = setTimeout(() => void syncNow(), 15000) } } }
    finally { busy = null; lastSync = Date.now() }
  })()
}
/** Both this device and Drive changed. Whichever is set aside is kept as its own profile, so nothing is lost. */
export async function settle(keep: 'mine' | 'theirs') {
  const link = st.link, id = st.active; if (!link) return
  try {
    const f = await drive.info(link.fileId), w = readWorkspace(await drive.download(link.fileId))
    if (!w || st.active !== id) return
    const aside = keep === 'mine' ? w : st.ws, spare = { id: uid(), name: `${personName(st.people.find(p => p.id === id))} (other version)`.slice(0, 40) }
    if (!write(K.ws(spare.id), aside)) { set({ problem: 'There\'s no room on this device to keep both versions. Download a backup in Settings first.' }); return }
    const people = [...st.people, spare]; write(K.people, people); set({ people })
    if (keep === 'theirs') { write(K.ws(id), w); set({ ws: w }) }
    setLink(id, { ...link, seen: f.md5Checksum ?? '', dirty: keep === 'mine' }); set({ sync: 'saving' }); await syncNow()
  } catch (e) { trouble(e); if (st.sync !== 'gone') set({ sync: 'conflict' }) }
}
const fileFor = (ws: Workspace) => `vouch - ${(personName(st.people.find(p => p.id === st.active)) || ws.profile.name).replace(/[\\/:*?"<>|]/g, '')}.json`
/** Starts keeping the open profile in Drive. Call from a tap. */
export async function linkDrive() {
  const id = st.active, t = await drive.connect(), body = st.ws
  const f = await drive.create(fileFor(body), JSON.stringify(body))
  if (st.active !== id) return
  setLink(id, { fileId: f.id, email: t.email, seen: f.md5Checksum ?? '', dirty: st.ws !== body }); set({ sync: 'saved', problem: '' }); if (st.link?.dirty) void syncNow()
}
export async function resume() {
  const l = st.link; if (!l) return
  const t = await drive.connect(l.email)
  if (t.email !== l.email) { throw new drive.DriveError('signin', `This profile is kept in ${l.email}. You signed in as ${t.email}.`) }
  set({ sync: 'saving', problem: '' }); await syncNow()
}
export function unlink() { setLink(st.active, null); set({ sync: 'none', problem: '' }); drive.forget() }
/** Saves to a new file after the old one was deleted. */
export async function relink() { setLink(st.active, null); set({ sync: 'none' }); await linkDrive() }
export async function findFiles() { const t = await drive.connect(); return { email: t.email, files: (await drive.list()).filter(f => !st.people.some(p => (read(K.link(p.id)) as Link | null)?.fileId === f.id)) } }
export async function openFile(f: drive.DriveFile, email: string) {
  const ws = readWorkspace(await drive.download(f.id)); if (!ws) throw new drive.DriveError('net', 'That file isn\'t a vouch profile.')
  const now = await drive.info(f.id), only = st.people.length === 1 && !hasContent(st.ws) ? st.people[0].id : ''
  addPerson(f.name.replace(/^vouch - |\.json$/g, ''), ws, { fileId: f.id, email, seen: now.md5Checksum ?? '', dirty: false })
  if (only) removePerson(only)
}
