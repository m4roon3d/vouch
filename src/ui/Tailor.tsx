import { useEffect, useRef, useState } from 'react'
import { aiReadAd, aiTailor, blanksIn, getAi, money } from '../lib/ai'
import { match, newJob, readAd, stamp, suggest, terms, type Match, type NeedState } from '../lib/match'
import { answer, decide, diff, gain, lacks, places, plainStarters, questions, setLack, worth, type Question } from '../lib/plan'
import { resolve, type ResolvedCv } from '../lib/resolve'
import { hasAny } from '../lib/skills'
import { getWs, update, useStore } from '../lib/store'
import type { Change, Job, Workspace } from '../lib/types'
import { unanswer } from '../lib/undo'
import { Fill } from './Fixes'
import { Field, Grow, IconBtn, Tick, entryName, save } from './bits'

/** Jobs just made with Gemini, so their changes are prepared without another tap. */
export const fresh = new Set<string>()
export const patch = (id: string, p: Partial<Job> | ((j: Job) => Partial<Job>)) => update(w => ({ ...w, jobs: w.jobs.map(j => j.id === id ? { ...j, ...(typeof p === 'function' ? p(j) : p) } : j) }))
const stale = (ws: Workspace, j: Job) => { const m = ws.masters.find(x => x.id === j.masterId); return !!m && !j.sent && stamp(ws, m) !== j.masterStamp }
const day = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const plus = (n: number) => n > 0 ? `+${n}` : ''
const fact = (ws: Workspace, id: string) => ws.entries.flatMap(e => e.facts).find(f => f.id === id)?.text ?? ''
const at = (ws: Workspace, id: string) => { const e = ws.entries.find(x => x.id === id); return e ? entryName(e) : 'a deleted entry' }
const label = (c: Change, ws: Workspace) => c.kind === 'headline' ? `Headline: ${c.after}` : c.kind === 'summary' ? 'New summary' : c.kind === 'skills' ? 'Skills reordered' : c.kind === 'order' ? `Lines reordered under ${at(ws, c.entryId)}` : c.kind === 'add' ? `Added: ${fact(ws, c.factId)}` : c.after
const STATE: Record<NeedState, string> = { proven: 'Shown', listed: 'Only listed', evidence: 'In your evidence', missing: 'Missing' }

const Diff = ({ a, b }: { a: string; b: string }) => <p className="diff">{diff(a, b).map((x, i) => <span key={i}>{x.add ? <ins>{x.t}</ins> : x.t} </span>)}</p>
/** Where the score is, where approving takes it, and how far the questions could. */
function Climb({ now, ready, ask, before }: { now: number; ready: number; ask: number; before: number }) {
  return <div className="climb"><p className="climbn"><b>{now}</b><span>{ready + ask > 0 ? <>match now{ready > 0 && <>, <strong>{now + ready}</strong> once you approve</>}{ask > 0 && <>, up to <strong>{Math.min(100, now + ready + ask)}</strong> with your answers</>}</> : now > before ? `match, up from ${before} on your master CV` : 'match'}</span></p>
    <div className="track" aria-hidden="true"><i style={{ width: `${now}%` }} /><i className="rdy" style={{ width: `${ready}%` }} /><i className="may" style={{ width: `${Math.min(ask, 100 - now - ready)}%` }} /></div></div>
}

export function Tailor({ j, m }: { j: Job; m: Match }) {
  const { ws } = useStore(), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [undo, setUndo] = useState<(() => void) | null>(null), [later, setLater] = useState<string[]>([]), [pick, setPick] = useState(''), [add, setAdd] = useState(''), ask = useRef<HTMLElement>(null)
  const key = !!getAi().key, open = j.changes.filter(c => c.state === 'open'), ready = open.filter(c => !c.ask), done = j.changes.filter(c => c.state === 'yes'), titles = open.filter(c => c.ask && !c.claims)
  const qs = questions(ws, j, m), up = gain(ws, j, ready), could = worth(j, m, qs.flatMap(q => q.change?.claims ?? [q.need.name])) + (titles.length ? Math.max(0, gain(ws, j, titles)) : 0)
  const queue: { id: string; q?: Question; c?: Change }[] = [...titles.map(c => ({ id: c.id, c })), ...qs.map(q => ({ id: q.need.name, q }))], left = queue.filter(x => !later.includes(x.id)), cur = queue.find(x => x.id === pick) ?? left[0]
  const say = (t: string, back?: () => void) => { setMsg(t); setErr(''); setUndo(() => back ? () => { back(); setMsg('Put back.'); setUndo(null) } : null) }
  const settle = (cs: Change[], state: Change['state'], t: string) => { update(w => decide(w, j.id, cs, state)); setPick(''); say(t, state === 'open' ? undefined : () => update(w => { const now = w.jobs.find(x => x.id === j.id)!; return decide(w, j.id, now.changes.filter(c => cs.some(x => x.id === c.id)), 'open') })) }
  const run = async () => {
    setBusy(true); setErr(''); setMsg(''); setUndo(null)
    try {
      const r = await aiTailor(getWs(), getWs().jobs.find(x => x.id === j.id)!)
      patch(j.id, x => ({ changes: [...x.changes.filter(c => !(c.ai && c.state === 'open')), ...r.changes.filter(c => !x.changes.some(o => o.state === 'no' && o.kind === c.kind && 'after' in o && 'after' in c && String(o.after) === String(c.after)))], starters: { ...x.starters, ...r.starters } })); setLater([])
      setMsg(`${r.changes.length ? 'Ready for you to check.' : 'Gemini had nothing to improve.'}${r.dropped ? ` ${r.dropped} ${r.dropped === 1 ? 'idea was' : 'ideas were'} thrown away for changing the facts.` : ''} Cost: ${money(r.cost)}, or nothing on a free key.`)
    } catch (e) { setErr(e instanceof Error ? e.message : 'That didn\'t work. Try again.') }
    setBusy(false)
  }
  useEffect(() => { if (fresh.delete(j.id)) void run() }, []) // eslint-disable-line
  const needs = (n: Job['needs']) => patch(j.id, x => ({ needs: n, changes: [...x.changes.filter(c => c.ai || c.state !== 'open'), ...suggest(getWs(), { ...x, needs: n }, x.cv).filter(c => !x.changes.some(o => o.state === 'no' && o.kind === c.kind && ('factId' in o ? 'factId' in c && o.factId === c.factId : 'entryId' in o ? 'entryId' in c && o.entryId === c.entryId : true)))] }))
  const used = (q: Question, entryId: string, text: string) => { const was = getWs(), job = was.jobs.find(x => x.id === j.id)!, r = answer(was, j.id, q.need, entryId, text); update(() => r.ws); setPick(''); say(`${q.need.name} is on this CV and in your evidence.`, () => update(w => unanswer(w, was, job, r.factId))) }
  const never = (q: Question) => { update(w => setLack(w, q.need.name, true)); setPick(''); say(`Noted. vouch won't ask about ${q.need.name} again.`, () => update(w => setLack(w, q.need.name, false))) }
  const skip = (id: string) => { setLater(l => [...l.filter(x => x !== id), id]); setPick('') }
  const fix = (name: string) => { const x = queue.find(x => x.q && (x.q.need.name === name || x.q.change?.claims?.includes(name))); if (x) { setPick(x.id); setTimeout(() => ask.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })) } }
  const shows = (n: Job['needs'][0]) => ready.filter(c => c.kind === 'add' ? hasAny([fact(ws, c.factId), ...(ws.entries.flatMap(e => e.facts).find(f => f.id === c.factId)?.also ?? [])].join('\n'), terms(n)) : c.kind === 'bullet' && hasAny(c.after, terms(n))).slice(0, 1)
  const master = ws.masters.find(x => x.id === j.masterId), gaps = m.needs.filter(n => n.state !== 'proven' && lacks(ws, n.name)), prepared = j.changes.some(c => c.ai) || !!j.starters
  return <div className="stack">
    {j.needs.length ? <Climb now={m.score} ready={Math.max(0, up)} ask={could} before={j.before} /> : <p>Paste the job ad below to get a score.</p>}
    {j.sent && <div className="note"><p>Sent on {day(j.sent.at)}. What you sent is kept exactly as it was.</p><div className="acts"><button onClick={async () => { const { makePdf, fileName } = await import('../lib/pdf'); const r = j.sent!.r as ResolvedCv; save(await makePdf(r, j.sent!.cv), fileName(r, j.sent!.cv, j.company)) }}>Download what you sent</button><button className="quiet" onClick={() => { if (confirm('Forget what was sent? The kept copy will be deleted.')) patch(j.id, { sent: undefined }) }}>I haven't sent it</button></div></div>}
    {!master && !j.cv.entries.length && ws.masters.length > 0 && <div className="note"><p>This job has no CV yet.</p><div className="acts">{ws.masters.map(x => <button key={x.id} onClick={() => { const n = newJob(getWs(), x, j); patch(j.id, { cv: n.cv, masterId: x.id, masterStamp: n.masterStamp, before: n.before, changes: n.changes }) }}>Start from {x.name}</button>)}</div></div>}
    {stale(ws, j) && master && <div className="note"><p>Your master CV has changed since you made this.</p><div className="acts"><button onClick={() => { if (confirm('Start this CV again from your master? Your changes to it will be lost. The letter stays.')) { const n = newJob(getWs(), master, j); patch(j.id, { cv: n.cv, masterStamp: n.masterStamp, before: n.before, changes: n.changes }) } }}>Start again from the master</button><button className="quiet" onClick={() => patch(j.id, { masterStamp: stamp(ws, master) })}>Keep this as it is</button></div></div>}

    {j.needs.length > 0 && <div className="fixbar"><div className="acts">
      {key && !prepared && <button className="main" disabled={busy} onClick={() => void run()}>{busy ? 'Gemini is tailoring…' : 'Prepare my changes'}</button>}
      {ready.length > 0 && <button className={key && !prepared ? '' : 'main'} disabled={busy} onClick={() => settle(ready, 'yes', `${ready.length} ${ready.length === 1 ? 'change' : 'changes'} approved.`)}>{ready.length === 1 ? 'Approve it' : `Approve all ${ready.length}`}{up > 0 && ` (${plus(up)})`}</button>}
      {key && prepared && <button className="quiet" disabled={busy} onClick={() => void run()}>{busy ? 'Gemini is tailoring…' : 'Look again with Gemini'}</button>}</div>
      {ready.length > 0 && up <= 0 && <p className="small">These don't move the score, but they make the CV read better for this job.</p>}
      {!key && <p className="small"><a href="#/settings">Add your Gemini key</a> and vouch prepares rewordings for every line. The questions below work without it.</p>}
      {msg && <p role="status">{msg} {undo && <button className="quiet" onClick={undo}>Undo</button>}</p>}{err && <p className="pencil" role="alert">{err}</p>}</div>}

    {cur && <section ref={ask} className="sheet quick" aria-label="Quick question"><p className="small">{left.length > 1 ? `${left.length} quick questions` : 'One quick question'}</p>
      {cur.c ? <><h2>Use "{'after' in cur.c ? String(cur.c.after) : ''}" as your headline? <Pts n={gain(ws, j, [cur.c])} /></h2><p>{cur.c.why}</p><div className="acts"><button className="main" onClick={() => settle([cur.c!], 'yes', 'Headline changed.')}>Yes, that's fair</button><button onClick={() => settle([cur.c!], 'no', 'Headline left as it is.')}>No, keep mine</button><button className="quiet" onClick={() => skip(cur.id)}>Later</button></div></>
        : cur.q && <Quick key={cur.id + cur.q.kind + (cur.q.change?.id ?? '')} q={cur.q} j={j} ws={ws} yes={c => settle([c], 'yes', `Confirmed. This line now says ${c.claims?.join(' and ')}.`)} no={c => settle([c], 'no', 'Line left as it is.')} used={(e, t) => used(cur.q!, e, t)} never={() => never(cur.q!)} later={() => skip(cur.id)} />}</section>}
    {!cur && queue.length > 0 && <p className="small">{queue.length} {queue.length === 1 ? 'question' : 'questions'} put off. <button className="quiet" onClick={() => setLater([])}>Ask me now</button></p>}

    {!queue.length && !ready.length && done.length > 0 && j.needs.length > 0 && <div className="note"><p><b>{gaps.length ? 'This is your honest best for this job.' : 'Your CV shows everything they ask for.'}</b> {m.score > j.before ? `You took it from ${j.before} to ${m.score}. ` : ''}Read it once in <b>Preview</b> before you send it.</p></div>}

    {ready.length > 0 && <section><h2>{ready.length === 1 ? 'Ready to approve' : `${ready.length} ready to approve`}</h2>{ready.map(c => <Ready key={c.id} c={c} ws={ws} n={gain(ws, j, [c])} yes={() => settle([c], 'yes', 'Approved.')} no={() => settle([c], 'no', 'Turned down.')} />)}</section>}
    {done.length > 0 && <details className="spare"><summary>{done.length} approved</summary>{done.map(c => <div className="line" key={c.id}><p>{label(c, ws)}</p><button className="quiet" onClick={() => settle([c], 'open', 'Put back.')}>Undo</button></div>)}</details>}

    <section><h2>What they ask for</h2>
      <ul className="needs">{m.needs.map(n => { const c = shows(n), no = lacks(ws, n.name), q = qs.some(q => q.need.name === n.name || q.change?.claims?.includes(n.name))
        return <li key={n.name} className={n.state}><Tick on={n.state === 'proven'} title={STATE[n.state]} /><b>{n.name}</b><span>{n.must ? 'Must have' : 'Nice to have'}</span>
          {n.state === 'proven' ? <em>Shown</em> : no ? <button className="quiet" onClick={() => update(w => setLack(w, n.name, false))} title="Ask me again">You don't have it</button> : c.length ? <button onClick={() => settle(c, 'yes', `${n.name} is now shown.`)}>Approve {plus(gain(ws, j, c))}</button> : q ? <button onClick={() => fix(n.name)}>Fix {plus(worth(j, m, [n.name]))}</button> : <em>{STATE[n.state]}</em>}
          <IconBtn i="x" label={`Remove ${n.name}`} onClick={() => needs(j.needs.filter(x => x.name !== n.name))} /></li> })}</ul>
      <form className="line" onSubmit={e => { e.preventDefault(); const t = add.trim(); if (t && !j.needs.some(n => n.name.toLowerCase() === t.toLowerCase())) needs([...j.needs, { name: t, must: true, terms: [] }]); setAdd('') }}><input aria-label="Add something the ad asks for" placeholder="Add something it missed" value={add} onChange={e => setAdd(e.target.value)} /><button>Add</button></form>
      {gaps.length > 0 && <p className="small">You told vouch you don't have {gaps.map(n => n.name).join(', ')}. The <b>Prep</b> tab helps you answer for {gaps.length === 1 ? 'it' : 'them'} in the interview.</p>}</section>
    <section><h2>How the match adds up</h2><table className="sum"><tbody>{m.parts.map(p => <tr key={p.label}><th scope="row">{p.label}<small>{p.note}</small></th><td>{p.got} of {p.of}</td></tr>)}</tbody></table>
      <p className="small">This is vouch's own score, not one an employer will see.</p></section>
    <AdText j={j} />
  </div>
}
const Pts = ({ n }: { n: number }) => n > 0 ? <em className="pts">+{n}</em> : null

/** One question about one skill. Yes, a place and one real detail is all it takes. */
function Quick({ q, j, ws, yes, no, used, never, later }: { q: Question; j: Job; ws: Workspace; yes: (c: Change) => void; no: (c: Change) => void; used: (entryId: string, text: string) => void; never: () => void; later: () => void }) {
  const st = j.starters?.[q.need.name], spots = places(ws, st?.entryId), lines = [...(st?.lines ?? []), ...plainStarters(q.need.name)], [spot, setSpot] = useState(''), [n, setN] = useState(0), [own, setOwn] = useState<string | null>(null), c = q.change
  const must = q.need.must ? 'They list it as a must-have.' : 'It\'s a nice-to-have.'
  if (c && c.kind === 'bullet') return <><h2>Does this line count as {c.claims!.join(' and ')}? <Pts n={q.points} /></h2><Diff a={c.before} b={own ?? c.after} />
    {own !== null && <Grow aria-label="Your wording" autoFocus value={own} onChange={e => setOwn(e.target.value)} />}<p className="small">{must} The marked words are new. Say yes only if they're true.</p>
    <div className="acts"><button className="main" disabled={own !== null && !own.trim()} onClick={() => yes({ ...c, after: own?.trim() || c.after })}>Yes, say so</button><button onClick={() => no(c)}>No</button>{own === null && !c.ai && <button className="quiet" onClick={() => setOwn(c.after)}>Edit it</button>}<button className="quiet" onClick={later}>Later</button></div></>
  if (!spots.length) return <><h2>{q.need.name}</h2><p>Add a job or project in <a href="#/evidence">Evidence</a> first, so there's somewhere to put this.</p></>
  if (!spot) return <><h2>{q.kind === 'where' ? `Where did you use ${q.need.name}?` : `Have you worked with ${q.need.name}?`} <Pts n={q.points} /></h2>
    <p>{q.kind === 'where' ? 'It\'s in your skills, but no line shows it, so it only counts for half.' : `${must} ${st || q.kind === 'have' ? 'If yes, tap where.' : ''}`}</p>
    <div className="spots">{spots.slice(0, 5).map(e => <button key={e.id} onClick={() => setSpot(e.id)}><b>{e.title || e.org}</b>{e.title && e.org && <span>{e.org}</span>}</button>)}</div>
    {spots.length > 5 && <select aria-label="Somewhere else" value="" onChange={e => setSpot(e.target.value)}><option value="">Somewhere else</option>{spots.slice(5).map(e => <option key={e.id} value={e.id}>{entryName(e)}</option>)}</select>}
    <div className="acts"><button onClick={never}>No, I haven't</button><button className="quiet" onClick={later}>Later</button></div></>
  const e = ws.entries.find(x => x.id === spot)
  return <><h2>What did you do with {q.need.name}? <Pts n={q.points} /></h2><p className="small">Goes under {e ? entryName(e) : ''}. <button className="quiet" onClick={() => setSpot('')}>Change</button></p>
    {own !== null ? <form className="stack" onSubmit={x => { x.preventDefault(); if (own.trim().split(/\s+/).length > 2) used(spot, own) }}><Grow aria-label="Your line" autoFocus rows={2} value={own} placeholder={`Used ${q.need.name} to…`} onChange={x => setOwn(x.target.value)} />
      <div className="acts"><button className="main" disabled={own.trim().split(/\s+/).length < 3 || blanksIn(own).length > 0}>Add to my CV</button><button type="button" className="quiet" onClick={() => setOwn(null)}>Back</button></div></form>
      : <div className="sug"><Fill key={lines[n % lines.length]} text={lines[n % lines.length]} label="Add to my CV" onUse={t => used(spot, t)} more={<><button type="button" onClick={() => setN(n + 1)}>Different wording</button><button type="button" className="quiet" onClick={() => setOwn('')}>Write my own</button></>} /></div>}</>
}

function Ready({ c, ws, n, yes, no }: { c: Change; ws: Workspace; n: number; yes: () => void; no: () => void }) {
  const head = c.kind === 'headline' ? 'Headline' : c.kind === 'summary' ? 'Summary' : c.kind === 'skills' ? 'Skills' : c.kind === 'order' ? `Reorder ${at(ws, c.entryId)}` : c.kind === 'add' ? `Add to ${at(ws, c.entryId)}` : c.kind === 'bullet' ? at(ws, c.entryId) : ''
  return <article className="ready"><h3>{head} <Pts n={n} /></h3>
    {c.kind === 'add' ? <p className="diff"><ins>{fact(ws, c.factId)}</ins></p> : c.kind === 'order' ? <ol>{c.after.slice(0, 3).map(f => <li key={f}>{fact(ws, f)}</li>)}</ol> : c.kind === 'skills' ? <p className="diff">{c.after.map((s, i) => <span key={s}>{i ? ', ' : ''}{c.before.includes(s) ? s : <ins>{s}</ins>}</span>)}</p>
      : <><Diff a={c.before} b={c.after} />{c.before && c.kind !== 'headline' && <details className="was"><summary>What it says now</summary><p>{c.before}</p></details>}</>}
    <p className="small">{c.why}{c.ai && ' Written by Gemini, so check it still says what you did.'}</p>
    <div className="acts"><button onClick={yes}>Approve</button><button className="quiet" onClick={no}>No thanks</button></div></article>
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
