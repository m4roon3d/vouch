import { useEffect, useMemo, useRef, useState } from 'react'
import { aiLetter, aiReadAd, aiTailor, getAi, letterCheck, money } from '../lib/ai'
import { apply, match, newJob, readAd, stamp, suggest, type Match, type NeedState } from '../lib/match'
import { resolve, type ResolvedCv } from '../lib/resolve'
import { getWs, update, useStore } from '../lib/store'
import type { Change, Job, MasterCv, Stage, Workspace } from '../lib/types'
import { ago, bookmarklet, dayOf, due, knownAt, readKith, move, plusDays, readDraft, since, STAGE, STAGES, toKith } from '../lib/tracker'
import { newMaster } from '../lib/resolve'
import { personName } from '../lib/store'
import { Desk, Missing } from './Editor'
import { Prep } from './Prep'
import { Field, Grow, IconBtn, Score, Tick, entryName, go, save } from './bits'

const day = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const patch = (id: string, p: Partial<Job> | ((j: Job) => Partial<Job>)) => update(w => ({ ...w, jobs: w.jobs.map(j => j.id === id ? { ...j, ...(typeof p === 'function' ? p(j) : p) } : j) }))
const stale = (ws: Workspace, j: Job) => { const m = ws.masters.find(x => x.id === j.masterId); return !!m && !j.sent && stamp(ws, m) !== j.masterStamp }

const shift = (id: string, stage: Stage) => update(w => ({ ...w, jobs: w.jobs.map(j => j.id === id ? move(w, j, stage) : j) }))
const scoreOf = (ws: Workspace, j: Job) => j.needs.length ? match(ws, resolve(ws, j.cv), j).score : null
const date = (d: string) => new Date(d + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const chase = (j: Job) => `mailto:${encodeURIComponent(j.contact.email).replace('%40', '@')}?subject=${encodeURIComponent(`Following up: ${j.title}`)}`
const StagePick = ({ j }: { j: Job }) => <select aria-label={`Stage for ${j.title}`} value={j.stage} onChange={e => shift(j.id, e.target.value as Stage)}>{STAGES.map(s => <option key={s} value={s}>{STAGE[s]}</option>)}</select>

export function Jobs() {
  const { ws } = useStore(), now = due(ws.jobs), live = ws.jobs.filter(j => j.stage !== 'closed')
  const count = (s: Stage) => ws.jobs.filter(j => j.stage === s).length, talks = count('interview') + count('screening')
  return <main className="page">
    <div className="top"><h1>{!ws.jobs.length ? 'Jobs' : `${live.length} open ${live.length === 1 ? 'job' : 'jobs'}${talks ? `, ${talks} in conversation` : ''}`}</h1><button className="main" onClick={() => go('job/new')}>Add a job</button></div>
    {!ws.jobs.length && <><p className="lede">Paste a job ad, or save one from any site. vouch makes a CV for it, shows how well it matches, and reminds you to follow up.</p><p>Set up one-tap saving in <a href="#/settings">Settings</a>.</p></>}
    {now.length > 0 && <section className="today"><h2>{now.length === 1 ? 'One follow-up is due' : `${now.length} follow-ups are due`}</h2>{now.map(j => <div key={j.id} className="chase"><p><a href={'#/job/' + j.id}>{[j.title, j.company].filter(Boolean).join(', ')}</a><small>{`${STAGE[j.stage]} ${ago(since(j))}.`}{j.contact.name && ` ${j.contact.name} is your contact.`}</small></p>
      <div className="acts">{j.contact.email && <a className="btn main" href={chase(j)}>Write to {j.contact.name.split(' ')[0] || 'them'}</a>}<button onClick={() => patch(j.id, { followUp: '' })}>Done</button><button className="quiet" onClick={() => patch(j.id, { followUp: plusDays(7) })}>In a week</button></div></div>)}</section>}
    {ws.jobs.length > 0 && <div className="stages">{STAGES.map(s => { const list = ws.jobs.filter(j => j.stage === s).sort((a, b) => since(b).localeCompare(since(a)))
      return <section key={s} className={list.length ? '' : 'none'}><h2>{STAGE[s]}<span>{list.length}</span></h2>{list.map(j => <Row key={j.id} j={j} ws={ws} />)}</section> })}</div>}
    {ws.jobs.length > 0 && <Kith />}
  </main>
}
function Row({ j, ws }: { j: Job; ws: Workspace }) {
  const n = j.changes.filter(c => c.state === 'open').length, k = knownAt(ws.known, j.company)
  return <article className="sheet job"><a href={'#/job/' + j.id}><b className="n">{scoreOf(ws, j) ?? '–'}</b><span><h3>{j.title || 'Untitled job'}</h3><small>{[j.company, ago(since(j))].filter(Boolean).join(', ')}</small></span></a>
    {j.followUp && <p className={j.followUp <= dayOf() ? 'pencil' : 'small'}>Follow up {date(j.followUp)}</p>}
    {k.length > 0 && <p className="small">You know {k[0].name}{k.length > 1 ? ` and ${k.length - 1} more` : ''} there</p>}
    {n > 0 && j.stage === 'saved' && <p className="small">{n} {n === 1 ? 'change' : 'changes'} to review</p>}
    <StagePick j={j} /></article>
}
const KITH = 'https://claude.ai/artifact/N48k5wGe9jFxkACmgwStxb'
function Kith() {
  const { ws, link } = useStore(), [msg, setMsg] = useState(''), [show, setShow] = useState('')
  return <details className="sheet kith"><summary><b>Kith and Claude</b><span>{link ? 'Reading your jobs from Google Drive' : 'Needs Google Drive'}</span></summary>
    {link ? <p>Kith reads your jobs from the file vouch keeps in Google Drive, so there's nothing to copy. Open Kith and go to <b>Pipelines</b>. Move a card there and tap <b>Send to vouch</b> to bring the change back, along with who you know at each company.</p>
      : <p><a href="#/settings">Save this profile to Google Drive</a> and Kith can read your jobs by itself.</p>}
    <p>Claude can read the same file. Try asking it "Which of my vouch jobs need a follow-up this week?"</p>
    <div className="acts"><a className="btn main" href={KITH} target="_blank" rel="noopener noreferrer">Open Kith</a></div>
    {ws.known.length > 0 && <p>{ws.known.length} {ws.known.length === 1 ? 'person' : 'people'} from Kith loaded. <button className="quiet" onClick={() => update(w => ({ ...w, known: [] }))}>Remove them</button></p>}
    <details className="spare"><summary>Not using Google Drive?</summary><p>Copy your jobs, then in Kith open Contacts, tap <b>Restore</b> and paste.</p><div className="acts"><button onClick={async () => { const out = toKith(ws.jobs, j => scoreOf(ws, j)); setShow('')
      try { await navigator.clipboard.writeText(out.json); setMsg('Copied. Now paste it into Kith\'s Restore box.') } catch { setShow(out.json); setMsg('Copying was blocked, so select the text below and copy it.') }
      update(w => ({ ...w, jobs: w.jobs.map(j => out.people.includes(j.id) ? { ...j, inKith: true } : j) })) }}>Copy jobs for Kith</button></div>
      {show && <textarea readOnly rows={4} value={show} aria-label="Jobs for Kith" onFocus={e => e.target.select()} />}{msg && <p role="status">{msg}</p>}</details></details>
}
/** Changes sent over from Kith. Like any link they're only shown, never applied, until the person presses the button. */
export function FromKith({ raw }: { raw: string }) {
  const s = useStore(), d = useMemo(() => readKith(raw), [raw]), who = personName(s.people.find(p => p.id === s.active))
  const moves = (d?.moves ?? []).flatMap(m => { const j = s.ws.jobs.find(x => x.id.replace(/[^A-Za-z0-9_-]/g, '') === m.id); return j && j.stage !== m.stage ? [{ j, stage: m.stage }] : [] }), fresh = (d?.people ?? []).filter(p => !s.ws.known.some(k => k.name === p.name && k.company === p.company))
  const [done, setDone] = useState(false)
  if (done) return <main className="page narrow"><h1>vouch is up to date</h1><div className="acts"><button className="main" onClick={() => go('jobs')}>See your jobs</button></div></main>
  if (!d || (!moves.length && !fresh.length)) return <main className="page narrow"><h1>{d ? 'Nothing new from Kith' : 'That link didn\'t work'}</h1><p>{d ? `${who}'s profile already has all of this. If you expected changes, switch to the right profile at the top.` : 'Go back to Kith and tap Send to vouch again.'}</p><div className="acts"><button className="main" onClick={() => go('jobs')}>See your jobs</button></div></main>
  return <main className="page narrow"><h1>Update vouch from Kith?</h1><p>This goes into {who}'s profile. Nothing changes until you press the button.</p>
    {moves.length > 0 && <section className="sheet"><h2>{moves.length} {moves.length === 1 ? 'job' : 'jobs'} moved</h2><ul className="plain">{moves.map(m => <li key={m.j.id}><b>{[m.j.title, m.j.company].filter(Boolean).join(', ')}</b>: {STAGE[m.j.stage]} to {STAGE[m.stage]}</li>)}</ul></section>}
    {fresh.length > 0 && <section className="sheet"><h2>{fresh.length} {fresh.length === 1 ? 'person' : 'people'} you know</h2><ul className="plain">{fresh.map((p, i) => <li key={i}>{[p.name, p.role, p.company].filter(Boolean).join(', ')}</li>)}</ul></section>}
    <div className="acts"><button className="main" onClick={() => { update(w => ({ ...w, known: [...w.known, ...fresh], jobs: w.jobs.map(j => { const m = moves.find(x => x.j.id === j.id); return m ? move(w, j, m.stage) : j }) })); setDone(true) }}>Update vouch</button><button onClick={() => go('jobs')}>Not now</button></div></main>
}
/** Ways to get a job into vouch without copying and pasting. */
export function Saving() {
  const ref = useRef<HTMLAnchorElement>(null), [msg, setMsg] = useState(''), code = useMemo(() => bookmarklet(location.origin + location.pathname), [])
  useEffect(() => { ref.current?.setAttribute('href', code) }, [code]) // React refuses script links, and this one is ours
  return <section className="sheet"><h2>Save jobs from other sites</h2>
    <h3>On a computer</h3><p>Drag this button to your bookmarks bar. On any job page, click it, and vouch opens with the job filled in for you to check.</p>
    <div className="acts"><a ref={ref} className="btn main" onClick={e => { e.preventDefault(); setMsg('Drag it to your bookmarks bar instead of clicking it here.') }}>Save to vouch</a><button className="quiet" onClick={async () => { try { await navigator.clipboard.writeText(code); setMsg('Copied. Make a new bookmark and paste this as its address.') } catch { setMsg('Copying was blocked by the browser.') } }}>Copy it instead</button></div>
    <h3>On an Android phone</h3><p>In Chrome's menu, choose <b>Add to Home screen</b>, then <b>Install</b>. After that, vouch appears when you share a job from LinkedIn, Naukri or your browser.</p>
    <h3>From shoreless.dev</h3><p>Tap <b>Tailor CV</b> on any job there.</p>{msg && <p role="status">{msg}</p>}</section>
}

export function NewJob({ from, draft }: { from?: string; draft?: string }) {
  const s = useStore(), { ws } = s, d = useMemo(() => draft ? readDraft(draft) : null, [draft]), [mid, setMid] = useState(ws.masters.some(m => m.id === from) ? from! : ws.masters[0]?.id ?? '')
  const [ad, setAd] = useState(d?.ad ?? ''), [title, setTitle] = useState(d?.title ?? ''), [company, setCompany] = useState(d?.company ?? ''), [url, setUrl] = useState(d?.url ?? ''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const ai = getAi(), [useAi, setUseAi] = useState(!!ai.key), long = ad.trim().length >= 80, dupe = url && ws.jobs.find(j => j.url === url.trim())
  const make = async (withAi: boolean) => {
    setBusy(true); setErr('')
    try {
      const plain = long ? readAd(ad) : { needs: (d?.stack ?? []).map(name => ({ name, must: true, terms: [] })), years: null, title: '' }, got = withAi && long ? await aiReadAd(ad) : null, w = getWs()
      const j = newJob(w, w.masters.find(m => m.id === mid) ?? { ...newMaster(w), id: '', entries: [] }, { ad: ad.trim().slice(0, 20000), url: url.trim(), place: d?.place ?? '', title: title.trim() || got?.title || plain.title, company: company.trim() || got?.company || '', needs: got?.needs.length ? got.needs : plain.needs, years: got ? got.years ?? plain.years : plain.years, readBy: got?.needs.length ? 'ai' : 'rules' })
      update(x => ({ ...x, jobs: [...x.jobs, j] })); go('job/' + j.id)
    } catch (e) { setErr(e instanceof Error ? e.message : 'That didn\'t work. Try again.'); setBusy(false) }
  }
  return <main className="page narrow"><h1>{d ? 'Save this job?' : 'Add a job'}</h1>
    {draft && !d && <p className="pencil">The job didn't come through. Fill it in below.</p>}
    {d && <p>Check the details. Nothing is saved until you press the button.{s.people.length > 1 && ` It goes into ${personName(s.people.find(p => p.id === s.active))}'s profile.`}</p>}
    {dupe && <p className="hl">You've already saved this one. <a href={'#/job/' + dupe.id}>Open it</a></p>}
    <form className="sheet" onSubmit={e => { e.preventDefault(); void make(useAi) }}>
      <div className="grid2"><Field label="Job title"><input required={!long} value={title} onChange={e => setTitle(e.target.value)} /></Field><Field label="Company"><input value={company} onChange={e => setCompany(e.target.value)} /></Field>
        <Field label="Link to the job"><input type="url" placeholder="https://" value={url} onChange={e => setUrl(e.target.value)} /></Field>
        {ws.masters.length > 1 && <Field label="Start from"><select value={mid} onChange={e => setMid(e.target.value)}>{ws.masters.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}</div>
      <Field label="The job ad" hint={long ? undefined : d?.stack.length ? `Without it, vouch matches on what shoreless.dev found: ${d.stack.join(', ')}. Paste the full ad for a better match.` : 'Paste all of it for a match score. You can add it later.'}><textarea rows={9} value={ad} onChange={e => { setAd(e.target.value); if (!title) setTitle(readAd(e.target.value).title) }} /></Field>
      {long && (ai.key ? <label className="tickbox"><input type="checkbox" checked={useAi} onChange={e => setUseAi(e.target.checked)} /><span>Read the ad with Gemini. It understands any field of work. Without it, vouch looks for about 120 common skills.</span></label>
        : <p className="small">vouch will look for about 120 common skills. <a href="#/settings">Add your Gemini key</a> to have any kind of job ad read in full.</p>)}
      {!ws.masters.length && <p className="small">You don't have a master CV yet, so this is saved without one.</p>}
      {err && <p className="pencil" role="alert">{err}</p>}
      <div className="acts"><button className="main" disabled={busy || (!long && !title.trim())}>{busy ? 'Reading the ad…' : long && ws.masters.length ? 'Create tailored CV' : 'Save job'}</button>{err && useAi && <button type="button" onClick={() => void make(false)}>Carry on without Gemini</button>}</div>
    </form></main>
}

export function JobDesk({ id }: { id: string }) {
  const { ws } = useStore(), j = ws.jobs.find(x => x.id === id)
  if (!j) return <Missing what="job" />
  const m = match(ws, resolve(ws, j.cv), j)
  return <Desk cv={j.cv} company={j.company} title={j.title} onTitle={title => patch(id, { title })} set={p => patch(id, x => ({ cv: { ...x.cv, ...p, updatedAt: new Date().toISOString() } }))}
    before={[{ key: 'match', label: 'Match', node: <MatchTab j={j} m={m} /> }, { key: 'track', label: 'Track', node: <Track j={j} /> }]} after={[{ key: 'letter', label: 'Letter', node: <Letter j={j} /> }, { key: 'prep', label: 'Prep', node: <Prep j={j} /> }]} />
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
    <div><Score n={j.needs.length ? m.score : null} label="Match" big /><p className="small">{!j.needs.length ? 'Paste the job ad below to get a score.' : m.score === j.before ? 'The same as your master CV so far.' : `Your master CV scored ${j.before} for this job.`}</p></div>
    {j.sent && <div className="note"><p>Sent on {day(j.sent.at)}. What you sent is kept exactly as it was.</p><div className="acts"><button onClick={async () => { const { makePdf, fileName } = await import('../lib/pdf'); const r = j.sent!.r as ResolvedCv; save(await makePdf(r, j.sent!.cv), fileName(r, j.sent!.cv, j.company)) }}>Download what you sent</button><button className="quiet" onClick={() => { if (confirm('Forget what was sent? The kept copy will be deleted.')) patch(j.id, { sent: undefined }) }}>I haven't sent it</button></div></div>}
    {!master && !j.cv.entries.length && ws.masters.length > 0 && <div className="note"><p>This job has no CV yet.</p><div className="acts">{ws.masters.map(x => <button key={x.id} onClick={() => { const n = newJob(getWs(), x, j); patch(j.id, { cv: n.cv, masterId: x.id, masterStamp: n.masterStamp, before: n.before, changes: n.changes }) }}>Start from {x.name}</button>)}</div></div>}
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
    <AdText key={j.id} j={j} />
  </div>
}
function AdText({ j }: { j: Job }) {
  const [t, setT] = useState(j.ad), [busy, setBusy] = useState(false), [msg, setMsg] = useState('')
  const read = async (withAi: boolean) => {
    setBusy(true); setMsg('')
    try {
      const plain = readAd(t), got = withAi ? await aiReadAd(t) : null, needs = got?.needs.length ? got.needs : plain.needs
      update(w => ({ ...w, jobs: w.jobs.map(x => { if (x.id !== j.id) return x
        const n: Job = { ...x, ad: t.trim().slice(0, 20000), needs, years: got?.years ?? plain.years, readBy: got?.needs.length ? 'ai' : 'rules', company: x.company || got?.company || '' }, m = w.masters.find(y => y.id === x.masterId)
        return { ...n, before: m ? match(w, resolve(w, m), n).score : 0, changes: [...x.changes.filter(c => c.ai || c.state !== 'open'), ...suggest(w, n, n.cv)] } }) }))
      setMsg(needs.length ? `Found ${needs.length} things they ask for.${got ? ` Cost: ${money(got.cost)}, or nothing on a free key.` : ''}` : 'No known skills were found. Add them above by hand.')
    } catch (e) { setMsg(e instanceof Error ? e.message : 'That didn\'t work. Try again.') }
    setBusy(false)
  }
  const on = t.trim().length >= 80 && !busy
  return <details className="sheet" open={!j.ad}><summary><b>The job ad</b><span>{j.ad ? (j.readBy === 'ai' ? 'Read by Gemini' : 'Read by vouch') : 'Not added yet'}</span></summary>
    <Field label="Paste the whole ad"><textarea rows={8} value={t} onChange={e => setT(e.target.value)} /></Field>
    <div className="acts"><button disabled={!on} onClick={() => void read(false)}>{busy ? 'Reading…' : 'Read the ad'}</button>{getAi().key && <button disabled={!on} onClick={() => void read(true)}>Read with Gemini</button>}</div>{msg && <p role="status">{msg}</p>}</details>
}
function Track({ j }: { j: Job }) {
  const { ws } = useStore(), k = knownAt(ws.known, j.company), c = j.contact, setC = (p: Partial<Job['contact']>) => patch(j.id, { contact: { ...c, ...p } })
  return <div className="stack">
    <section className="sheet"><div className="grid2"><Field label="Stage" hint={j.stage === 'saved' ? 'Moving to Applied keeps a copy of this CV and sets a reminder for a week later.' : undefined}><StagePick j={j} /></Field>
      <Field label="Follow up on"><input type="date" value={j.followUp} onChange={e => patch(j.id, { followUp: e.target.value })} /></Field></div>
      <div className="acts"><button className="quiet" onClick={() => patch(j.id, { followUp: plusDays(3) })}>In 3 days</button><button className="quiet" onClick={() => patch(j.id, { followUp: plusDays(7) })}>In a week</button>{j.followUp && <button className="quiet" onClick={() => patch(j.id, { followUp: '' })}>No reminder</button>}</div></section>
    {k.length > 0 && <section className="note"><p><b>People you know at {j.company}</b></p>{k.slice(0, 6).map((p, i) => <div className="line" key={i}><p>{[p.name, p.role].filter(Boolean).join(', ')}</p><button className="quiet" onClick={() => setC({ name: p.name, role: p.role })}>Make contact</button></div>)}</section>}
    <section className="sheet"><h2>Your contact there</h2><div className="grid2"><Field label="Name"><input value={c.name} onChange={e => setC({ name: e.target.value })} /></Field><Field label="Role"><input value={c.role} placeholder="Recruiter" onChange={e => setC({ role: e.target.value })} /></Field><Field label="Email"><input type="email" value={c.email} onChange={e => setC({ email: e.target.value })} /></Field></div>{c.email && <div className="acts"><a className="btn" href={chase(j)}>Write to {c.name.split(' ')[0] || 'them'}</a></div>}</section>
    <section className="sheet"><h2>The job</h2><div className="grid2"><Field label="Company"><input value={j.company} onChange={e => patch(j.id, { company: e.target.value })} /></Field><Field label="Place"><input value={j.place} onChange={e => patch(j.id, { place: e.target.value })} /></Field><Field label="Link"><input type="url" value={j.url} onChange={e => patch(j.id, { url: e.target.value })} /></Field></div>{/^https?:\/\//i.test(j.url) && <p><a href={j.url} target="_blank" rel="noopener noreferrer">Open the job page</a></p>}
      <Field label="Notes"><Grow rows={3} value={j.notes} onChange={e => patch(j.id, { notes: e.target.value })} placeholder="Salary discussed, who you met, what to ask next" /></Field></section>
    <section><h2>History</h2><ul className="plain">{[...j.log].reverse().map((l, i) => <li key={i}>{STAGE[l.stage]}, {day(l.at)}</li>)}</ul></section>
    <div className="acts"><button className="quiet" onClick={() => { if (confirm(`Delete "${j.title}", its CV and its letter?${j.sent ? ' This includes the copy of what you sent.' : ''}`)) { update(w => ({ ...w, jobs: w.jobs.filter(x => x.id !== j.id) })); go('jobs') } }}>Delete this job</button></div>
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
    {j.letter && <div className="acts"><button onClick={async () => { try { await navigator.clipboard.writeText(j.letter); setMsg('Letter copied.') } catch { setErr('Copying was blocked. Select the text and copy it.') } }}>Copy letter</button><button onClick={async () => { const [{ letterDocx, toBlob }, { fileName }] = await Promise.all([import('../lib/word'), import('../lib/pdf')]); const r = resolve(ws, j.cv); save(await toBlob(letterDocx(r, j.cv, j.letter)), fileName(r, j.cv, `${j.company} letter`.trim()).replace(/ (CV|Resume|Lebenslauf)?\.pdf$/i, '.docx')) }}>Download as Word</button></div>}
  </div>
}
