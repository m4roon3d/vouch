# vouch
- The name is always lowercase: vouch.
- Never let a CV contain text that isn't traceable to a fact in the evidence bank. Bullets reference `factId`; rewordings are checked by `unbacked()`.
- No real CVs, emails or keys in this repo. The sample person in `src/lib/sample.ts` is invented.
- Scores must stay explainable. Every lost point needs a fix the user can read.
- Bullet marks: blue tick = backed up, highlighter = not in evidence, red pencil = fix.
- If the shape of `Workspace` changes, keep `readWorkspace()` able to load older data.

## Ship
target: github-pages (https://m4roon3d.github.io/vouch/)
merge: on-"Merge"
checks: npm test && npm run build
