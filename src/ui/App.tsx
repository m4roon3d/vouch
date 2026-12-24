import { useState } from 'react'
import { settle, signIn, signOut, sb, load, takeLocal, useStore, hasContent } from '../lib/store'
import { go, useRoute } from './bits'
import { Import } from './Import'
import { Evidence, Strengthen } from './Evidence'
import { Cvs, NewCv } from './Cvs'
import { Editor } from './Editor'
import { Settings } from './Settings'

const Mark = () => <a className="mark" href="#/" aria-label="vouch, home">vouch<svg viewBox="0 0 90 10" aria-hidden><path d="M2 6C20 3 38 9 54 5s22-3 34-1" /></svg></a>

export function App() {
  const s = useStore(), r = useRoute()
  const [err, setErr] = useState('')
  if (s.phase === 'loading') return <main className="gate"><Mark /><p role="status">Opening your workspace…</p></main>
  if (s.phase === 'signin') return <main className="gate"><Mark />
    <h1>A CV you can back up, line by line.</h1><p>vouch is private. Sign in with the Google account that was invited.</p>
    <button className="main" onClick={async () => { const { error } = await signIn(); if (error) setErr('Google sign-in didn\'t open. Try again.') }}>Continue with Google</button>
    {err && <p className="pencil" role="alert">{err}</p>}</main>
  if (s.phase === 'denied') return <main className="gate"><Mark /><h1>This account isn't on the list.</h1><p>{s.email} hasn't been invited to vouch. Ask the owner to add it, or use another account.</p><button className="main" onClick={signOut}>Use another account</button></main>
  if (s.phase === 'error') return <main className="gate"><Mark /><h1>Your workspace didn't load.</h1><p>Nothing has been changed. Check your connection and try again.</p><button className="main" onClick={load}>Try again</button>{sb && <button onClick={signOut}>Sign out</button>}</main>

  const page = r[0] ?? '', has = hasContent(s.ws)
  const at = page === 'evidence' || page === 'strengthen' || page === 'import' ? 'evidence' : page === 'settings' ? 'settings' : 'cvs'
  const body = page === 'cv' && r[1] ? <Editor key={r[1]} id={r[1]} /> : page === 'import' ? <Import /> : page === 'settings' ? <Settings />
    : page === 'evidence' ? <Evidence /> : page === 'strengthen' ? <Strengthen /> : page === 'new' ? <NewCv /> : has ? <Cvs /> : <Import first />
  return <>
    <header className="bar"><Mark />
      <nav aria-label="Main">
        {([['', 'cvs', 'CVs'], ['evidence', 'evidence', 'Evidence'], ['settings', 'settings', 'Settings']] as const).map(([h, k, t]) =>
          <a key={k} href={'#/' + h} aria-current={at === k ? 'page' : undefined}>{t}</a>)}
      </nav>
      <span className="state" role="status">{s.saving === 'saving' ? 'Saving' : s.saving === 'offline' ? 'Not saved yet, retrying' : s.saving === 'saved' && has ? (sb ? 'Saved' : 'Saved on this device') : ''}</span>
    </header>
    {s.saving === 'blocked' && <div className="notice" role="alert">This browser is blocking storage, so changes will be lost when you close the tab. Download a backup in Settings.</div>}
    {s.saving === 'conflict' && <div className="notice" role="alert"><span>This workspace was changed on another device.</span><button onClick={() => settle('theirs')}>Load the other version</button><button onClick={() => settle('mine')}>Keep this one</button></div>}
    {s.offerLocal && <div className="notice"><span>There's vouch data saved on this device from before you signed in.</span><button onClick={() => { takeLocal(true); go('') }}>Move it to my account</button><button onClick={() => takeLocal(false)}>Not now</button></div>}
    {body}
  </>
}
