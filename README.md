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

- **Tailoring**: paste a job ad to get a copy of a master CV, a match score with its workings, and changes to accept or turn down one by one. The master is never touched.
- **Cover letters** and a **frozen copy of what you sent** for each job.
- **Job tracker**: six stages, follow-up reminders, contacts, notes and history. Moving a job to Applied keeps a copy of what you sent.
- **Saving jobs** from other sites: a bookmark button on a computer, the share menu on Android once vouch is installed, and "Tailor CV" on shoreless.dev. All of them open a draft to check first; nothing is saved by a link alone.
- **Kith**: copy jobs into Kith's Restore box, and load a Kith backup to see who you know at a company (names, roles and companies only).
- **Three looks**: Proof sheet, Night desk and Certificate, remembered per profile.
- **Profiles**: several people can use one browser, each with their own evidence, CVs and Drive.
- **Google Drive** (optional): each profile can be kept in its owner's own Drive and opened on another device.
- **Your own Gemini key** (optional) to read any kind of job ad, suggest rewording and draft letters.

Scores are plain rules and vouch's own; there is no universal ATS score.

## Where things are kept
There is no vouch server. Everything is saved in the browser first. If Google Drive is connected, the profile is also saved as one JSON file in that person's Drive. vouch asks only for the `drive.file` permission, so it can't see any other file. If two devices change the same profile, vouch asks which to use and keeps the other as a separate profile. Google's access lasts about an hour, then needs a tap to reconnect; work is still saved on the device in between.

The Gemini key stays in the browser and is sent only to Google's Gemini API. Requests include the job ad, job titles, dates, CV lines, skills and summary. They leave out the name, contact details, employer field and proof notes.

AI rewordings that add a number, a known skill or a leadership claim missing from the evidence are thrown away. That check can't catch every subtle exaggeration, so each one still needs reading.

## Next
1. Interview prep: likely questions for each line, with answers from your evidence
2. Word export
3. A live link with Claude and Kith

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

## Switch on Google Drive (once, for everyone)
1. In [Google Cloud](https://console.cloud.google.com), use an existing project or create one. In **APIs & Services > Library**, enable **Google Drive API**.
2. In **Google Auth Platform**, set the app name and support email. Under **Data access**, add the scope `.../auth/drive.file`.
3. Under **Audience**, either add each person's Google address as a test user, or publish the app.
4. Under **Clients**, create a **Web application** client. Add `https://m4roon3d.github.io` as an authorised JavaScript origin. No redirect address or client secret is needed. An existing web client works too if you add that origin.
5. In this repo: **Settings > Secrets and variables > Actions > Variables**, add `VITE_GOOGLE_CLIENT_ID` with the client ID. Then run the **Deploy to GitHub Pages** workflow.
