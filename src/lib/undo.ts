import type { Job, Workspace } from './types'
/** Takes back an answered question: the new evidence line goes, and the skills lists return to what they were. */
export const unanswer = (ws: Workspace, was: Workspace, job: Job, factId: string): Workspace => ({ ...ws, skills: was.skills, lacks: was.lacks,
  entries: ws.entries.map(e => ({ ...e, facts: e.facts.filter(f => f.id !== factId) })),
  jobs: ws.jobs.map(j => j.id === job.id ? { ...j, cv: { ...j.cv, skills: job.cv.skills, entries: j.cv.entries.map(e => ({ ...e, bullets: e.bullets.filter(b => b.factId !== factId) })) } } : j) })
