import { useSyncExternalStore } from 'react'
import { getState } from './store'

export type Theme = 'proof' | 'night' | 'certificate'
export const THEMES: Record<Theme, { name: string; note: string; bar: string; fonts: () => Promise<unknown> }> = {
  proof: { name: 'Proof sheet', note: 'Bright and bold, marked up like a printer\'s proof', bar: '#ffffff', fonts: () => import('@fontsource-variable/archivo/wdth.css') },
  night: { name: 'Night desk', note: 'Dark and calm, with your CV lit like a page under a lamp', bar: '#0f2530', fonts: () => Promise.all([import('@fontsource-variable/bricolage-grotesque/index.css'), import('@fontsource-variable/figtree/index.css')]) },
  certificate: { name: 'Certificate', note: 'Engraved lines and stamped scores, like an official document', bar: '#2b2360', fonts: () => Promise.all([import('@fontsource-variable/besley/index.css'), import('@fontsource-variable/hanken-grotesk/index.css')]) },
}
const K = 'vouch:themes'
const read = (): Record<string, Theme> => { try { return JSON.parse(localStorage.getItem(K) ?? '{}') ?? {} } catch { return {} } }
let now: Theme = 'proof'; const subs = new Set<() => void>()
/** Each profile remembers its own look. A new profile starts with the last one chosen. */
export function applyTheme() {
  const m = read(), t = m[getState().active] ?? m.last; now = t && t in THEMES ? t : 'proof'
  document.documentElement.dataset.theme = now; document.querySelector('meta[name=theme-color]')?.setAttribute('content', THEMES[now].bar)
  void THEMES[now].fonts(); subs.forEach(f => f())
}
export function setTheme(t: Theme) { try { localStorage.setItem(K, JSON.stringify({ ...read(), [getState().active]: t, last: t })) } catch { now = t } applyTheme() }
export const useTheme = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => now)
