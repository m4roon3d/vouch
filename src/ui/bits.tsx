import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { monthNo, show } from '../lib/dates'
import type { Entry, Fact } from '../lib/types'

export function useRoute() {
  const get = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  const [r, set] = useState(get)
  useEffect(() => { const f = () => { set(get()); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}
export const go = (p: string) => { location.hash = '#/' + p }

export function Grow(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!; const fit = () => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px' }
    fit(); const o = new ResizeObserver(() => { if (el.scrollHeight > el.clientHeight + 2) fit() }); o.observe(el); return () => o.disconnect()
  }, [p.value])
  return <textarea rows={1} {...p} ref={ref} />
}
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) =>
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>

export const Tick = ({ on, title }: { on: boolean; title?: string }) =>
  <svg className={on ? 'tick on' : 'tick'} viewBox="0 0 24 24" role="img" aria-label={title ?? (on ? 'Backed up' : 'Not backed up yet')}>
    {on ? <path d="M3 12c2 2 4 5 5 8 3-7 7-12 13-16" /> : <circle cx="12" cy="13" r="5" />}</svg>

const I: Record<string, string> = { up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14' }
export const IconBtn = ({ i, label, ...p }: { i: keyof typeof I; label: string; onClick: () => void; disabled?: boolean }) =>
  <button type="button" className="ib" aria-label={label} title={label} {...p}><svg viewBox="0 0 24 24"><path d={I[i]} /></svg></button>

/** Month and year entry that also accepts just a year. */
export function DateField({ label, value, onChange, end }: { label: string; value: string; onChange: (v: string) => void; end?: boolean }) {
  const now = value === 'present', [y, m] = now ? ['', ''] : [value.split('-')[0] ?? '', value.split('-')[1] ?? '']
  const [year, setYear] = useState(y); useEffect(() => setYear(y), [y])
  const put = (yy: string, mm: string) => onChange(/^(19|20)\d{2}$/.test(yy) ? yy + (mm ? '-' + mm : '') : '')
  return <div className="field date" role="group" aria-label={label}><span>{label}</span>
    <div className="row">
      <select aria-label={`${label}, month`} value={now ? 'now' : m} onChange={e => e.target.value === 'now' ? onChange('present') : year ? put(year, e.target.value) : onChange('')}>
        <option value="">Month</option>{end && <option value="now">Present</option>}
        {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(k => <option key={k} value={k}>{show('2000-' + k).slice(0, 3)}</option>)}
      </select>
      {!now && <input aria-label={`${label}, year`} inputMode="numeric" placeholder="Year" maxLength={4} value={year} onChange={e => { const v = e.target.value.replace(/\D/g, ''); setYear(v); if (v.length === 4 || !v) put(v, m) }} />}
    </div></div>
}
export function EntryFields({ e, set }: { e: Entry; set: (p: Partial<Entry>) => void }) {
  const L = { work: ['Job title', 'Employer'], project: ['Project', 'Who it was for'], education: ['Degree or course', 'School or university'], certification: ['Certificate', 'Awarded by'] }[e.kind]
  const bad = e.start && e.end && monthNo(e.start) > monthNo(e.end, true)
  return <div className="grid2">
    <Field label={L[0]}><input value={e.title} onChange={x => set({ title: x.target.value })} /></Field>
    <Field label={L[1]}><input value={e.org} onChange={x => set({ org: x.target.value })} /></Field>
    {e.kind !== 'certification' && <DateField label="Start" value={e.start} onChange={start => set({ start })} />}
    <DateField label={e.kind === 'certification' ? 'Awarded' : 'End'} end={e.kind !== 'certification'} value={e.end} onChange={end => set({ end })} />
    {bad && <p className="pencil wide">This ends before it starts.</p>}
    {e.kind !== 'certification' && <Field label="Place"><input value={e.location} onChange={x => set({ location: x.target.value })} /></Field>}
  </div>
}
export const vouched = (f: Fact) => f.proof.trim().length > 3
export const entryName = (e: Entry) => [e.title, e.org].filter(Boolean).join(', ') || 'Untitled'
export function save(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export const Score = ({ n, label }: { n: number | null; label: string }) =>
  <div className="score" role="group" aria-label={`${label}: ${n ?? 'not scored yet'}`}><b>{n ?? '–'}</b><span>{label}</span><i aria-hidden style={{ ['--v' as string]: (n ?? 0) + '%' }} /></div>
