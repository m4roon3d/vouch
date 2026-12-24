import type { ReactNode } from 'react'
import { useTheme } from '../lib/theme'
import { Band, Rosette, Score } from './art'
const HEAD = { proof: 'A CV you can back up, line by line.', night: 'Say it on your CV. Stand by it in the room.', certificate: 'Every line, vouched for.' }
const LINES: [string, string, boolean][] = [
  ['Moved 40 source systems to Snowflake, cutting the nightly load from 6 hours to 50 minutes', 'Backed up: run logs, before and after', true],
  ['Built 120 dbt models with tests that catch bad data before the morning report', 'Backed up: repository', true],
  ['Responsible for Airflow scheduling across the data team', 'Say what you did. How many jobs a night?', false],
  ['Mentored three engineers, two of whom were promoted within a year', 'Backed up: ask Priya, team lead', true]]
export function Welcome({ children }: { children: ReactNode }) {
  const t = useTheme()
  return <main className="welcome">{t === 'certificate' && <Rosette />}
    <div className="hero"><div className="pitch"><h1>{HEAD[t]}</h1><p className="lede">Start with the CV you have. vouch splits it into evidence, scores it, tailors it to each job, and never makes anything up.</p>{children}</div>
      <section className="demo" aria-label="An example of a checked CV, with an invented person">{t === 'certificate' && <Band />}
        <div className="demotop"><div><p className="demoname">Meera Kulkarni</p><p>Senior Data Engineer, Pune</p></div><Score n={81} label="Match" big /></div>
        <ul>{LINES.map(([a, b, ok]) => <li key={a} className={ok ? '' : 'todo'}><p>{a}</p><span>{b}</span></li>)}</ul></section></div>
    <ol className="steps"><li>Keep your evidence once</li><li>Build a master CV from it</li><li>Tailor it to each job</li></ol></main>
}
