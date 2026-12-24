import { useEffect, useState } from 'react'
import { applyTheme } from '../lib/theme'
import { hasContent, relink, settle, unlink, useStore } from '../lib/store'
import { useRoute } from './bits'
import { Import } from './Import'
import { Evidence, Strengthen } from './Evidence'
import { Cvs, NewCv } from './Cvs'
import { Editor } from './Editor'
import { FromKith, JobDesk, Jobs, NewJob } from './Jobs'
import { People, Where } from './People'
import { Settings } from './Settings'

const Mark = () => <a className="mark" href="#/" aria-label="vouch, home">vouch<svg viewBox="0 0 90 10" aria-hidden><path d="M2 6C20 3 38 9 54 5s22-3 34-1" /></svg></a>

export function App() {
  const s = useStore(), r = useRoute(), [err, setErr] = useState('')
  useEffect(applyTheme, [s.active])
  const page = r[0] ?? '', has = hasContent(s.ws)
  const at = ['evidence', 'strengthen', 'import'].includes(page) ? 'evidence' : page === 'settings' ? 'settings' : ['jobs', 'job', 'save', 'kith'].includes(page) ? 'jobs' : 'cvs'
  const body = page === 'cv' && r[1] ? <Editor key={r[1]} id={r[1]} /> : page === 'jobs' ? <Jobs /> : page === 'job' && r[1] === 'new' ? <NewJob from={r[2]} /> : page === 'save' ? <NewJob key={r[1]} draft={r[1]} /> : page === 'kith' ? <FromKith raw={r[1] ?? ''} /> : page === 'job' && r[1] ? <JobDesk key={r[1]} id={r[1]} />
    : page === 'import' ? <Import /> : page === 'settings' ? <Settings /> : page === 'evidence' ? <Evidence /> : page === 'strengthen' ? <Strengthen /> : page === 'new' ? <NewCv /> : has ? <Cvs /> : <Import first />
  return <>
    <header className="bar"><Mark />
      <nav aria-label="Main">{([['', 'cvs', 'CVs'], ['jobs', 'jobs', 'Jobs'], ['evidence', 'evidence', 'Evidence'], ['settings', 'settings', 'Settings']] as const).map(([h, k, t]) =>
        <a key={k} href={'#/' + h} aria-current={at === k ? 'page' : undefined}>{t}</a>)}</nav>
      <Where has={has} /><People />
    </header>
    {s.blocked && <div className="notice" role="alert">This browser is blocking storage or has run out of room, so changes will be lost when you close the tab. Download a backup in Settings.</div>}
    {s.sync === 'conflict' && <div className="notice" role="alert"><span>This profile was changed here and on another device. The one you don't pick is kept as a separate profile.</span><button onClick={() => settle('theirs')}>Use the one in Drive</button><button onClick={() => settle('mine')}>Use this one</button></div>}
    {s.sync === 'gone' && <div className="notice" role="alert"><span>{s.problem} Everything is still on this device.</span><button onClick={() => relink().catch(e => setErr(e.message))}>Save a new file</button><button onClick={unlink}>Stop using Drive</button>{err && <span>{err}</span>}</div>}
    <div key={s.active}>{body}</div>
  </>
}
