import { useMemo, useState, type ReactNode } from 'react'
import { COUNTRIES } from '../lib/countries'
import { showRange } from '../lib/dates'
import { bullets, patchCv, patchFact, unbacked } from '../lib/edit'
import { demandFor, readiness, type Need } from '../lib/readiness'
import { newestFirst, resolve } from '../lib/resolve'
import { quality, type Fix } from '../lib/score'
import { update, useStore } from '../lib/store'
import { KIND_LABEL, type CountryId, type MasterCv, type SectionId, type TemplateId } from '../lib/types'
import { useSnap } from './Cvs'
import { SkillsBox } from './Evidence'
import { Preview, type Made } from './Preview'
import { Field, Grow, IconBtn, Score, Tick, entryName, go, save, vouched } from './bits'

export interface Extra { key: string; label: string; node: ReactNode }
export function Editor({ id }: { id: string }) {
  const { ws } = useStore(), cv = ws.masters.find(m => m.id === id)
  if (!cv) return <Missing what="CV" />
  return <Desk cv={cv} set={p => update(w => patchCv(w, id, p))} actions={<button onClick={() => go('job/new/' + id)}>Tailor to a job</button>} />
}
export const Missing = ({ what }: { what: string }) => <main className="page narrow"><h1>That {what} isn't here.</h1><p>It may have been deleted, or belong to another profile.</p><div className="acts"><button className="main" onClick={() => go('')}>See your CVs</button></div></main>

/** The editing desk, shared by master CVs and CVs tailored to a job. */
export function Desk({ cv, set, before = [], after = [], actions, company, title, onTitle }: { cv: MasterCv; set: (p: Partial<MasterCv>) => void; before?: Extra[]; after?: Extra[]; actions?: ReactNode; company?: string; title?: string; onTitle?: (t: string) => void }) {
  const { ws } = useStore(), snap = useSnap(), isJob = before.length > 0
  const tabs: [string, string][] = [...before.map(x => [x.key, x.label] as [string, string]), ...(isJob ? [] : [['check', 'Check'] as [string, string]]), ['write', 'Write'], ...after.map(x => [x.key, x.label] as [string, string]), ['design', 'Design'], ['preview', 'Preview']]
  const [tab, setTab] = useState(tabs[0][0]), [made, setMade] = useState<Made | null>(null)
  const r = useMemo(() => resolve(ws, cv), [ws, cv])
  const q = quality(r, cv, ws.profile, made?.pages), d = isJob ? null : demandFor(cv.targetRole, cv.ads, snap, cv.skills), rd = d && readiness(r, d)
  const jump = (f?: string) => { setTab('write'); if (f) setTimeout(() => { const el = document.getElementById('f-' + f); el?.scrollIntoView({ block: 'center' }); el?.querySelector('textarea')?.focus({ preventScroll: true }) }, 60) }
  const download = async () => { const { makePdf, fileName } = await import('../lib/pdf'); save(await makePdf(r, cv), fileName(r, cv, company)) }
  const mine = [...before, ...after].find(x => x.key === tab)
  return <main className="editor" data-tab={tab}>
    <div className="work">
      <div className="top"><input className="title" aria-label={isJob ? 'Job title' : 'CV name'} value={title ?? cv.name} onChange={e => onTitle ? onTitle(e.target.value) : set({ name: e.target.value })} />{actions}<button className="main" onClick={download}>Download PDF</button></div>
      <div className="tabs" role="tablist" aria-label="Edit this CV">{tabs.map(([t, l]) => <button key={t} role="tab" aria-selected={tab === t} className={t} onClick={() => setTab(t)}>{l}</button>)}</div>
      {!!made?.unread.length && tab !== 'check' && <p className="pencil">Screening software may not read: {made.unread.slice(0, 4).join(', ')}</p>}
      {tab === 'check' && <Check {...{ cv, q, rd, made, set, jump, isJob }} />}
      {tab === 'write' && <Write {...{ cv, set, fixes: q.fixes }} />}
      {tab === 'design' && <Design {...{ cv, set, isJob }} />}
      {mine && <div>{mine.node}</div>}
    </div>
    <div className="see"><Preview r={r} cv={cv} onMade={setMade} /></div>
  </main>
}

function Check({ cv, q, rd, made, set, jump, isJob }: { isJob: boolean; cv: MasterCv; q: ReturnType<typeof quality>; rd: ReturnType<typeof readiness> | null; made: Made | null; set: (p: Partial<MasterCv>) => void; jump: (f?: string) => void }) {
  const [all, setAll] = useState(false), c = COUNTRIES[cv.country]
  const { ws } = useStore()
  const text = (f: Fix) => { if (!f.factId) return ''; const b = cv.entries.flatMap(e => e.bullets).find(b => b.factId === f.factId); return b?.text ?? ws.entries.flatMap(e => e.facts).find(x => x.id === f.factId)?.text ?? '' }
  const list = all ? q.fixes : q.fixes.slice(0, 6)
  return <div>
    <div className="pair big"><Score n={q.score} label="Quality" big />{!isJob && <Score n={rd?.score ?? null} label="Role readiness" big />}</div>
    <section><h2>{q.fixes.length ? `${q.fixes.length} ${q.fixes.length === 1 ? 'thing' : 'things'} to fix` : 'Nothing left to fix'}</h2>
      <ul className="fixes">{list.map(f => <li key={f.id} className={f.level}>
        <button onClick={() => f.factId ? jump(f.factId) : f.area === 'complete' && /summary|skills/i.test(f.text) ? jump() : go(/job|date|education|gap|starts|months/i.test(f.text) ? 'evidence' : f.area === 'wording' || f.area === 'results' ? 'evidence' : 'settings')}><b>{f.text}</b>{text(f) && <q>{text(f)}</q>}{f.hint && <span>{f.hint}</span>}</button></li>)}</ul>
      {q.fixes.length > 6 && <button className="quiet" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${q.fixes.length}`}</button>}
    </section>
    <section><h2>How quality adds up</h2><table className="sum"><tbody>{q.areas.map(a => <tr key={a.area}><th scope="row">{a.label}</th><td>{a.got} of {a.of}</td></tr>)}</tbody></table>
      <p className="small">This is vouch's own score. Employers' systems each work differently and don't share one.</p></section>
    {!isJob && <section><h2>Role readiness{cv.targetRole ? ` for ${cv.targetRole}` : ''}</h2>
      {rd ? <><p>Compared with {rd.demand.label}. A skill counts in full when a line shows it, and half when it's only listed.</p>
        {rd.demand.source === 'ads' && rd.demand.sample < 3 && <p className="pencil">Add a few more ads for a fair picture. Five to ten works well.</p>}
        <ul className="needs">{rd.needs.map(n => <NeedRow key={n.name} n={n} />)}</ul></>
        : <p>Paste five to ten job ads you like below, and vouch will count the skills they ask for.</p>}
      <Ads cv={cv} set={set} /></section>}
    <section><h2>{c.name}</h2><ul className="plain">{c.notes.map(n => <li key={n}>{n}</li>)}</ul>
      {made && <p className="mine"><Tick on={!made.unread.length} title={made.unread.length ? 'Problem' : 'Passed'} />{made.unread.length ? `Screening software may not read: ${made.unread.slice(0, 4).join(', ')}` : `The PDF was read back in full: ${made.pages} ${made.pages === 1 ? 'page' : 'pages'}, no text lost.`}</p>}</section>
  </div>
}
const NeedRow = ({ n }: { n: Need }) => <li className={n.state}><Tick on={n.state === 'proven'} title={n.state} /><b>{n.name}</b><span>{Math.round(n.share * 100)}% of ads</span><em>{{ proven: 'Shown', listed: 'Only listed', missing: 'Missing' }[n.state]}</em></li>
function Ads({ cv, set }: { cv: MasterCv; set: (p: Partial<MasterCv>) => void }) {
  const [t, setT] = useState('')
  return <details className="ads"><summary>{cv.ads.length ? `${cv.ads.length} job ${cv.ads.length === 1 ? 'ad' : 'ads'} pasted` : 'Compare with job ads instead'}</summary>
    {cv.ads.map((a, i) => <div className="line" key={i}><p>{a.slice(0, 90)}…</p><IconBtn i="x" label="Remove ad" onClick={() => set({ ads: cv.ads.filter((_, k) => k !== i) })} /></div>)}
    <Field label="Paste one job ad at a time"><textarea rows={4} value={t} onChange={e => setT(e.target.value)} /></Field>
    <button disabled={t.trim().length < 80} onClick={() => { set({ ads: [...cv.ads, t.trim().slice(0, 12000)] }); setT('') }}>Add this ad</button></details>
}

function Write({ cv, set, fixes }: { cv: MasterCv; set: (p: Partial<MasterCv>) => void; fixes: Fix[] }) {
  const { ws } = useStore()
  const swap = <T,>(a: T[], i: number, j: number) => { const b = [...a]; [b[i], b[j]] = [b[j], b[i]]; return b }
  return <div>
    <Field label="Headline"><input value={cv.headline} onChange={e => set({ headline: e.target.value })} /></Field>
    <Field label="Summary" hint="Who you are, what you're best at, and one result that proves it."><Grow value={cv.summary} onChange={e => set({ summary: e.target.value })} /></Field>
    <Field label="Skills"><SkillsBox value={cv.skills} onChange={skills => set({ skills })} /></Field>
    {(['work', 'project', 'education', 'certification'] as const).map(k => {
      const es = ws.entries.filter(e => e.kind === k).sort(newestFirst); if (!es.length) return null
      return <section key={k}><h2>{KIND_LABEL[k]}</h2>{es.map(e => {
        const on = cv.entries.find(x => x.entryId === e.id)
        if (!on) return <div className="off" key={e.id}><span>{entryName(e)}</span><button className="quiet" onClick={() => set({ entries: [...cv.entries, { entryId: e.id, bullets: e.facts.map(f => ({ factId: f.id })) }] })}>Add to this CV</button></div>
        const used = on.bullets.filter(b => e.facts.some(f => f.id === b.factId)), spare = e.facts.filter(f => f.text && !used.some(b => b.factId === f.id))
        return <article className="sheet" key={e.id}>
          <div className="top"><h3>{entryName(e)}<small>{showRange(e.start, e.end)}</small></h3><IconBtn i="x" label={`Leave ${entryName(e)} off this CV`} onClick={() => set({ entries: cv.entries.filter(x => x.entryId !== e.id) })} /></div>
          {used.map((b, i) => {
            const f = e.facts.find(x => x.id === b.factId)!, t = b.text ?? f.text, changed = b.text !== undefined && b.text !== f.text, odd = changed ? unbacked(t, f, e) : []
            const upd = (fn: (a: typeof used) => typeof used) => set(bullets(cv, e.id, () => fn(used)))
            return <div className="fact" id={'f-' + f.id} key={f.id}><Tick on={vouched(f)} />
              <div><Grow aria-label="Line" value={t} onChange={x => upd(a => a.map(y => y.factId === f.id ? { factId: f.id, text: x.target.value } : y))} />
                {f.proof && <p className="proof">{f.proof}</p>}
                {odd.length > 0 && <p className="hl">Not in your evidence: {odd.join(', ')}. Add it there if it's true.</p>}
                {changed && <p className="re">Reworded for this CV <button className="quiet" onClick={() => { update(w => patchFact(w, f.id, { text: t })); upd(a => a.map(y => y.factId === f.id ? { factId: f.id } : y)) }}>Save to evidence</button><button className="quiet" onClick={() => upd(a => a.map(y => y.factId === f.id ? { factId: f.id } : y))}>Undo</button></p>}
                {fixes.filter(x => x.factId === f.id).map(x => <p className="pencil" key={x.id}>{x.text}{x.hint && `. ${x.hint}`} {x.replace && <button className="quiet" onClick={() => upd(a => a.map(y => y.factId === f.id ? { factId: f.id, text: t.replaceAll(x.replace![0], x.replace![1]) } : y))}>Change it</button>}</p>)}
              </div>
              <div className="tools"><IconBtn i="up" label="Move up" disabled={!i} onClick={() => upd(a => swap(a, i, i - 1))} /><IconBtn i="down" label="Move down" disabled={i === used.length - 1} onClick={() => upd(a => swap(a, i, i + 1))} /><IconBtn i="x" label="Leave this line off" onClick={() => upd(a => a.filter(y => y.factId !== f.id))} /></div></div>
          })}
          {spare.length > 0 && <details className="spare"><summary>{spare.length} more in your evidence</summary>{spare.map(f => <div className="line" key={f.id}><p>{f.text}</p><IconBtn i="plus" label="Add this line" onClick={() => set(bullets(cv, e.id, a => [...a, { factId: f.id }]))} /></div>)}</details>}
        </article>
      })}</section>
    })}
    <p>Something missing? <a href="#/evidence">Add it to your evidence</a> first.</p>
  </div>
}

const INKS = [['#1d3fbb', 'Blue'], ['#111111', 'Black'], ['#0b5d57', 'Teal'], ['#7a1f3d', 'Wine'], ['#4a5568', 'Slate']]
const T: Record<TemplateId, [string, string]> = { plain: ['Plain', 'Clean and quiet. Safe anywhere.'], classic: ['Classic', 'Serif and centred. Suits formal employers.'], compact: ['Compact', 'Fits more on a page.'] }
function Design({ cv, set, isJob }: { isJob: boolean; cv: MasterCv; set: (p: Partial<MasterCv>) => void }) {
  const N: Record<SectionId, string> = { summary: 'Summary', skills: 'Skills', work: 'Experience', project: 'Projects', education: 'Education', certification: 'Certifications', languages: 'Languages' }
  const mv = (i: number, j: number) => { const s = [...cv.sections]; [s[i], s[j]] = [s[j], s[i]]; set({ sections: s }) }
  return <div>
    <div className="grid2">{!isJob && <Field label="Role you're aiming for"><input value={cv.targetRole} onChange={e => set({ targetRole: e.target.value })} /></Field>}
      <Field label="Country" hint={`${COUNTRIES[cv.country].paper === 'A4' ? 'A4' : 'US Letter'} paper`}><select value={cv.country} onChange={e => set({ country: e.target.value as CountryId })}>{Object.values(COUNTRIES).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field></div>
    <fieldset><legend>Template</legend><div className="opts">{(Object.keys(T) as TemplateId[]).map(k => <label key={k} className="opt"><input type="radio" name="tpl" checked={cv.template === k} onChange={() => set({ template: k })} /><b className={'t-' + k}>{T[k][0]}</b><span>{T[k][1]}</span></label>)}</div></fieldset>
    <fieldset><legend>Colour</legend><div className="inks">{INKS.map(([v, n]) => <label key={v} title={n}><input type="radio" name="ink" aria-label={n} checked={cv.accent === v} onChange={() => set({ accent: v })} /><i style={{ background: v }} /></label>)}</div></fieldset>
    <Field label={`Text size: ${cv.size} pt`}><input type="range" min={9} max={12} step={0.5} value={cv.size} onChange={e => set({ size: +e.target.value })} /></Field>
    <fieldset><legend>Section order</legend>{cv.sections.map((s, i) => <div className="line" key={s}><p>{N[s]}</p><IconBtn i="up" label={`Move ${N[s]} up`} disabled={!i} onClick={() => mv(i, i - 1)} /><IconBtn i="down" label={`Move ${N[s]} down`} disabled={i === cv.sections.length - 1} onClick={() => mv(i, i + 1)} /></div>)}</fieldset>
  </div>
}
