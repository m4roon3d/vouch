import { useEffect, useRef, useState } from 'react'
import { CLIENT_ID } from '../lib/drive'
import { addPerson, personName, resume, switchTo, useStore } from '../lib/store'
import { go } from './bits'

/** Who's using vouch, and where their work is being kept. */
export function People() {
  const s = useStore(), ref = useRef<HTMLDetailsElement>(null), [name, setName] = useState('')
  const shut = () => { if (ref.current) ref.current.open = false }
  useEffect(() => {
    const out = (e: Event) => { if (ref.current?.open && (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current.contains(e.target as Node))) shut() }
    addEventListener('pointerdown', out); addEventListener('keydown', out); return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', out) }
  }, [])
  return <details className="who" ref={ref}><summary aria-label={`Profile: ${personName(s.people.find(p => p.id === s.active))}. Switch or add`}><span>{personName(s.people.find(p => p.id === s.active))}</span></summary>
    <div className="menu"><ul>{s.people.map(p => <li key={p.id}><button aria-current={p.id === s.active || undefined} onClick={() => { shut(); if (p.id !== s.active) { switchTo(p.id); go('') } }}>{personName(p)}</button></li>)}</ul>
      <form onSubmit={e => { e.preventDefault(); if (!name.trim()) return; addPerson(name); setName(''); shut(); go('') }}><input aria-label="Name for the new profile" placeholder="New profile name" maxLength={40} value={name} onChange={e => setName(e.target.value)} /><button className="main">Add</button></form>
      <a href="#/settings" onClick={shut}>Manage profiles</a></div></details>
}
export function Where({ has }: { has: boolean }) {
  const s = useStore(), [err, setErr] = useState('')
  if (!s.link) return <span className="state" role="status">{has ? 'Saved on this device' : ''}</span>
  if (s.sync === 'signin' && CLIENT_ID) return <span className="state"><button className="quiet" title={err || undefined} onClick={() => { setErr(''); resume().catch(e => { setErr(e.message); alert(e.message) }) }}>{s.link.dirty ? 'Save to Drive' : 'Reconnect Drive'}</button></span>
  return <span className="state" role="status" title={s.problem || undefined}>{{ none: '', saved: 'Saved to Drive', saving: 'Saving to Drive', signin: 'Drive is off', offline: 'Drive not updated, retrying', conflict: 'Two versions', gone: 'Drive file missing' }[s.sync]}</span>
}
