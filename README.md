# vouch

A CV you can back up, line by line.

A private CV builder for three people. You keep your evidence once (jobs, projects, results, and how you'd prove each one), build a scored master CV from it, and tailor that for each job. A CV can only use lines that exist in your evidence.

## What works today
- **Import** a PDF, Word (.docx) or text CV. The file is read in the browser and never uploaded.
- **Evidence bank** with a "how would you back this up?" note on every line, and a guided pass that asks for missing numbers.
- **Master CVs**, as many as you like, each for one role and country.
- **Quality score** out of 100, with every point explained: measurable results (30), wording (25), completeness (20), dates (10), country fit (15).
- **Role readiness**: how well a CV shows the skills employers ask for. Data roles use the live [shoreless.dev](https://github.com/m4roon3d/shorelessdev) feed; any other role uses job ads you paste in.
- **Country checks** for India, US, UK, Germany, UAE/Gulf and Australia (`src/lib/countries.ts`).
- **PDF export** in three single-column templates. The app reads each PDF back to confirm no text is lost.

No AI is used yet. Scores are plain rules, so the same CV always gets the same score. They are vouch's own; there is no universal ATS score.

## Next
1. Tailoring: paste a job, keyword match, before and after score, accept or reject each change, cover letter
2. Job tracker, one-click save, shoreless.dev "Tailor CV" button, Kith import
3. Word export, interview prep, Claude and Kith connections

## Run it
```
npm install
npm run dev
npm test
npm run build     # static site in dist/
npm run demand    # refresh the bundled shoreless.dev skill counts
```

## Hosting
Every push to `main` is tested, built and published to https://m4roon3d.github.io/vouch/ by `.github/workflows/pages.yml`.

## Switch on sign-in
Without Supabase settings, everything is saved in the browser. To give each person a login:
1. Create a Supabase project and run `supabase/schema.sql` in its SQL Editor.
2. Add each person: `insert into public.allowed_emails (email) values ('someone@example.com');`
3. In Authentication, turn on the Google provider and add `https://m4roon3d.github.io/vouch/` to the redirect URLs.
4. In this repo: Settings > Secrets and variables > Actions > Variables, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the publishable key, never the secret one). Then run the "Deploy to GitHub Pages" workflow.

Database rules let each person reach only their own workspace, and only if their email is on the list. Anything saved in the browser beforehand can be moved into the account at first sign-in.
