import { useState } from 'react'
import { COUNTRIES } from '../lib/countries'
import { merge } from '../lib/edit'
import { textFromFile } from '../lib/extract'
import { parseCv, type Parsed } from '../lib/parse'
import { newMaster } from '../lib/resolve'
import { SAMPLE } from '../lib/sample'
import { getWs, update } from '../lib/store'
import { KIND_LABEL, type CountryId, type EntryKind } from '../lib/types'
import { CLIENT_ID } from '../lib/drive'
import { Welcome } from './Welcome'
import { EntryFields, Field, Grow, IconBtn, entryName, go } from './bits'

export function Import({ first }: { first?: boolean }) {
  const [p, setP] = useState<Parsed | null>(null), [text, setText] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const [role, setRole] = useState(''), [country, setCountry] = useState<CountryId>('in'), [over, setOver] = useState(false)
  const read = (t: string) => {
    const x = parseCv(t)
    if (!x.entries.length && !x.skills.length) { setErr('No jobs, education or skills were found in that. Check it\'s a CV with headings such as "Experience".'); return }
    setErr(''); setP(x); setRole(x.entries.find(e => e.kind === 'work')?.title ?? ''); scrollTo(0, 0)
  }
  const file = async (f?: File) => {
    if (!f) return; setBusy(true); setErr('')
    try { read(await textFromFile(f)) } catch (e) { setErr(e instanceof Error && /^(Old|Use|This PDF)/.test(e.message) ? e.message : 'That file couldn\'t be opened. Try saving it again, or paste the text.') }
    setBusy(false)
  }
  if (p) {
    const make = !getWs().masters.length
    const set = (i: number, x: object) => setP({ ...p, entries: p.entries.map((e, k) => k === i ? { ...e, ...x } : e) })
    return <main className="page narrow">
      <h1>Check what was read</h1>
      <p>Fix anything that landed in the wrong place. Nothing is saved until you press the button at the end.</p>
      {p.warnings.map(w => <p key={w} className="pencil">{w}</p>)}
      <section className="sheet"><div className="grid2">
        {([['name', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['location', 'City and country']] as const).map(([k, l]) =>
          <Field key={k} label={l}><input value={p.profile[k]} onChange={e => setP({ ...p, profile: { ...p.profile, [k]: e.target.value } })} /></Field>)}
      </div></section>
      {(['work', 'project', 'education', 'certification'] as EntryKind[]).map(k => p.entries.some(e => e.kind === k) && <section key={k}>
        <h2>{KIND_LABEL[k]}</h2>
        {p.entries.map((e, i) => e.kind === k && <details className="sheet" key={e.id} open={k === 'work' && (!e.start || !e.title)}>
          <summary><b>{entryName(e)}</b><span>{e.facts.length ? `${e.facts.length} ${e.facts.length === 1 ? 'line' : 'lines'}` : ''}</span></summary>
          <EntryFields e={e} set={x => set(i, x)} />
          {e.facts.map(f => <div className="line" key={f.id}>
            <Grow aria-label="Line" value={f.text} onChange={x => set(i, { facts: e.facts.map(g => g.id === f.id ? { ...g, text: x.target.value } : g) })} />
            <IconBtn i="x" label="Remove line" onClick={() => set(i, { facts: e.facts.filter(g => g.id !== f.id) })} /></div>)}
          <button className="quiet" onClick={() => setP({ ...p, entries: p.entries.filter(x => x.id !== e.id) })}>Remove this entry</button>
        </details>)}
      </section>)}
      {p.skills.length > 0 && <section><h2>Skills</h2><p className="sheet">{p.skills.join(', ')}</p></section>}
      {make && <section className="sheet"><h2>Your master CV</h2><div className="grid2">
        <Field label="Role you're aiming for"><input value={role} onChange={e => setRole(e.target.value)} placeholder="Lead Data Engineer" /></Field>
        <Field label="Country"><select value={country} onChange={e => setCountry(e.target.value as CountryId)}>{Object.values(COUNTRIES).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      </div></section>}
      <div className="acts"><button className="main" onClick={() => {
        update(w => { const n = merge(w, p); return make ? { ...n, masters: [newMaster(n, { targetRole: role.trim(), country, summary: p.summary })] } : n })
        const m = getWs().masters[0]; go(make && m ? 'cv/' + m.id : 'evidence')
      }}>{make ? 'Save and create master CV' : 'Add to evidence'}</button><button onClick={() => setP(null)}>Start over</button></div>
    </main>
  }
  const tools = <>
    <label className={'drop' + (over ? ' over' : '')} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); void file(e.dataTransfer.files[0]) }}>
      <input type="file" accept=".pdf,.docx,.txt,.md" onChange={e => { void file(e.target.files?.[0]); e.target.value = '' }} />
      <b>{busy ? 'Reading…' : 'Choose your CV'}</b><span>PDF, Word (.docx) or text. It's read on this device.</span></label>
    {err && <p className="pencil" role="alert">{err}</p>}
    <details className="spare"><summary>Paste the text instead</summary><Field label="CV text"><textarea rows={5} value={text} onChange={e => setText(e.target.value)} /></Field><button disabled={text.trim().length < 40} onClick={() => read(text)}>Read this text</button></details>
    {first && <div className="acts"><button onClick={() => read(SAMPLE)}>Try an example CV</button><a href="#/evidence">Start from nothing</a>{CLIENT_ID && <a href="#/settings">Open from Google Drive</a>}</div>}</>
  return first ? <Welcome>{tools}</Welcome> : <main className="page narrow"><h1>Import a CV</h1><p className="lede">New jobs and lines are added to your evidence. Anything already there is left alone.</p>{tools}</main>
}
