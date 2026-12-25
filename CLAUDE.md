# vouch
- The name is always lowercase: vouch.
- Never let a CV contain text that isn't traceable to a fact in the evidence bank. Bullets reference `factId`; rewordings are checked by `unbacked()`.
- No real CVs, emails or keys in this repo. The sample person in `src/lib/sample.ts` is invented.
- Scores must stay explainable. Every lost point needs a fix the user can read.
- Bullet marks: blue tick = backed up, highlighter = not in evidence, red pencil = fix.
- No server and no logins. Data lives in the browser; Google Drive (`drive.file` only) is an optional copy in the person's own account.
- The Gemini key never leaves the browser except to Google's Gemini API: not in backups, Drive or logs. Never send names, contact details, employers or proof notes.
- AI output is only ever a suggestion. Rewordings that add numbers, skills or leadership claims are dropped in `src/lib/ai.ts`.
- A missing number comes back from AI as a `[blank]` for the person to fill, never as a guess. What they fill in is saved to the evidence.
- Tailoring (`src/lib/plan.ts`, `src/ui/Tailor.tsx`): "Approve all" may only hold changes the evidence already backs. Anything new (a name like "ETL", a rank, a missing skill) is a question the person answers. Confirmed names live on the fact (`also`), "I don't have it" lives in `lacks`, and neither changes a master CV.
- Every missing need must have a way to fix it, or say the person doesn't have it. Half-written lines carry a blank and never a number.
- Fixes must be solvable where they're listed: a suggestion to use, and a way to write it by hand. Rule-based fixes (`src/lib/fix.ts`) may not turn "helped" into sole credit.
- Templates live in `src/lib/templates.ts`. After changing one, look at a one-page and a long CV: reading the text back doesn't catch overlaps. Templates are vouch's own designs: follow common CV formats, never copy another product's.
- Word files are always one column, whatever the template.
- Kith reads vouch's Drive file (`vouch - <name>.json`) and sends changes back by `#/kith/` link. Keep the file name, `jobs[].id`, `stage`, `contact`, `followUp`, `notes` and `sent.at` stable.
- When a sync conflict is settled, keep both versions.
- Three themes share one stylesheet and one structure (`src/ui/style.css`, `src/lib/theme.ts`). Check every new screen in all three, on phone and desktop.
- Anything arriving by link (`#/save/...`, `#/kith/...`), share or bookmark are untrusted: clean it in `readDraft()` or `readKith()` and never save without a button press.
- Tracker stages match Kith's Job hunt board, in the same order. shoreless.dev links to `#/save/` with title, company, url, place and stack; keep that working.
- If the shape of `Workspace` changes, keep `readWorkspace()` able to load older data.

## Ship
target: github-pages (https://m4roon3d.github.io/vouch/)
merge: on-"Merge"
checks: npm test && npm run build
