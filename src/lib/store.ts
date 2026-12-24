import { createClient, type Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { DEFAULT_SECTIONS, emptyProfile, emptyWorkspace, type Workspace } from './types'

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_KEY
export const sb = URL_ && KEY ? createClient(URL_, KEY, { auth: { flowType: 'pkce' } }) : null

export type Saving = 'saved' | 'saving' | 'offline' | 'conflict' | 'blocked'
export interface State { phase: 'loading' | 'signin' | 'denied' | 'error' | 'ready'; email: string; ws: Workspace; saving: Saving; offerLocal: boolean }
let st: State = { phase: 'loading', email: '', ws: emptyWorkspace(), saving: 'saved', offerLocal: false }
const subs = new Set<() => void>()
const set = (p: Partial<State>) => { st = { ...st, ...p }; subs.forEach(f => f()) }
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => st)
export const getWs = () => st.ws

const LOCAL = 'vouch:ws'
const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
const drop = (k: string) => { try { localStorage.removeItem(k) } catch { /* storage is off */ } }

/** Accepts only something shaped like a workspace, and fills in fields that newer versions added. */
export function readWorkspace(x: unknown): Workspace | null {
  const w = x as Workspace
  if (!w || typeof w !== 'object' || w.version !== 1 || !Array.isArray(w.entries) || !Array.isArray(w.masters)) return null
  const str = (v: unknown) => typeof v === 'string' ? v : ''
  try {
    return {
      version: 1, profile: { ...emptyProfile(), ...w.profile, links: Array.isArray(w.profile?.links) ? w.profile.links.map(String) : [] },
      skills: Array.isArray(w.skills) ? w.skills.map(String) : [],
      entries: w.entries.map(e => ({ ...e, title: str(e.title), org: str(e.org), location: str(e.location), start: str(e.start), end: str(e.end), facts: (e.facts ?? []).map(f => ({ id: String(f.id), text: str(f.text), proof: str(f.proof) })) })),
      masters: w.masters.map(m => ({ ...m, headline: str(m.headline), summary: str(m.summary), skills: m.skills ?? [], ads: m.ads ?? [], sections: m.sections?.length ? m.sections : [...DEFAULT_SECTIONS], entries: (m.entries ?? []).map(e => ({ entryId: e.entryId, bullets: e.bullets ?? [] })) })),
    }
  } catch { return null }
}
export const hasContent = (w: Workspace | null) => !!w && (w.entries.length > 0 || w.masters.length > 0)

let session: Session | null = null, rev = 0, timer: ReturnType<typeof setTimeout> | undefined, busy = false, again = false
const draftKey = () => `vouch:draft:${session!.user.id}`

export async function start() {
  if (!sb) { set({ phase: 'ready', ws: readWorkspace(read(LOCAL)) ?? emptyWorkspace() }); return }
  const { data } = await sb.auth.getSession()
  await onSession(data.session)
  sb.auth.onAuthStateChange((_e, s) => { if (s?.user.id !== session?.user.id) setTimeout(() => onSession(s), 0); else session = s })
}
async function onSession(s: Session | null) {
  clearTimeout(timer); session = s; rev = 0
  if (!s) { set({ phase: 'signin', email: '', ws: emptyWorkspace(), saving: 'saved', offerLocal: false }); return }
  set({ phase: 'loading', email: s.user.email ?? '' })
  await load()
}
export async function load() {
  if (!sb || !session) return
  const ok = await sb.rpc('is_allowed')
  if (ok.error) { set({ phase: 'error' }); return }
  if (!ok.data) { set({ phase: 'denied' }); return }
  const { data, error } = await sb.from('workspaces').select('data,rev').eq('user_id', session.user.id).maybeSingle()
  if (error) { set({ phase: 'error' }); return }
  rev = data?.rev ?? 0
  const cloud = data ? readWorkspace(data.data) : emptyWorkspace()
  if (!cloud) { set({ phase: 'error' }); return } // never overwrite something we can't read
  const draft = read(draftKey()), mine = draft && readWorkspace(draft.ws)
  if (mine) {
    set({ phase: 'ready', ws: mine, saving: draft.rev === rev ? 'saving' : 'conflict' })
    if (draft.rev === rev) void push()
    return
  }
  set({ phase: 'ready', ws: cloud, saving: 'saved', offerLocal: !hasContent(cloud) && hasContent(readWorkspace(read(LOCAL))) })
}
export function update(fn: (w: Workspace) => Workspace) {
  const ws = fn(st.ws); if (ws === st.ws) return
  if (!sb) { set({ ws, saving: write(LOCAL, ws) ? 'saved' : 'blocked' }); return }
  write(draftKey(), { rev, ws })
  set({ ws, saving: st.saving === 'conflict' ? 'conflict' : 'saving' })
  if (st.saving !== 'conflict') { clearTimeout(timer); timer = setTimeout(() => void push(), 800) }
}
async function push() {
  if (!sb || !session) return
  if (busy) { again = true; return }
  busy = true
  const ws = st.ws, id = session.user.id, next = rev + 1
  const q = rev === 0 ? sb.from('workspaces').insert({ user_id: id, data: ws, rev: 1 }).select('rev') : sb.from('workspaces').update({ data: ws, rev: next, updated_at: new Date().toISOString() }).eq('user_id', id).eq('rev', rev).select('rev')
  const { data, error } = await q
  busy = false
  if (session?.user.id !== id) return
  if (error && error.code !== '23505') { set({ saving: 'offline' }); clearTimeout(timer); timer = setTimeout(() => void push(), 8000); return }
  if (error || !data?.length) { set({ saving: 'conflict' }); return }
  rev = data[0].rev
  if (st.ws === ws && !again) { drop(draftKey()); set({ saving: 'saved' }) } else { again = false; write(draftKey(), { rev, ws: st.ws }); void push() }
}
/** Two devices changed the same workspace: keep this one, or take the other. */
export async function settle(keep: 'mine' | 'theirs') {
  if (!sb || !session) return
  if (keep === 'theirs') { drop(draftKey()); await load(); return }
  const { data, error } = await sb.from('workspaces').select('rev').eq('user_id', session.user.id).maybeSingle()
  if (error) return
  rev = data?.rev ?? 0; set({ saving: 'saving' }); await push()
}
export function takeLocal(yes: boolean) {
  const w = readWorkspace(read(LOCAL)); set({ offerLocal: false })
  if (yes && w) update(() => w)
}
export const signIn = () => sb!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
export async function signOut() { if (sb) { await sb.auth.signOut() } }
