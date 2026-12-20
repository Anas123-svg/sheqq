# SHEQQ

A responsive Next.js and TypeScript frontend for a construction safety demo. All records are fictional. Use the demo for product walkthroughs only. Checklist questions, ratings, RAMS text and typed sign-offs are illustrative and require expert review before any operational use.

## Run locally

Use Node.js 22 and npm. From the project directory run

```sh
npm ci
npm run dev
```

Open [the local dashboard](http://localhost:3000). For a production preview run `npm run build` followed by `npm start`.

## Demo walkthrough

1. Open Sites and add a project. Enter optional coordinates to place the project on the map. The map uses external OpenStreetMap tiles.
2. Open Inspections, select Scheduled and arrange a visit. Start it, answer a few checks and save a draft. Reopen it from the schedule or Drafts.
3. Complete the checks and typed sign-offs. Open the finished inspection and select Raise notice to link a corrective action to the project. The first recorded red or amber finding pre-fills the notice.
4. Record the resolution, submit for review and verify closure. Compare Dashboard and Reports using the same site and period.
5. Open RAMS and choose Generate with AI. Pick a work category, add an activity description and edit the sample sections. Save, review and download a PDF. The generator uses local templates and makes no model API calls.
6. Use Settings to reset sample records and preferences. This discards local edits for the current browser origin.

## Data and scoring

- Zustand saves demo data in local storage for this browser and port. No account, backend or real email service is connected. Large photo collections can exceed browser storage. A warning appears when a save fails.
- Inspection marks 0, 5 and 10 represent red, amber and green. The percentage is the earned marks divided by available marks, excluding unanswered and N/A entries. An inspection without a scored answer has no score. Dashboard compliance averages completed, scored inspections in the period.
- The dashboard category table includes completed inspections, observations and site setup checks under Health & Safety. Its marks count individual green, amber and red answers. Categories without editors use historical demo totals, including one sample environmental record. A dash means the category has no mark breakdown.
- Marks & notices compares counts in the selected period against the original references of 750 amber marks, 70 red marks and 10 notices. Percentages can exceed 100%. Issued notices include closed records, as in Reports. The Open notices card shows all outstanding work across selected sites regardless of issue date.
- The active-site register sorts by address, progress, compliance or open actions. Progress comes from the site details. Compliance uses the selected period. Recent activity shows the latest six events for the site selection, with times where recorded.
- The demo uses the original inspection group sizes of 13, 18, 21 and 11. The question text is representative. Training, Sustainability and Quality are coming-soon pages. Contractor Vetting and ISO are omitted.

## Verification

Run `npm run typecheck`, `npm test` and `npm run build`. The tests cover project links, scoring, date boundaries, closure, template selection, CSV escaping and PDF generation.
