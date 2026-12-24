import { useEffect, useState } from 'react'
import { getAi, MODELS, money, setAi, testKey } from '../lib/ai'
import { CLIENT_ID, prepare, type DriveFile } from '../lib/drive'
import { findFiles, getWs, linkDrive, openFile, personName, readWorkspace, removePerson, rename, resume, switchTo, unlink, update, useStore } from '../lib/store'
import type { Profile } from '../lib/types'
import { setTheme, THEMES, useTheme, type Theme } from '../lib/theme'
import { Saving } from './Jobs'
import { Field, go, save } from './bits'

export function Settings() {
  const { ws } = useStore(), p = ws.profile, [msg, setMsg] = useState('')
  const set = (x: Partial<Profile>) => update(w => ({ ...w, profile: { ...w.profile, ...x } }))
  const F: [keyof Profile, string, string?][] = [['name', 'Name'], ['email', 'Email'], ['phone', 'Phone', 'Include the country code.'], ['location', 'City and country'], ['languages', 'Languages', 'For Germany, add levels: English C2, German B1.'], ['notice', 'Notice period', 'Printed on CVs for India and the Gulf.'], ['workRights', 'Work rights or visa status', 'Printed on CVs for the Gulf and Australia.'], ['nationality', 'Nationality', 'Printed on CVs for the Gulf only.']]
  return <main className="page narrow"><h1>Settings</h1>
    <Look />
    <section className="sheet"><h2>Your details</h2><div className="grid2">
      {F.map(([k, l, h]) => <Field key={k} label={l} hint={h}><input value={p[k] as string} onChange={e => set({ [k]: e.target.value })} /></Field>)}
      <Field label="Links" hint="One per line. LinkedIn first."><textarea rows={3} defaultValue={p.links.join('\n')} onChange={e => set({ links: e.target.value.split('\n').map(s => s.trim().replace(/^https?:\/\/(www\.)?/, '')).filter(Boolean) })} /></Field>
    </div></section>
    <Drive /><Key /><Saving /><Profiles />
    <section className="sheet"><h2>Backup</h2><p>A backup holds this profile's evidence, CVs, jobs and letters. It never includes your Gemini key.</p>
      <div className="acts"><button onClick={() => save(new Blob([JSON.stringify(ws, null, 2)], { type: 'application/json' }), `vouch backup ${new Date().toISOString().slice(0, 10)}.json`)}>Download backup</button>
        <label className="btn">Restore backup<input type="file" accept=".json,application/json" onChange={async e => {
          const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
          let w = null; try { w = readWorkspace(JSON.parse(await f.text())) } catch { /* handled below */ }
          if (!w) { setMsg('That file isn\'t a vouch backup.'); return }
          if (getWs().entries.length && !confirm('Replace everything in this profile with the backup?')) return
          const got = w; update(() => got); setMsg('Backup restored.')
        }} /></label></div>{msg && <p role="status">{msg}</p>}</section>
  </main>
}

function Look() {
  const t = useTheme()
  return <section className="sheet"><h2>Look</h2><fieldset><legend>Each profile keeps its own. It doesn't change your CV.</legend><div className="looks">{(Object.keys(THEMES) as Theme[]).map(k => <label key={k} className="look" data-look={k}><input type="radio" name="look" checked={t === k} onChange={() => setTheme(k)} /><i aria-hidden><b>81</b><span /><span /><span /></i><strong>{THEMES[k].name}</strong><small>{THEMES[k].note}</small></label>)}</div></fieldset></section>
}

function Drive() {
  const s = useStore(), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [found, setFound] = useState<{ email: string; files: DriveFile[] } | null>(null)
  useEffect(() => { void prepare().catch(() => {}) }, [])
  const run = (f: () => Promise<unknown>) => async () => { setBusy(true); setErr(''); try { await f() } catch (e) { setErr(e instanceof Error ? e.message : 'That didn\'t work. Try again.') } setBusy(false) }
  return <section className="sheet"><h2>Google Drive</h2>
    {!CLIENT_ID ? <p>Google Drive isn't switched on for this site yet. Your work is saved in this browser only, and clearing browser data deletes it, so keep a backup.</p>
      : s.link ? <><p>This profile is kept in the Google Drive of <b>{s.link.email}</b>. {s.sync === 'signin' ? 'Google asks you to reconnect about once an hour. Your work is saved on this device in between.' : ''}</p>{s.problem && <p className="pencil">{s.problem}</p>}
        <div className="acts">{s.sync === 'signin' && <button className="main" disabled={busy} onClick={run(resume)}>{s.link.dirty ? 'Save to Drive now' : 'Reconnect'}</button>}<button className="quiet" onClick={() => { if (confirm('Stop saving to Drive? The file stays there, and your work stays on this device.')) unlink() }}>Stop using Drive</button></div></>
      : <><p>Keep this profile in your own Google Drive, so you can open it on your phone and laptop. vouch can only see files it made, nothing else in your Drive.</p>
        <div className="acts"><button className="main" disabled={busy} onClick={run(linkDrive)}>Save this profile to Google Drive</button></div></>}
    {CLIENT_ID && <div className="acts"><button disabled={busy} onClick={run(async () => setFound(await findFiles()))}>Open a profile from Google Drive</button></div>}
    {found && (found.files.length ? <ul>{found.files.map(f => <li className="line" key={f.id}><p>{f.name.replace(/^vouch - |\.json$/g, '')}{f.modifiedTime && <small>{` Changed ${new Date(f.modifiedTime).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`}</small>}</p><button disabled={busy} onClick={run(async () => { await openFile(f, found.email); go('') })}>Open</button></li>)}</ul>
      : <p role="status">There are no other vouch profiles in {found.email}.</p>)}
    {err && <p className="pencil" role="alert">{err}</p>}
  </section>
}

function Key() {
  const [ai, set] = useState(getAi), [key, setKey] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  return <section className="sheet"><h2>Your Gemini key</h2>
    <p>AI is optional. With your own key, Gemini can suggest fixes, read job ads, draft cover letters and prepare you for interviews. It runs only when you press a button.</p>
    {ai.key ? <><p className="mine">Key ending in {ai.key.slice(-4)} is saved in this browser.</p>
      <Field label="Model"><select value={ai.model} onChange={e => set(setAi({ model: e.target.value }))}>{Object.entries(MODELS).map(([k, m]) => { const [a, b] = m.price(); return <option key={k} value={k}>{`${m.label}: ${m.note.toLowerCase()}, $${a} in and $${b} out per million tokens`}</option> })}</select></Field>
      <p className="small">Used so far: {ai.spent ? money(ai.spent) : 'nothing'} at paid rates. Free keys aren't charged.</p>
      <div className="acts"><button className="quiet" onClick={() => { if (confirm('Remove the key from this browser?')) set(setAi({ key: '' })) }}>Remove key</button></div></>
      : <form className="stack" onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(''); try { await testKey(key.trim()); set(setAi({ key: key.trim() })); setKey('') } catch (x) { setErr((x as Error).message) } setBusy(false) }}>
        <Field label="API key"><input type="password" autoComplete="off" spellCheck={false} value={key} onChange={e => setKey(e.target.value)} /></Field>
        <div className="acts"><button className="main" disabled={busy || key.trim().length < 20}>{busy ? 'Checking…' : 'Check and save key'}</button><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get a key from Google AI Studio</a></div>
        {err && <p className="pencil" role="alert">{err}</p>}</form>}
    <details className="spare"><summary>What is sent, and where the key is kept</summary><ul className="plain">
      <li>Gemini gets the job ad, plus the job titles, dates, lines, skills and summary on that CV.</li>
      <li>It doesn't get your name, contact details, the employer field or your proof notes. A line that mentions an employer still does.</li>
      <li>On a free key, Google may use what you send to improve its products. On a paid key, it says it doesn't.</li>
      <li>The key stays in this browser. It isn't in your backup or Google Drive, so add it on each device. Every profile in this browser uses it.</li></ul></details>
  </section>
}

function Profiles() {
  const s = useStore()
  return <section className="sheet"><h2>Profiles on this device</h2><p>Each profile has its own evidence, CVs and Google Drive. Anyone who uses this browser can open all of them.</p>
    {s.people.map(p => <div className="line" key={p.id}><input aria-label="Profile name" value={p.name} placeholder={personName(p)} maxLength={40} onChange={e => rename(p.id, e.target.value)} />{p.id === s.active ? <span className="small">Open now</span> : <button onClick={() => { switchTo(p.id); go('') }}>Switch</button>}
      <button className="quiet" onClick={() => { if (confirm(`Remove "${personName(p)}" from this device? ${p.id === s.active && !s.link ? 'It isn\'t in Google Drive, so this deletes it for good. Download a backup first if you might want it.' : 'If it\'s in Google Drive, the file stays there. If it isn\'t, this deletes it for good.'}`)) { removePerson(p.id); go('') } }}>Remove</button></div>)}
    <p className="small">To add one, use the name at the top of the page.</p></section>
}
