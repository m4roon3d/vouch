# vouch
- The name is always lowercase: vouch.
- Never let a CV contain text that isn't traceable to a fact in the evidence bank. Bullets reference `factId`; rewordings are checked by `unbacked()`.
- No real CVs, emails or keys in this repo. The sample person in `src/lib/sample.ts` is invented.
- Scores must stay explainable. Every lost point needs a fix the user can read.
- Bullet marks: blue tick = backed up, highlighter = not in evidence, red pencil = fix.
- No server and no logins. Data lives in the browser; Google Drive (`drive.file` only) is an optional copy in the person's own account.
- The Gemini key never leaves the browser except to Google's Gemini API: not in backups, Drive or logs. Never send names, contact details, employers or proof notes.
- AI output is only ever a suggestion. Rewordings that add numbers, skills or leadership claims are dropped in `src/lib/ai.ts`.
- When a sync conflict is settled, keep both versions.
- If the shape of `Workspace` changes, keep `readWorkspace()` able to load older data.

## Ship
target: github-pages (https://m4roon3d.github.io/vouch/)
merge: on-"Merge"
checks: npm test && npm run build
