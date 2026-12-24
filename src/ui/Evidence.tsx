import { useState } from 'react'
import { newEntry, patchEntry, patchFact, question } from '../lib/edit'
import { showRange } from '../lib/dates'
import { newestFirst } from '../lib/resolve'
import { hasResult } from '../lib/score'
import { update, useStore } from '../lib/store'
import { KIND_LABEL, uid, type EntryKind } from '../lib/types'
import { EntryFields, Field, Grow, IconBtn, Tick, entryName, go, vouched } from './bits'

export function Evidence() {
  const { ws } = useStore(), [open, setOpen] = useState<string | null>(null)
  const facts = ws.entries.flatMap(e => e.facts), ok = facts.filter(vouched).length, todo = facts.filter(f => !vouched(f) || !hasResult(f.text)).length
  const add = (kind: EntryKind) => { const e = newEntry(kind); update(w => ({ ...w, entries: [...w.entries, e] })); setOpen(e.id) }
  return <main className="page narrow">
    <div className="top"><h1>Evidence</h1><a href="#/import">Import a CV</a></div>
    <p>Everything you've done, kept once. Your CVs can only use what's here.</p>
    {facts.length > 0 && <div className="tally"><Tick on={ok > 0} /><span><b>{ok} of {facts.length}</b> lines backed up</span>{todo > 0 && <button className="main" onClick={() => go('strengthen')}>Strengthen {todo} {todo === 1 ? 'line' : 'lines'}</button>}</div>}
    {(['work', 'project', 'education', 'certification'] as EntryKind[]).map(k => <section key={k}>
      <div className="top"><h2>{KIND_LABEL[k]}</h2><button className="quiet" onClick={() => add(k)}>Add {{ work: 'a job', project: 'a project', education: 'education', certification: 'a certificate' }[k]}</button></div>
      {ws.entries.filter(e => e.kind === k).sort(newestFirst).map(e => <article className="sheet" key={e.id}>
        <button className="entry" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}><b>{entryName(e)}</b><span>{showRange(e.start, e.end) || (k === 'work' ? 'No dates' : '')}</span></button>
        {open === e.id && <EntryFields e={e} set={p => update(w => patchEntry(w, e.id, p))} />}
        {e.facts.map(f => <div className="fact" key={f.id}><Tick on={vouched(f)} />
          <div>{open === e.id ? <>
            <Grow aria-label="What you did" value={f.text} onChange={x => update(w => patchFact(w, f.id, { text: x.target.value }))} placeholder="What did you do, and what changed?" />
            <Grow className="proof" aria-label="How you'd back it up" value={f.proof} onChange={x => update(w => patchFact(w, f.id, { proof: x.target.value }))} placeholder="How would you back it up? A link, a document, a person, or how you worked out the number" />
          </> : <><p>{f.text || 'Empty line'}</p>{f.proof && <p className="proof">{f.proof}</p>}</>}{f.also?.length ? <p className="small">You've confirmed this counts as {f.also.join(', ')}. <button className="quiet" onClick={() => update(w => patchFact(w, f.id, { also: undefined }))}>Take that back</button></p> : null}</div>
          {open === e.id && <IconBtn i="x" label="Delete this line" onClick={() => update(w => patchEntry(w, e.id, { facts: e.facts.filter(g => g.id !== f.id) }))} />}</div>)}
        {open === e.id && <div className="acts">{k !== 'certification' && <button onClick={() => {
          const f = { id: uid(), text: '', proof: '' }
          update(w => ({ ...patchEntry(w, e.id, { facts: [...e.facts, f] }), masters: w.masters.map(m => m.entries.some(x => x.entryId === e.id) ? { ...m, entries: m.entries.map(x => x.entryId === e.id ? { ...x, bullets: [...x.bullets, { factId: f.id }] } : x) } : m) }))
        }}>Add a line</button>}
          <button className="quiet" onClick={() => { if (confirm(`Delete "${entryName(e)}" and its ${e.facts.length} lines? They'll also leave your CVs.`)) update(w => ({ ...w, entries: w.entries.filter(x => x.id !== e.id) })) }}>Delete</button>
          <button className="main" onClick={() => setOpen(null)}>Done</button></div>}
      </article>)}
    </section>)}
    <section><h2>Skills</h2><Field label="Separate skills with commas"><SkillsBox value={ws.skills} onChange={skills => update(w => ({ ...w, skills }))} /></Field></section>
    {ws.entries.length > 0 && !ws.masters.length && <div className="acts"><button className="main" onClick={() => go('new')}>Create master CV</button></div>}
  </main>
}
export function SkillsBox({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [t, setT] = useState<string | null>(null)
  return <Grow value={t ?? value.join(', ')} onFocus={() => setT(value.join(', '))} onBlur={() => setT(null)} onChange={e => { setT(e.target.value); const seen = new Set<string>(); onChange(e.target.value.split(/[,\n]/).map(s => s.trim()).filter(s => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))) }} />
}
/** Goes through weak lines one at a time, asking the question an interviewer would. */
export function Strengthen() {
  const { ws } = useStore()
  const [queue] = useState(() => [...ws.entries].sort(newestFirst).flatMap(e => e.facts.filter(f => f.text && (!vouched(f) || !hasResult(f.text))).map(f => f.id)))
  const [i, setI] = useState(0)
  const e = ws.entries.find(x => x.facts.some(f => f.id === queue[i])), f = e?.facts.find(x => x.id === queue[i])
  if (!e || !f) return <main className="page narrow"><h1>{queue.length ? 'That\'s all of them.' : 'Nothing to strengthen.'}</h1><p>{queue.length ? 'Your CVs already use the new wording.' : 'Every line has a result and something behind it.'}</p><div className="acts"><button className="main" onClick={() => go('')}>See your CVs</button><button onClick={() => go('evidence')}>Back to evidence</button></div></main>
  return <main className="page narrow">
    <p className="count">Line {i + 1} of {queue.length}, from {entryName(e)}</p>
    <h1 className="ask">{question(f.text)}</h1>
    <section className="sheet">
      <Field label="What you did" hint="Work the answer into this line. An honest estimate is fine."><Grow value={f.text} onChange={x => update(w => patchFact(w, f.id, { text: x.target.value }))} /></Field>
      <Field label="How you'd back it up" hint="Only you see this."><Grow value={f.proof} onChange={x => update(w => patchFact(w, f.id, { proof: x.target.value }))} placeholder="Before and after run times in the Airflow logs" /></Field>
      <p className="mine"><Tick on={vouched(f)} />{vouched(f) ? 'Backed up' : 'Not backed up yet'}</p>
    </section>
    <div className="acts"><button className="main" onClick={() => setI(i + 1)}>Next line</button>{i > 0 && <button onClick={() => setI(i - 1)}>Previous</button>}<button className="quiet" onClick={() => go('evidence')}>Stop here</button></div>
  </main>
}
