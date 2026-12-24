import { useState } from 'react'
import { getWs, readWorkspace, sb, signOut, update, useStore } from '../lib/store'
import { emptyWorkspace, type Profile } from '../lib/types'
import { Field, go, save } from './bits'

export function Settings() {
  const { ws, email } = useStore(), p = ws.profile, [msg, setMsg] = useState('')
  const set = (x: Partial<Profile>) => update(w => ({ ...w, profile: { ...w.profile, ...x } }))
  const F: [keyof Profile, string, string?][] = [['name', 'Name'], ['email', 'Email'], ['phone', 'Phone', 'Include the country code.'], ['location', 'City and country'], ['languages', 'Languages', 'For Germany, add levels: English C2, German B1.'], ['notice', 'Notice period', 'Printed on CVs for India and the Gulf.'], ['workRights', 'Work rights or visa status', 'Printed on CVs for the Gulf and Australia.'], ['nationality', 'Nationality', 'Printed on CVs for the Gulf only.']]
  return <main className="page narrow"><h1>Settings</h1>
    <section className="sheet"><h2>Your details</h2><div className="grid2">
      {F.map(([k, l, h]) => <Field key={k} label={l} hint={h}><input value={p[k] as string} onChange={e => set({ [k]: e.target.value })} /></Field>)}
      <Field label="Links" hint="One per line. LinkedIn first."><textarea rows={3} defaultValue={p.links.join('\n')} onChange={e => set({ links: e.target.value.split('\n').map(s => s.trim().replace(/^https?:\/\/(www\.)?/, '')).filter(Boolean) })} /></Field>
    </div></section>
    <section className="sheet"><h2>Backup</h2><p>A backup holds your evidence and every CV.</p>
      <div className="acts"><button onClick={() => save(new Blob([JSON.stringify(ws, null, 2)], { type: 'application/json' }), `vouch backup ${new Date().toISOString().slice(0, 10)}.json`)}>Download backup</button>
        <label className="btn">Restore backup<input type="file" accept=".json,application/json" onChange={async e => {
          const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
          let w = null; try { w = readWorkspace(JSON.parse(await f.text())) } catch { /* handled below */ }
          if (!w) { setMsg('That file isn\'t a vouch backup.'); return }
          if (getWs().entries.length && !confirm('Replace everything in vouch with this backup?')) return
          const got = w; update(() => got); setMsg('Backup restored.')
        }} /></label></div>{msg && <p role="status">{msg}</p>}</section>
    <section className="sheet"><h2>{sb ? 'Account' : 'Where this is saved'}</h2>
      <p>{sb ? `Signed in as ${email}. Only you can see your workspace.` : 'On this device only, in this browser. Clearing browser data deletes it, so keep a backup until sign-in is switched on.'}</p>
      <div className="acts">{sb && <button onClick={signOut}>Sign out</button>}<button className="quiet" onClick={() => { if (confirm('Delete all evidence and CVs? Download a backup first if you might want them.')) { update(() => emptyWorkspace()); go('') } }}>Delete everything</button></div></section>
  </main>
}
