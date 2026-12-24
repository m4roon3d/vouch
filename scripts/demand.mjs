// Refreshes the shoreless.dev skill-demand copy that ships with the app.
import { writeFileSync } from 'node:fs'
const d = await (await fetch('https://raw.githubusercontent.com/m4roon3d/shorelessdev/main/static/jobs.json')).json()
const roles = {}
for (const j of d.jobs) { if (!j.stack?.length) continue; const r = (roles[j.role] ??= { n: 0, skills: {} }); r.n++; for (const s of j.stack) r.skills[s] = (r.skills[s] ?? 0) + 1 }
writeFileSync('src/lib/demand.json', JSON.stringify({ updated: d.updated, roles }, null, 1) + '\n')
console.log(Object.entries(roles).map(([k, v]) => `${k}: ${v.n}`).join(', '))
