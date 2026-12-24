import { useMemo, useState, type ReactNode } from 'react'
import { aiFix, BLANK, blanksIn, getAi, money, type Suggestion } from '../lib/ai'
import { patchFact, unbacked } from '../lib/edit'
import { gapEntry, lineWork, quickFixes, shorter, unlisted, unshown, type LineWork } from '../lib/fix'
import type { Fix, Quality } from '../lib/score'
import { getWs, update, useStore } from '../lib/store'
import type { MasterCv, Profile, Workspace } from '../lib/types'
import { DateField, Grow, go } from './bits'

type Put = (p: Partial<MasterCv>) => void
interface Sug extends Suggestion { was: string }
const lineText = (ws: Workspace, cv: MasterCv, id: string) => cv.entries.flatMap(e => e.bullets).find(b => b.factId === id)?.text ?? ws.entries.flatMap(e => e.facts).find(f => f.id === id)?.text ?? ''
const withLine = (cv: MasterCv, id: string, text?: string): Pick<MasterCv, 'entries'> => ({ entries: cv.entries.map(e => ({ ...e, bullets: e.bullets.map(b => b.factId === id ? (text === undefined ? { factId: id } : { factId: id, text }) : b) })) })

export type Fixer = ReturnType<typeof useFixer>
/** Holds the suggestions for one CV, so the Check and Write tabs show the same ones. */
export function useFixer(cv: MasterCv, set: Put, q: Quality) {
  const { ws } = useStore(), [ai, setAi] = useState<Record<string, Sug>>({}), [sum, setSum] = useState<Sug | null>(null), [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [undo, setUndo] = useState<(() => void) | null>(null)
  const work = useMemo(() => lineWork(q), [q]), quick = useMemo(() => quickFixes(ws, cv, work), [ws, cv, work])
  const sug = (id: string): Suggestion | undefined => { const a = ai[id]; return a && a.was === lineText(ws, cv, id) ? a : quick[id] }
  const keep = (label: string, facts: [string, string][] = []) => { const old = { entries: cv.entries, summary: cv.summary, skills: cv.skills, template: cv.template }; setMsg(label); setErr(''); setUndo(() => () => { set(old); if (facts.length) update(w => facts.reduce((a, [id, text]) => patchFact(a, id, { text }), w)); setMsg('Put back.'); setUndo(null) }) }
  /** Something new about what they did goes into the evidence; a plain rewording stays on this CV. */
  const useLine = (id: string, text: string) => {
    const e = ws.entries.find(x => x.facts.some(f => f.id === id)), f = e?.facts.find(x => x.id === id); if (!e || !f) return
    const fresh = unbacked(text, f, e).length > 0
    keep(fresh ? 'Line changed here and in your evidence.' : 'Line changed.', fresh ? [[id, f.text]] : [])
    if (fresh) { update(w => patchFact(w, id, { text })); set(withLine(cv, id)) } else set(withLine(cv, id, text === f.text ? undefined : text))
  }
  const ready = work.flatMap(w => { const s = sug(w.factId); return s && !blanksIn(s.text).length ? [[w.factId, s.text] as const] : [] })
  const useAll = () => { keep(`${ready.length} lines changed.`); set(ready.reduce((c, [id, t]) => ({ ...c, ...withLine(c, id, t) }), cv)) }
  const run = async (only?: string) => {
    setBusy(only ?? 'all'); setErr(''); setMsg(''); setUndo(null)
    const lines = only === 'summary' ? [] : work.filter(w => !only || w.factId === only), wantSum = only ? only === 'summary' : q.fixes.some(f => f.act === 'summary')
    try {
      const r = await aiFix(getWs(), cv, { lines, summary: wantSum, avoid: Object.fromEntries(lines.flatMap(l => ai[l.factId] ? [[l.factId, ai[l.factId].text]] : [])) })
      const n = Object.keys(r.lines).length + (r.summary ? 1 : 0)
      setAi(a => ({ ...a, ...Object.fromEntries(Object.entries(r.lines).map(([id, s]) => [id, { ...s, was: lineText(getWs(), cv, id) }])) })); if (r.summary) setSum({ ...r.summary, was: cv.summary })
      setMsg(`${n ? `${n} ${n === 1 ? 'suggestion' : 'suggestions'} ready.` : 'Gemini had nothing it could safely suggest.'}${r.dropped ? ` ${r.dropped} thrown away for adding things you haven't said.` : ''} Cost: ${money(r.cost)}, or nothing on a free key.`)
    } catch (e) { setErr(e instanceof Error ? e.message : 'That didn\'t work. Try again.') }
    setBusy('')
  }
  return { ws, cv, set, work, sug, sum: sum && sum.was === cv.summary ? sum : null, busy, msg, err, undo, keep, useLine, useAll, ready, run, hasSummaryFix: q.fixes.some(f => f.act === 'summary') }
}

/** The one-press row, shown above the list. */
export function FixBar({ fx }: { fx: Fixer }) {
  const key = !!getAi().key, some = fx.work.length > 0 || fx.hasSummaryFix
  return <div className="fixbar">
    {some && <div className="acts">{key ? <button className={fx.ready.length ? '' : 'main'} disabled={!!fx.busy} onClick={() => void fx.run()}>{fx.busy === 'all' ? 'Gemini is writing…' : 'Suggest fixes with Gemini'}</button> : null}
      {fx.ready.length > 0 && <button className="main" disabled={!!fx.busy} onClick={fx.useAll}>{fx.ready.length === 1 ? 'Use the suggestion' : `Use all ${fx.ready.length} suggestions`}</button>}</div>}
    {some && !key && <p className="small"><a href="#/settings">Add your Gemini key</a> to get a suggested fix for every line. Simple fixes work without it.</p>}
    {fx.msg && <p role="status">{fx.msg} {fx.undo && <button className="quiet" onClick={fx.undo}>Undo</button>}</p>}{fx.err && <p className="pencil" role="alert">{fx.err}</p>}
  </div>
}

/** Text with gaps to type into. It can't be used until every gap is filled. */
export function Fill({ text, onUse, label = 'Use this', more }: { text: string; onUse: (t: string) => void; label?: string; more?: ReactNode }) {
  const names = blanksIn(text), [v, setV] = useState<string[]>(() => names.map(() => '')), parts = text.split(BLANK), ok = v.every(x => x.trim())
  // split() with one capture group alternates text and blank names
  const done = parts.map((p, i) => i % 2 ? v[(i - 1) / 2].trim() : p).join('')
  return <form onSubmit={e => { e.preventDefault(); if (ok) onUse(done) }}><p className="fill">{parts.map((p, i) => i % 2 ? <input key={i} aria-label={p} placeholder={p} value={v[(i - 1) / 2]} style={{ width: `${Math.max(p.length, v[(i - 1) / 2].length) + 3}ch` }} onChange={e => setV(v.map((x, k) => k === (i - 1) / 2 ? e.target.value : x))} /> : <span key={i}>{p}</span>)}</p>
    <p className="small">{/\bhow (many|much|often|long)|number|%/i.test(names.join(' ')) ? 'Fill the gap with your real figure. An honest estimate is fine if you can explain it.' : 'Fill the gap with what you really did.'} It's saved to your evidence too.</p>
    <div className="acts"><button className="main" disabled={!ok}>{label}</button>{more}</div></form>
}

export function LineFix({ w, fx, bare }: { w: LineWork; fx: Fixer; bare?: boolean }) {
  const now = lineText(fx.ws, fx.cv, w.factId), [edit, setEdit] = useState<string | null>(null), s = fx.sug(w.factId), key = !!getAi().key
  const e = fx.ws.entries.find(x => x.facts.some(f => f.id === w.factId)), f = e?.facts.find(x => x.id === w.factId), fresh = edit !== null && e && f ? unbacked(edit, f, e) : []
  const gaps = s ? blanksIn(s.text).length : 0
  return <div className={'fixline ' + w.level}>
    <p className="pencil"><b>{[...new Set(w.problems)].join('. ')}</b></p>{!bare && <q>{now}</q>}
    {edit !== null ? <form onSubmit={x => { x.preventDefault(); if (edit.trim()) { fx.useLine(w.factId, edit.trim()); setEdit(null) } }}>
      <Grow aria-label="Your wording" autoFocus value={edit} onChange={x => setEdit(x.target.value)} />{w.hints[0] && <p className="small">{w.hints[0]}</p>}
      {fresh.length > 0 && <p className="hl">New here: {fresh.join(', ')}. Saving adds it to your evidence, so keep it only if it's true.</p>}
      <div className="acts"><button className="main" disabled={!edit.trim() || blanksIn(edit).length > 0}>Save</button><button type="button" className="quiet" onClick={() => setEdit(null)}>Cancel</button></div></form>
      : <>{s && <div className="sug">{gaps ? <Fill key={s.text} text={s.text} onUse={t => fx.useLine(w.factId, t)} /> : <ins>{s.text}</ins>}<p className="small">{s.why}{s.ai && ' Written by Gemini, so check it still says what you did.'}</p></div>}
        {!s && w.hints[0] && <p className="small">{w.hints[0]}</p>}
        <div className="acts">{s && !gaps && <button className="main" onClick={() => fx.useLine(w.factId, s.text)}>Use this</button>}
          {key && <button disabled={!!fx.busy} onClick={() => void fx.run(w.factId)}>{fx.busy === w.factId ? 'Writing…' : s?.ai ? 'Try another' : 'Suggest a fix'}</button>}
          <button className={key || s ? 'quiet' : ''} onClick={() => setEdit(s && !gaps ? s.text : now)}>{s && !gaps ? 'Edit it' : 'Write it myself'}</button></div></>}
  </div>
}

const LABEL: Partial<Record<keyof Profile, [string, string]>> = { name: ['Name', 'text'], email: ['Email', 'email'], phone: ['Phone', 'tel'], location: ['City and country', 'text'], links: ['LinkedIn link', 'text'], languages: ['Languages', 'text'], notice: ['Notice period', 'text'], workRights: ['Work rights or visa status', 'text'], nationality: ['Nationality', 'text'] }
/** Fixes that aren't about one line: a missing detail, date, summary or skill. Each is solved right where it's listed. */
export function OtherFix({ f, fx }: { f: Fix; fx: Fixer }) {
  const { ws, cv, set } = fx, [v, setV] = useState(''), e = ws.entries.find(x => x.id === f.entryId), [d, setD] = useState({ start: e?.start ?? '', end: e?.end ?? '' })
  const head = <><p className="pencil"><b>{f.text}</b></p>{f.hint && <p className="small">{f.hint}</p>}</>
  let body = null
  if (f.field) { const [l, type] = LABEL[f.field] ?? ['Detail', 'text']
    body = <form className="line" onSubmit={x => { x.preventDefault(); const t = v.trim(); if (!t) return; update(w => ({ ...w, profile: { ...w.profile, [f.field!]: f.field === 'links' ? [t.replace(/^https?:\/\/(www\.)?/, ''), ...w.profile.links] : t } })) }}><input type={type} aria-label={l} placeholder={f.field === 'links' ? 'linkedin.com/in/you' : l} value={v} onChange={x => setV(x.target.value)} /><button disabled={!v.trim()}>Save</button></form> }
  else if (e) body = <><div className="grid2"><DateField label="Start" value={d.start} onChange={start => setD(x => ({ ...x, start }))} /><DateField label="End" end value={d.end} onChange={end => setD(x => ({ ...x, end }))} /></div><div className="acts"><button disabled={!d.start || !d.end} onClick={() => update(w => ({ ...w, entries: w.entries.map(x => x.id === e.id ? { ...x, ...d } : x) }))}>Save dates</button></div></>
  else if (f.gap) { const add = (t: string) => { const n = gapEntry(t, f.gap!); update(w => ({ ...w, entries: [...w.entries, n] })); set({ entries: [...cv.entries, { entryId: n.id, bullets: [] }] }) }
    body = <><p className="small">Pick the true one, or leave the gap and be ready to explain it.</p><div className="acts">{['Career break', 'Family care', 'Full-time study', 'Freelance work'].map(t => <button key={t} onClick={() => add(t)}>{t}</button>)}</div></> }
  else if (f.act === 'summary') body = <><Grow aria-label="Summary" rows={3} value={v || (v === '' && !fx.sum ? cv.summary : v)} placeholder="Senior data engineer with nine years in logistics…" onChange={x => setV(x.target.value)} />
    {fx.sum && !v && <div className="sug"><ins>{fx.sum.text}</ins><p className="small">{fx.sum.why} Written by Gemini, so check it.</p></div>}
    <div className="acts">{v.trim() ? <button className="main" onClick={() => { fx.keep('Summary changed.'); set({ summary: v.trim() }); setV('') }}>Save</button> : fx.sum && <><button className="main" onClick={() => { fx.keep('Summary changed.'); set({ summary: fx.sum!.text }) }}>Use this</button><button className="quiet" onClick={() => setV(fx.sum!.text)}>Edit it</button></>}
      {getAi().key && <button disabled={!!fx.busy} onClick={() => void fx.run('summary')}>{fx.busy === 'summary' ? 'Writing…' : fx.sum ? 'Try another' : 'Suggest a summary'}</button>}</div></>
  else if (f.act === 'skills') { const more = unlisted(ws, cv).slice(0, 12)
    body = more.length ? <><p>Your evidence also shows: {more.join(', ')}.</p><div className="acts"><button className="main" onClick={() => { fx.keep('Skills added.'); set({ skills: [...cv.skills, ...more] }) }}>Add {more.length === 1 ? 'it' : `these ${more.length}`}</button></div></> : <div className="acts"><button onClick={() => go('evidence')}>Add skills in Evidence</button></div> }
  else if (f.act === 'trim') { const x = unshown(ws, cv); body = x.length ? <><p>No line on this CV shows: {x.join(', ')}.</p><div className="acts"><button className="main" onClick={() => { fx.keep('Skills trimmed.'); set({ skills: cv.skills.filter(s => !x.includes(s)) }) }}>Take these off</button></div></> : null }
  else if (f.act === 'pages') { const x = shorter(ws, cv); body = <div className="acts">{x.gone > 0 && <button className="main" onClick={() => { fx.keep(`${x.gone} older lines taken off this CV. They're still in your evidence.`); set({ entries: x.entries }) }}>Take off {x.gone} older {x.gone === 1 ? 'line' : 'lines'}</button>}{cv.template !== 'compact' && <button onClick={() => { fx.keep('Now using Compact.'); set({ template: 'compact' }) }}>Use the Compact template</button>}</div> }
  else if (f.act === 'evidence') body = <div className="acts"><button onClick={() => go('evidence')}>Add it in Evidence</button></div>
  return <div className={'fixline ' + f.level}>{head}{body}</div>
}
