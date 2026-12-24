import { useState } from 'react'
import { aiLetter, aiReadAd, aiTailor, getAi, letterCheck, money } from '../lib/ai'
import { apply, match, newJob, readAd, stamp, suggest, type Match, type NeedState } from '../lib/match'
import { resolve, type ResolvedCv } from '../lib/resolve'
import { getWs, update, useStore } from '../lib/store'
import type { Change, Job, MasterCv, Workspace } from '../lib/types'
import { Desk, Missing } from './Editor'
import { Field, Grow, IconBtn, Score, Tick, entryName, go, save } from './bits'

const day = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const patch = (id: string, p: Partial<Job> | ((j: Job) => Partial<Job>)) => update(w => ({ ...w, jobs: w.jobs.map(j => j.id === id ? { ...j, ...(typeof p === 'function' ? p(j) : p) } : j) }))
const stale = (ws: Workspace, j: Job) => { const m = ws.masters.find(x => x.id === j.masterId); return !!m && !j.sent && stamp(ws, m) !== j.masterStamp }

export function Jobs() {
  const { ws } = useStore()
  return <main className="page">
    <div className="top"><h1>Jobs</h1>{ws.masters.length > 0 && <button className="main" onClick={() => go('job/new')}>Tailor to a job</button>}</div>
    {!ws.masters.length ? <><p>Create a master CV first. Every tailored CV starts from one.</p><div className="acts"><button className="main" onClick={() => go(ws.entries.length ? 'new' : 'import')}>{ws.entries.length ? 'Create master CV' : 'Import your CV'}</button></div></>
      : !ws.jobs.length && <p>Paste a job ad and vouch makes a copy of your master CV for it, shows how well it matches, and suggests changes for you to accept or turn down.</p>}
    <div className="cvs">{[...ws.jobs].reverse().map(j => {
      const m = match(ws, resolve(ws, j.cv), j), n = j.changes.filter(c => c.state === 'open').length
      return <article className="sheet cv" key={j.id}><a href={'#/job/' + j.id}><h2>{j.title || 'Untitled job'}</h2><p>{[j.company, j.sent ? `sent ${day(j.sent.at)}` : `added ${day(j.createdAt)}`].filter(Boolean).join(', ')}</p>
        <Score n={m.score} label="Match" />
        {n > 0 && !j.sent && <p>{n} {n === 1 ? 'change' : 'changes'} to review</p>}{stale(ws, j) && <p className="pencil">Your master CV has changed since.</p>}</a>
        <div className="acts"><button className="quiet" onClick={() => { if (confirm(`Delete the CV and letter for "${j.title}"?${j.sent ? ' This includes the record of what you sent.' : ''}`)) update(w => ({ ...w, jobs: w.jobs.filter(x => x.id !== j.id) })) }}>Delete</button></div></article>
    })}</div>
  </main>
}

export function NewJob({ from }: { from?: string }) {
  const { ws } = useStore(), [mid, setMid] = useState(ws.masters.some(m => m.id === from) ? from! : ws.masters[0]?.id ?? '')
  const [ad, setAd] = useState(''), [title, setTitle] = useState(''), [company, setCompany] = useState(''), [url, setUrl] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const ai = getAi(), [useAi, setUseAi] = useState(!!ai.key)
  if (!ws.masters.length) return <Jobs />
  const make = async (withAi: boolean) => {
    setBusy(true); setErr('')
    try {
      const plain = readAd(ad), got = withAi ? await aiReadAd(ad) : null
      const j = newJob(getWs(), getWs().masters.find(m => m.id === mid)!, { ad: ad.trim().slice(0, 20000), url: url.trim(), title: title.trim() || got?.title || plain.title, company: company.trim() || got?.company || '', needs: got?.needs.length ? got.needs : plain.needs, years: got ? got.years ?? plain.years : plain.years, readBy: got?.needs.length ? 'ai' : 'rules' })
      update(w => ({ ...w, jobs: [...w.jobs, j] })); go('job/' + j.id)
    } catch (e) { setErr(e instanceof Error ? e.message : 'That didn\'t work. Try again.'); setBusy(false) }
  }
  return <main className="page narrow"><h1>Tailor to a job</h1>
    <form className="sheet" onSubmit={e => { e.preventDefault(); void make(useAi) }}>
      <Field label="Paste the whole job ad"><textarea required rows={9} value={ad} onChange={e => { setAd(e.target.value); if (!title) setTitle(readAd(e.target.value).title) }} /></Field>
      <div className="grid2"><Field label="Job title"><input value={title} onChange={e => setTitle(e.target.value)} /></Field><Field label="Company"><input value={company} onChange={e => setCompany(e.target.value)} /></Field>
        <Field label="Link to the job"><input type="url" placeholder="https://" value={url} onChange={e => setUrl(e.target.value)} /></Field>
        {ws.masters.length > 1 && <Field label="Start from"><select value={mid} onChange={e => setMid(e.target.value)}>{ws.masters.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}</div>
      {ai.key ? <label className="tickbox"><input type="checkbox" checked={useAi} onChange={e => setUseAi(e.target.checked)} /><span>Read the ad with Gemini. It understands any field of work. Without it, vouch looks for about 120 common skills.</span></label>
        : <p className="small">vouch will look for about 120 common skills. <a href="#/settings">Add your Gemini key</a> to have any kind of job ad read in full.</p>}
      {err && <p className="pencil" role="alert">{err}</p>}
      <div className="acts"><button className="main" disabled={busy || ad.trim().length < 80}>{busy ? 'Reading the ad…' : 'Create tailored CV'}</button>{err && useAi && <button type="button" onClick={() => void make(false)}>Carry on without Gemini</button>}</div>
    </form></main>
}

export function JobDesk({ id }: { id: string }) {
  const { ws } = useStore(), j = ws.jobs.find(x => x.id === id)
  if (!j) return <Missing what="job" />
  const m = match(ws, resolve(ws, j.cv), j)
  return <Desk cv={j.cv} company={j.company} title={j.title} onTitle={title => patch(id, { title })} set={p => patch(id, x => ({ cv: { ...x.cv, ...p, updatedAt: new Date().toISOString() } }))}
    before={[{ key: 'match', label: 'Match', node: <MatchTab j={j} m={m} /> }]} after={[{ key: 'letter', label: 'Letter', node: <Letter j={j} /> }]} />
}

const STATE: Record<NeedState, string> = { proven: 'Shown', listed: 'Only listed', evidence: 'In your evidence', missing: 'Missing' }
function MatchTab({ j, m }: { j: Job; m: Match }) {
  const { ws } = useStore(), [add, setAdd] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState('')
  const open = j.changes.filter(c => c.state === 'open'), safe = open.filter(c => !c.ai && c.kind !== 'headline'), done = j.changes.filter(c => c.state === 'yes')
  const decide = (cs: Change[], state: 'yes' | 'no' | 'open') => patch(j.id, x => ({ cv: cs.reduce((cv: MasterCv, c) => state === 'yes' ? apply(cv, c) : c.state === 'yes' ? apply(cv, c, true) : cv, x.cv), changes: x.changes.map(c => cs.some(y => y.id === c.id) ? { ...c, state } : c) }))
  const needs = (n: Job['needs']) => patch(j.id, x => ({ needs: n, changes: [...x.changes.filter(c => c.ai || c.state !== 'open'), ...suggest(getWs(), { ...x, needs: n }, x.cv).filter(c => !x.changes.some(o => o.state === 'no' && o.kind === c.kind && ('factId' in o ? 'factId' in c && o.factId === c.factId : 'entryId' in o ? 'entryId' in c && o.entryId === c.entryId : true)))] }))
  const reword = async () => {
    setBusy(true); setErr(''); setMsg('')
    try {
      const r = await aiTailor(getWs(), getWs().jobs.find(x => x.id === j.id)!)
      patch(j.id, x => ({ changes: [...x.changes.filter(c => !(c.ai && c.state === 'open')), ...r.changes] }))
      setMsg(`${r.changes.length ? `${r.changes.length} ${r.changes.length === 1 ? 'suggestion' : 'suggestions'} added.` : 'Gemini had nothing to improve.'}${r.dropped ? ` ${r.dropped} thrown away for changing the facts.` : ''} Cost: ${money(r.cost)}, or nothing on a free key.`)
    } catch (e) { setErr(e instanceof Error ? e.message : 'That didn\'t work. Try again.') }
    setBusy(false)
  }
  const master = ws.masters.find(x => x.id === j.masterId)
  return <div className="stack">
    <div><div className="big"><Score n={m.score} label="Match" /></div><p className="small">{m.score === j.before ? 'The same as your master CV so far.' : `Your master CV scored ${j.before} for this job.`}</p></div>
    {j.sent && <div className="note"><p>Sent on {day(j.sent.at)}. What you sent is kept exactly as it was.</p><div className="acts"><button onClick={async () => { const { makePdf, fileName } = await import('../lib/pdf'); const r = j.sent!.r as ResolvedCv; save(await makePdf(r, j.sent!.cv), fileName(r, j.sent!.cv, j.company)) }}>Download what you sent</button><button className="quiet" onClick={() => { if (confirm('Forget what was sent? The kept copy will be deleted.')) patch(j.id, { sent: undefined }) }}>I haven't sent it</button></div></div>}
    {stale(ws, j) && master && <div className="note"><p>Your master CV has changed since you made this.</p><div className="acts"><button onClick={() => { if (confirm('Start this CV again from your master? Your changes to it will be lost. The letter stays.')) { const n = newJob(getWs(), master, j); patch(j.id, { cv: n.cv, masterStamp: n.masterStamp, before: n.before, changes: n.changes }) } }}>Start again from the master</button><button className="quiet" onClick={() => patch(j.id, { masterStamp: stamp(ws, master) })}>Keep this as it is</button></div></div>}
    <section><h2>{open.length ? `${open.length} ${open.length === 1 ? 'change' : 'changes'} to review` : 'No changes waiting'}</h2>
      {open.map(c => <Card key={c.id} c={c} ws={ws} j={j} yes={() => decide([c], 'yes')} no={() => decide([c], 'no')} />)}
      <div className="acts">{safe.length > 1 && <button onClick={() => decide(safe, 'yes')}>Accept the {safe.length} that only choose and reorder</button>}
        {getAi().key ? <button className={open.length ? '' : 'main'} disabled={busy} onClick={reword}>{busy ? 'Gemini is reading…' : 'Suggest rewording with Gemini'}</button> : <p>To get rewording suggestions, <a href="#/settings">add your Gemini key</a>.</p>}</div>
      {msg && <p role="status">{msg}</p>}{err && <p className="pencil" role="alert">{err}</p>}
      {done.length > 0 && <details className="spare"><summary>{done.length} accepted</summary>{done.map(c => <div className="line" key={c.id}><p>{label(c, ws)}</p><button className="quiet" onClick={() => decide([c], 'open')}>Undo</button></div>)}</details>}
    </section>
    <section><h2>What they ask for</h2>
      <ul className="needs">{m.needs.map(n => <li key={n.name} className={n.state}><Tick on={n.state === 'proven'} title={STATE[n.state]} /><b>{n.name}</b><span>{n.must ? 'Must have' : 'Nice to have'}</span><em>{STATE[n.state]}</em><IconBtn i="x" label={`Remove ${n.name}`} onClick={() => needs(j.needs.filter(x => x.name !== n.name))} /></li>)}</ul>
      <form className="line" onSubmit={e => { e.preventDefault(); const t = add.trim(); if (t && !j.needs.some(n => n.name.toLowerCase() === t.toLowerCase())) needs([...j.needs, { name: t, must: true, terms: [] }]); setAdd('') }}><input aria-label="Add something the ad asks for" placeholder="Add something it missed" value={add} onChange={e => setAdd(e.target.value)} /><button>Add</button></form>
      <p className="small">If you have a missing skill, <a href="#/evidence">add it to your evidence</a>. If you don't, leave the gap. It's better met in the interview than invented here.</p></section>
    <section><h2>How the match adds up</h2><table className="sum"><tbody>{m.parts.map(p => <tr key={p.label}><th scope="row">{p.label}<small>{p.note}</small></th><td>{p.got} of {p.of}</td></tr>)}</tbody></table>
      <p className="small">This is vouch's own score, not one an employer will see.</p></section>
    <section><h2>The job</h2><div className="grid2"><Field label="Company"><input value={j.company} onChange={e => patch(j.id, { company: e.target.value })} /></Field><Field label="Link"><input type="url" value={j.url} onChange={e => patch(j.id, { url: e.target.value })} /></Field></div>
      {/^https?:\/\//i.test(j.url) && <a href={j.url} target="_blank" rel="noopener noreferrer">Open the job page</a>}
      <details className="spare"><summary>Read the ad</summary><p className="ad">{j.ad}</p></details>
      {!j.sent && <div className="acts"><button onClick={() => { const w = getWs(), x = w.jobs.find(y => y.id === j.id)!; patch(j.id, { sent: { at: new Date().toISOString(), r: resolve(w, x.cv), cv: structuredClone(x.cv), letter: x.letter } }) }}>Mark as sent</button><span className="small">Keeps a copy of exactly what you sent.</span></div>}</section>
  </div>
}
const fact = (ws: Workspace, id: string) => ws.entries.flatMap(e => e.facts).find(f => f.id === id)?.text ?? ''
const at = (ws: Workspace, id: string) => { const e = ws.entries.find(x => x.id === id); return e ? entryName(e) : 'a deleted entry' }
function label(c: Change, ws: Workspace): string {
  return c.kind === 'headline' ? `Headline: ${c.after}` : c.kind === 'summary' ? 'New summary' : c.kind === 'skills' ? 'Skills reordered' : c.kind === 'order' ? `Lines reordered under ${at(ws, c.entryId)}` : c.kind === 'add' ? `Added: ${fact(ws, c.factId)}` : c.after
}
function Card({ c, ws, yes, no }: { c: Change; ws: Workspace; j: Job; yes: () => void; no: () => void }) {
  const head = { headline: 'Change the headline', summary: 'Change the summary', skills: 'Reorder your skills', order: '', add: '', bullet: '' }[c.kind] || (c.kind === 'order' ? `Reorder lines under ${at(ws, c.entryId)}` : c.kind === 'add' ? `Add a line under ${at(ws, c.entryId)}` : c.kind === 'bullet' ? `Reword a line under ${at(ws, c.entryId)}` : '')
  return <article className="sheet change"><h3>{head}</h3>
    {c.kind === 'add' ? <ins>{fact(ws, c.factId)}</ins> : c.kind === 'order' ? <ol>{c.after.slice(0, 3).map(f => <li key={f}>{fact(ws, f)}</li>)}</ol>
      : c.kind === 'skills' ? <ins>{c.after.join(', ')}</ins> : <>{c.before && <del>{c.before}</del>}<ins>{c.after}</ins></>}
    <p className="small">{c.why}{c.ai && ' Written by Gemini, so check it still says what you did.'}</p>
    <div className="acts"><button className="main" onClick={yes}>Accept</button><button onClick={no}>Turn down</button></div></article>
}

function Letter({ j }: { j: Job }) {
  const { ws } = useStore(), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState(''), odd = letterCheck(ws, j), n = j.letter.trim().split(/\s+/).filter(Boolean).length
  const write = async () => {
    if (j.letter && !confirm('Replace this letter with a new draft?')) return
    setBusy(true); setErr(''); setMsg('')
    try { const r = await aiLetter(getWs(), getWs().jobs.find(x => x.id === j.id)!); patch(j.id, { letter: r.letter }); setMsg(`Drafted. Cost: ${money(r.cost)}, or nothing on a free key.`) } catch (e) { setErr(e instanceof Error ? e.message : 'That didn\'t work. Try again.') }
    setBusy(false)
  }
  return <div className="stack">
    <div className="acts">{getAi().key ? <button className={j.letter ? '' : 'main'} disabled={busy} onClick={write}>{busy ? 'Writing…' : j.letter ? 'Write a new draft' : 'Draft with Gemini'}</button> : <p><a href="#/settings">Add your Gemini key</a> to have a draft written, or write your own below.</p>}</div>
    {msg && <p role="status">{msg}</p>}{err && <p className="pencil" role="alert">{err}</p>}
    <Field label="Cover letter" hint={n ? `${n} words. Under 300 is plenty.` : undefined}><Grow rows={12} value={j.letter} onChange={e => patch(j.id, { letter: e.target.value })} /></Field>
    {odd.length > 0 && <p className="hl">Not in your evidence: {odd.join(', ')}. Fine if it describes the employer. Change it if it's about you.</p>}
    {j.letter && <div className="acts"><button onClick={async () => { try { await navigator.clipboard.writeText(j.letter); setMsg('Letter copied.') } catch { setErr('Copying was blocked. Select the text and copy it.') } }}>Copy letter</button></div>}
  </div>
}
