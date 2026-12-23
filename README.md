# SHEQ

A responsive Next.js and TypeScript frontend for a construction safety demo. All records are fictional. Use the demo for product walkthroughs only. Checklist questions, ratings, RAMS text and sign-offs are illustrative and require expert review before any operational use.

## Run locally

Use Node.js 22 and npm. From the project directory run

```sh
npm ci
npm run dev
```

Open [the local dashboard](http://localhost:3000). For a production preview run `npm run build` followed by `npm start`.

## Demo walkthrough

1. Open Sites and add a project. Click or tap the map to place a pin, then drag it to refine the location. With the map focused, use the arrow keys to pan and Enter to place the pin at the centre. The map uses OpenStreetMap tiles. Choosing Find postcode sends only the entered UK postcode to Postcodes.io. Both the lookup and pin are optional.
2. Open Inspections, select Scheduled and arrange a visit. Start it, answer a few checks and save a draft. Reopen it from the schedule or Drafts.
3. Complete the checks and sign-offs. Open the inspection from the register or a site. Use Findings to see red and amber checks, then select the flag beside a check to raise a notice with its comment and photo. Raise notice in the side panel starts at the first finding. You can switch the source finding on the form.
4. Record the resolution, submit for review and verify closure. Compare Dashboard and Reports using the same site and period.
5. Open RAMS to create a document, use a trade template or generate a draft. Save, review and download a PDF.
6. Use Settings to reset sample records and preferences. This discards local edits for the current browser origin.

## RAMS

Select a status card and combine search, site, work category and update period to narrow the register. Export CSV includes every matching row across pages. Site-specific RAMS creation keeps the project fixed.

Generate with AI opens a work brief. Select the sections to draft, add the activity, description and conditions, then generate. Undo restores the previous text before the next edit. The project and brief are retained. Preview shows the whole document. A draft needs a title and a project. Review requires text in all five sections.

Browser AI uses the device's built-in LanguageModel API with structured output when available. If a model download is required, choose Browser AI explicitly to start it. Local demo ranks example topics using the work brief and assembles editable text without a model download. The page labels the active engine. Neither option sends the brief to a remote service.

Use Return to draft to record requested changes or Review & approve to add a fictional full name, optional signature and notes. Saving an edit starts an unsigned version. Previous versions created here are available from Version history, including their original sign-offs and PDF export. Duplicate creates a separate unsigned draft.

## Site details

Open a site to view its inspection history, open notices and planned visits. The seven sections have individual URLs. Records created here stay assigned to this site without changing the workspace filter. From Inspections, use Scheduled visits to plan or start a visit. Reports exports the selected period as a PDF or CSV. Open full reports carries the same site and dates into the wider reporting tools.

## Inspection details

New and edited inspections share a form. Select a section or use Next unanswered check. Select the same mark again to clear it. Red and amber checks open a comment and photo area. The evidence button also works on any other check.

Enter both full names for final sign-off. Each signer can also draw with a mouse, pen or finger, undo a stroke or clear their drawing. Drafts can retain partial sign-offs. The drawings are stored in this browser and included in the inspection PDF. Use fictional names and sample marks for demonstrations. The app does not verify identities.

Search by check number, section, question or comment. Filter by mark, unanswered checks or photos. Jump to section opens an individual group or takes you to linked notices and sign-offs. The score and downloaded PDF always cover the whole record, even when filters are active. Drafts show a provisional score and can be resumed from the detail page.

## Observations

Open Observations or the Observations tab on a site. Each segment in the register represents one of the seven CDM checks in checklist order. With findings includes drafts with red or amber answers. Combine a severity and category to find a specific issue. The CSV includes all seven answers for each matching record.

Select Yes, No · Amber or No · Red for each check. These score 10, 5 and 0 respectively. Click a selected answer again to clear it. Use the evidence button for comments and photos. Save a draft at any point after filling in the required visit fields. Completion requires all seven answers and both names. The optional signature drawings appear on the record and in its PDF.

Use the flag on a completed observation to raise a notice from that specific finding. The notice keeps a link to the original observation.

## Non-compliance

The six views separate the workflow stage from the deadline. Open actions includes all outstanding notices, including those in review. Use the filters and search together, then export all matching rows to CSV.

Raise a notice directly or select a completed record for the same project. Select a finding to copy its title, description and photo. Save progress as work continues and submit a description of the completed work for review. A reviewer can return it with feedback or enter their name and optionally draw a signature to close it. Download PDF includes the saved evidence, history and current verification. Reopening clears that verification and retains the work and history.

## Reports

Choose a rolling 1, 3 or 6 months, or use Custom to enter two dates or pick them on the calendar. Both dates count. Each preset ends today and starts on the corresponding day of the earlier month, clamped to its last day. Use this month selects the displayed calendar month through today. A dashboard or site link preserves its own dates.

Use Filters for a site, inspection type or person in control. Notice counts use the date issued and the current status. The person filter applies to the notice assignee. The inspection type filter applies to linked notices, even if the source visit is older. Click an activity bar, metric or ranking row to see the records behind it.

Generate report offers a one-page executive summary and a full PDF with grouped results and registers. From a table view, select the table to export just those rows and visible columns. Export CSV downloads the active view across all pages.

## Data and scoring

- Zustand saves demo data in local storage for this browser and port. No account, backend or real email service is connected. Large photo collections can exceed browser storage. A warning appears when a save fails.
- Inspection marks 0, 5 and 10 represent red, amber and green. The percentage is the earned marks divided by available marks, excluding unanswered and N/A entries. An inspection without a scored answer has no score. Dashboard compliance averages completed, scored inspections in the period.
- The dashboard category table includes completed inspections, observations and site setup checks under Health & Safety. Its marks count individual green, amber and red answers. Categories without editors use historical demo totals, including one sample environmental record. A dash means the category has no mark breakdown.
- Marks & notices compares counts in the selected period against the original references of 750 amber marks, 70 red marks and 10 notices. Percentages can exceed 100%. Issued notices include closed records, as in Reports. The Open notices card shows all outstanding work across selected sites regardless of issue date.
- The active-site register sorts by address, progress, compliance or open actions. Progress comes from the site details. Compliance uses the selected period. Recent activity shows the latest six events for the site selection, with times where recorded.
- The demo uses the original inspection group sizes of 13, 18, 21 and 11. The question text is representative. Training, Sustainability and Quality are coming-soon pages. Contractor Vetting and ISO are omitted.

## Verification

Run `npm run typecheck`, `npm test` and `npm run build`. The tests cover project links, scoring, date boundaries, closure, template selection, CSV escaping and PDF generation.
