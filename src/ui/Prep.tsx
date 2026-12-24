import { useEffect, useState } from 'react'
import { aiPrep, BLANK, getAi, money, source } from '../lib/ai'
import { notIn } from '../lib/edit'
import { mergePrep, plainPrep } from '../lib/fix'
import { getWs, update, useStore } from '../lib/store'
import type { Ask, Job } from '../lib/types'
import { Grow, IconBtn, Tick } from './bits'

const GROUP: [Ask['kind'], string][] = [['line', 'About your CV'], ['gap', 'What your CV doesn\'t show'], ['job', 'About this job'], ['you', 'About you']]
/** Drafts may have gaps left in square brackets. They're marked so none gets read out by accident. */
const Marked = ({ t }: { t: string }) => <>{t.split(BLANK).map((p, i) => i % 2 ? <mark key={i}>{p}</mark> : p)}</>

export function Prep({ j }: { j: Job }) {
  const { ws } = useStore(), list = j.prep ?? [], [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [go, setGo] = useState(false), [own, setOwn] = useState('')
  const put = (f: (a: Ask[]) => Ask[]) => update(w => ({ ...w, jobs: w.jobs.map(x => x.id === j.id ? { ...x, prep: f(x.prep ?? []) } : x) }))
  const set = (id: string, p: Partial<Ask>) => put(a => a.map(x => x.id === id ? { ...x, ...p } : x)), src = source(ws, j) + '\n' + j.ad
  const ai = async () => { setBusy(true); setErr(''); setMsg('')
    try { const r = await aiPrep(getWs(), getWs().jobs.find(x => x.id === j.id)!); put(a => mergePrep(a, r.asks)); setMsg(`${r.asks.length} ${r.asks.length === 1 ? 'question' : 'questions'} from Gemini.${r.dropped ? ` ${r.dropped} draft ${r.dropped === 1 ? 'answer' : 'answers'} thrown away for claiming things you haven't said.` : ''} Cost: ${money(r.cost)}, or nothing on a free key.`) } catch (e) { setErr(e instanceof Error ? e.message : 'That didn\'t work. Try again.') }
    setBusy(false) }
  if (go) return <Practice list={list} set={set} end={() => setGo(false)} />
  const ready = list.filter(a => a.ready).length
  return <div className="stack">
    {!list.length ? <div><h2>Get ready for the interview</h2><p>vouch works out what they're likely to ask from your CV and the ad, and starts each answer from your own evidence.</p></div> : <h2>{ready} of {list.length} answers ready</h2>}
    <div className="acts">{list.length > 0 && <button className="main" onClick={() => setGo(true)}>Practise</button>}<button className={list.length ? '' : 'main'} onClick={() => put(a => mergePrep(a, plainPrep(getWs(), j)))}>{list.length ? 'Check for new questions' : 'Work out the questions'}</button>
      {getAi().key && <button disabled={busy} onClick={() => void ai()}>{busy ? 'Gemini is thinking…' : 'Ask Gemini for more'}</button>}</div>
    {!getAi().key && list.length > 0 && <p className="small"><a href="#/settings">Add your Gemini key</a> for questions written for this exact ad.</p>}
    {msg && <p role="status">{msg}</p>}{err && <p className="pencil" role="alert">{err}</p>}
    {GROUP.map(([k, label]) => { const g = list.filter(a => a.kind === k); return g.length > 0 && <section key={k}><h2>{label}</h2>{g.map(a => { const odd = a.answer ? notIn(a.answer, src, true) : []
      return <details className="qa" key={a.id}><summary><Tick on={!!a.ready} title={a.ready ? 'Ready' : 'Not ready yet'} /><b>{a.q}</b></summary><p className="small">{a.why}{a.ai && ' Question by Gemini.'}</p>
        {a.draft && !a.answer && <div className="sug"><p><Marked t={a.draft} /></p><div className="acts"><button onClick={() => set(a.id, { answer: a.draft! })}>Start from this</button></div><p className="small">A starting point. Change anything that isn't how it was.</p></div>}
        <Grow rows={3} aria-label="Your answer" placeholder="Notes for your answer" value={a.answer} onChange={e => set(a.id, { answer: e.target.value })} />
        {odd.length > 0 && <p className="hl">Not in your evidence: {odd.join(', ')}. Be ready to back it up.</p>}
        <div className="line"><label className="tickbox"><input type="checkbox" checked={!!a.ready} onChange={e => set(a.id, { ready: e.target.checked })} /><span>I'm ready for this one</span></label><IconBtn i="x" label="Remove question" onClick={() => put(x => x.filter(y => y.id !== a.id))} /></div></details> })}</section> })}
    {list.length > 0 && <form className="line" onSubmit={e => { e.preventDefault(); if (own.trim()) put(a => [...a, { id: Math.random().toString(36).slice(2), q: own.trim(), why: 'You added this.', kind: 'job', answer: '' }]); setOwn('') }}><input aria-label="Add your own question" placeholder="Add your own question" value={own} onChange={e => setOwn(e.target.value)} /><button>Add</button></form>}
  </div>
}
/** One question at a time, answered out loud, with the notes hidden until asked for. */
function Practice({ list, set, end }: { list: Ask[]; set: (id: string, p: Partial<Ask>) => void; end: () => void }) {
  const [ids] = useState(() => [...list].sort((a, b) => +!!a.ready - +!!b.ready).map(a => a.id)), [n, setN] = useState(0), [show, setShow] = useState(false), [t, setT] = useState(0), a = list.find(x => x.id === ids[n])
  useEffect(() => { setT(0); setShow(false); const x = setInterval(() => setT(s => s + 1), 1000); return () => clearInterval(x) }, [n])
  if (!a) return <div className="stack"><h2>That's all of them</h2><p>{list.filter(x => x.ready).length} of {list.length} ready.</p><div className="acts"><button className="main" onClick={end}>Back to the questions</button></div></div>
  const next = (ready: boolean) => { set(a.id, { ready }); setN(n + 1) }
  return <div className="stack practice"><p className="small">Question {n + 1} of {ids.length}</p><h1>{a.q}</h1>
    <p className={t > 120 ? 'pencil' : ''} role="timer">{Math.floor(t / 60)}:{String(t % 60).padStart(2, '0')}{t > 120 ? '. Start wrapping up.' : ''}</p>
    {show ? <div className="sug"><p style={{ whiteSpace: 'pre-wrap' }}>{a.answer || a.draft ? <Marked t={a.answer || a.draft!} /> : 'You haven\'t written notes for this one.'}</p></div> : <p>Answer out loud, in under two minutes.</p>}
    <div className="acts">{!show && <button onClick={() => setShow(true)}>Show my notes</button>}<button className="main" onClick={() => next(true)}>That went well</button><button onClick={() => next(false)}>Needs work</button><button className="quiet" onClick={end}>Stop</button></div></div>
}
