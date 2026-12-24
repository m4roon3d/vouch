import { useEffect, useState } from 'react'
import { COUNTRIES } from '../lib/countries'
import { bundled, demandFor, loadSnap, readiness } from '../lib/readiness'
import { newMaster, resolve } from '../lib/resolve'
import { quality } from '../lib/score'
import { getWs, update, useStore } from '../lib/store'
import { uid, type CountryId } from '../lib/types'
import { Field, Score, go } from './bits'

export const useSnap = () => { const [s, set] = useState(bundled); useEffect(() => { let on = true; void loadSnap().then(x => on && set(x)); return () => { on = false } }, []); return s }

export function Cvs() {
  const { ws } = useStore(), snap = useSnap()
  return <main className="page">
    <div className="top"><h1>Master CVs</h1><button className="main" onClick={() => go('new')}>New master CV</button></div>
    {!ws.masters.length && <p>Your evidence is ready. Create a master CV for the role you want next.</p>}
    <div className="cvs">{ws.masters.map(m => {
      const r = resolve(ws, m), q = quality(r, m, ws.profile), d = demandFor(m.targetRole, m.ads, snap, m.skills)
      return <article className="sheet cv" key={m.id}>
        <a href={'#/cv/' + m.id}><h2>{m.name}</h2><p>{[m.targetRole !== m.name && m.targetRole, COUNTRIES[m.country].name].filter(Boolean).join(', ')}</p>
          <div className="pair"><Score n={q.score} label="Quality" /><Score n={d && readiness(r, d).score} label={d ? 'Role readiness' : 'Needs job ads'} /></div></a>
        <div className="acts"><button className="quiet" onClick={() => update(w => ({ ...w, masters: [...w.masters, { ...structuredClone(m), id: uid(), name: m.name + ' copy' }] }))}>Duplicate</button>
          <button className="quiet" onClick={() => { if (confirm(`Delete "${m.name}"? Your evidence stays.`)) update(w => ({ ...w, masters: w.masters.filter(x => x.id !== m.id) })) }}>Delete</button></div>
      </article>
    })}</div>
  </main>
}
export function NewCv() {
  const { ws } = useStore(), [role, setRole] = useState(''), [country, setCountry] = useState<CountryId>(ws.masters[0]?.country ?? 'in')
  return <main className="page narrow"><h1>New master CV</h1><p>It starts with all your evidence. Trim it to suit the role.</p>
    <form className="sheet" onSubmit={e => { e.preventDefault(); const m = newMaster(getWs(), { targetRole: role.trim(), country, summary: '' }); update(w => ({ ...w, masters: [...w.masters, m] })); go('cv/' + m.id) }}>
      <Field label="Role you're aiming for"><input required value={role} onChange={e => setRole(e.target.value)} placeholder="Data Architect" /></Field>
      <Field label="Country"><select value={country} onChange={e => setCountry(e.target.value as CountryId)}>{Object.values(COUNTRIES).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <div className="acts"><button className="main">Create master CV</button></div>
    </form></main>
}
