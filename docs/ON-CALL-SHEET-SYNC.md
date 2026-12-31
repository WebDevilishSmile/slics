# ON-CALL-SHEET-SYNC.md

Plan and checklist for pulling cover weeks and jobs from the "ON CALL SHEET" Google Sheet
into the app. Built in stages; check items off as they ship.

**How to use this:** stages go in order. Each item says where the code lives. Run
`npm run build` (in a scratch copy, never while `next dev` runs) before shipping any item.
The app is used daily in production.

## Status (2026-10-10)

- **Stages 1 and 2:** deployed (2026-10-09; redeployed 2026-10-10 with the sheet id fixed).
  - The first production refresh failed with Google's `404: Requested entity was not
    found` because `ON_CALL_SHEET_ID` on Vercel was wrong. A bad key would answer 400 and
    an IP-restricted key 403, so a 404 from the tab list always means the sheet id.
- **Stage 3:** built. The webhook, the sync lock, the daily cron and the health line are
  deployed, and the admin's script is installed. The job-change alerts are built and
  tested on a scratch build. Left: a heads-up to the admin's superior, and watching the
  first real Jobs edit raise an alert.
- **Setup for stages 1–2:**
  - [x] **API key:** the Google Sheets API is enabled, with an API key restricted to it.
  - [x] **Env:** `GOOGLE_SHEETS_API_KEY` and `ON_CALL_SHEET_ID` are in `.env` and on Vercel.
  - [x] **Indexes:** `npm run db:indexes` run 2026-10-10, after stage 2's were added.
  - [x] **First reads:** the Jobs baseline (213 jobs) and the first cover weeks were read
    from a local server. They still need one refresh each on the live site to check the
    deployment.

---

## Why

Drivers write their cover picks into a shared Google Sheet. Until now the app only got
cover-bid data when an admin photographed the printed sheet and ran it through Gemini
("Upload Bid Sheet" on `/admin/cover/jobs`), and that extraction skipped the pick rows. The
sheet's `Jobs` tab (every bid job, its driver, times, hours, miles and seniority) wasn't
tracked at all.

Reading the sheet directly is exact (no OCR), keeps the picks, and lets the app record
what changed and when. Changes to the Jobs tab are worth an alert. Cover weeks were
meant to update quietly, since they change often; on 2026-10-14 the admin asked for the
same alerts there, after a job added to a week went unnoticed ("Alerts" in stage 3).

## Ground rules

- **The app never changes the sheet.** It reads with a Google API key (Sheets API v4),
  which cannot write to a sheet. No OAuth, no service account, no change to the sheet's
  sharing.
- **Only two kinds of tab are read:** the tab named `Jobs`, and tabs whose *whole name* is
  a date (`10/17/2026`).
  - Tabs are picked by name from the tab list, which carries no cell data.
  - Every other tab is never fetched, including `SHIFTERS`, which holds drivers' phone
    numbers.
- **The sheet ID stays out of git.** The sheet is shared as "anyone with the link can
  edit", so its link works as an edit key. It lives only in `ON_CALL_SHEET_ID` in `.env` and
  on Vercel. Don't paste it into code, docs or commit messages.
- **Saved, not live.** Pages read MongoDB. Only a Refresh press, the sheet's ping
  (stage 3) or the daily cron reads Google.
- **Additive.** New collections, and sheet rows marked `source: 'sheet'`. The only thing
  that replaces data is a cover-week refresh, and it asks first when the week has jobs
  uploaded from a photo. An automatic refresh skips such a week.

## The sheet's layout (as of 2026-10-09)

**Dated tab** (one per week):

- **Title row:** `JOBS AVAILABLE FOR W/E 10.17.2026`. The week in the title must match the
  tab's name, or the refresh stops.
- **Job section:**
  - Header: `Job #, NAME, Assigned Driver, Cover Reason, Sun, Mon, Tues, Wed, Thurs, Fri, Sat, Description`.
  - These are the same fields as `cover-bid-jobs`. Day cells are 24-hour times.
  - A name in **NAME** means the job has been picked.
  - `ER#####` rows have no times.
- **Pick section** (after a blank row):
  - Header: `, NAME, , , PICK #1 … PICK #7`.
  - Each row: pick time slot, name (`LAST, FIRST`), pick order, an unlabeled column, then one
    job code per pick.
  - The unlabeled column just before PICK #1 holds the driver's own job, or a status like
    `VACATION`, `FMLA`, `COVERING ER#####` or `on call`. The app calls it "Job / status".
  - A driver can be listed twice, so picks are keyed by name plus occurrence (`sheetDiff.js`).
  - **Pick order 1–20 are the cover drivers** (the owner's rule, 2026-10-10). A cover driver
    who's out that week keeps their row, grayed, with no time and no number, so the numbers
    skip (4, blank, 6). Older tabs (10/3, 10/10) list them unnumbered without skipping.
    Everyone after driver 20 is on call. The column A time is the driver's call-in time. The yellow fill on
    the names isn't kept up (15 yellow rows some weeks), so the app goes by the numbers:
    `coverDriversFromPicks` in `lib/coverDrivers.js`, shown on `/admin/cover/drivers`.
  - Unnumbered rows with red names (right after 20, and a few further down) aren't cover
    drivers.

**Tab names:**

- There are 519 tabs.
- Only the 242 whose whole name is a date (`10/17/2026`, `6/01/24`, `03.04.23`) are week
  tabs.
- `ON CALL 10/10/2026`, `HUB Drivers 10/3/2026` and `Copy of 9/19/2026` have a date in the
  name but aren't read.
- Two old tabs are misnamed (`1/17/2025`, `02.18.22` aren't Saturdays), so they never
  match a week.
- The jobs tab is named `Jobs`.

**`Jobs` tab:**

- **Header row** (26 columns): `Job Name, Driver`, then `Start, Hours, Miles` for each of
  Su…Sa, then `Description, Hours for Week, Seniority`.
- **Size:** 213 rows (41 KB). `Job Name` is unique. 64 rows have no driver (the
  SH/SL/ORS/WA/SP placeholders).

Parsers find headers by their text, never by fixed row or column numbers, so an inserted
row or column doesn't break them.

**A blank row inside the job list is skipped (since 2026-11-11).** The job section runs
from its header to the pick header, not to the first blank row. Dispatch adds a job by
inserting a row, which is blank until they type in it, and a blank row used to end the
section: every job under it left the week for a few seconds (`PUSH-NOTIFICATIONS.md` →
"Sheet digests"). A row with text only outside the job's own columns isn't a job. A tab
with no pick header still ends its jobs at the first blank row.

**A NAME that starts with an asterisk is a note, not a driver (since 2026-11-11,
`lib/nameNote.js`; a `#` works too).** Tiago asked for a way for dispatch to mark the
notes they put under NAME. The 19 tabs from 7/11 to 11/21/2026 had about a dozen ("COVER
DAY-BY-DAY", "NO PT … TO COVER. FDR COVERING"), every one on a job that wasn't up for
picking, and one `VACANT` row in a pick list; none started with `*` or `#`, so nothing
saved reads differently.

- **On a job's row** the job is spoken for all the same (`isPicked`): drivers see it as
  taken, as they did before, and never the note. Admins see "Note" instead of "Picked"
  (`PickedLabel`) and the words as "Note: …" (`displayJobName`, `lib/names.js`) on Cover
  Jobs, the job dialog and Cover History. A note for drivers about an open job belongs in
  Description.
- **In the pick list** the row isn't a driver: `parsePicks` skips it, so it has no place
  and nobody's account can match it.
- If a noted job should ever stay open for drivers instead, that's `isPicked`
  (`lib/coverBidJobRow.js`) and `picked` in `toDriverCoverJob`; ask before changing it,
  since every note seen so far closed the job.

**Section headings in the job list (since 2026-11-30, `sectionHeading` in
`lib/coverSheetParser.js`).** `print/SHEET-IDEAS-FOR-DISPATCH.pdf` asks dispatch (ideas 1
and 4) to put the sleeper seats and the shifter jobs under their own headings instead of
hiding rows, and Tiago chose sections over a shifters tab of their own. A row whose Job #
says `SLEEPER TEAMS` or `SHIFTER JOBS` (any case, after an optional `*` or `#`, with
anything after it, like "(NOT FOR BID)"), and whose other job cells are empty, is a
heading, not a job. Under `SLEEPER TEAMS` rows are read as before (the `ER` seats hide
themselves). Under `SHIFTER JOBS` every row, up to the next heading or the pick header,
gets `sheetHidden` as if its row were hidden in the sheet, so a shifter job reads the
same either way and moving the rows from the top into the section changes nothing saved.
A row with a time, a name or a route in it is a job, whatever its Job # says.

Before it shipped, the new reader and the live one read the 12 real tabs from 9/26 to
12/12/2026 (none has a heading) and saved exactly the same jobs and picks; and on the
sample sheet's week with both headings, the live reader made each heading a job and
showed SH02, SH07 and WA08 to drivers, while the new one skipped the headings, kept the
three from drivers and read the pick list the same.

## Conventions for the sheet (2026-11-11)

`print/ON-CALL-SHEET-CONVENTIONS.pdf` is a four-page printable for the people who keep the
sheet, SLICs staff and cover drivers: a posting checklist, what to write in each column
and why, the standard words for the status column, and how a change travels to drivers'
phones. Its source is `print/on-call-sheet-conventions.html`; print it again with headless
Chrome (`--headless=new --no-pdf-header-footer --print-to-pdf=…`). Every name in it is
made up, and it must never carry the sheet's link.

It was written from a read-only survey: the 30 dated tabs from 5/2 to 11/21/2026 (through
`lib/googleSheets.js`, names never printed) and the change logs from 10/14 to 11/11
(`cover-job-changes` 1,800 rows, `cover-bid-pick-events` 1,306, `sheet-job-changes`
2,508). What it found, for whoever revises it:

- **Kept well:** both header rows identical in all 30 tabs; all 2,456 day cells since
  August valid 24-hour times; 122 drivers on the pick lists, none spelled two ways.
- **Stops a week from saving:** 2 tabs with no title row (5/16, 8/15) and 2 whose title
  said another date (7/4, 8/22).
- **Puts drivers in the wrong place:** a pick number repeated in 7 of 15 weeks since
  August (none since 10/10); one driver listed twice in 4 weeks.
- **Notes under NAME:** about a dozen in 19 weeks, unmarked, each read as a driver by that
  name. The PDF asks for a leading asterisk (above).
- **Free text:** a job's NAME is a last name only 61% of the time, so 4 to 11 a week
  can't be matched to a pick-list name; nearly 50 wordings of Cover Reason and more than
  70 of the status column for about a dozen meanings each.
- **How dispatch works:** a week is built Sunday to Wednesday before bid Thursday (72%
  of job-list edits), one cell at a time, in the dated tab itself; W/E 11/21 took 166
  jobs added and 142 removed to reach 51. On 11/3 the Jobs tab's Driver and Seniority
  columns changed for all 298 jobs and changed back within 67 seconds.

**Hidden rows are read on purpose (decided 2026-10-10).** The sheet's owner hides rows
with "Hide row": on 10/17/2026, the picked jobs SH16, WA09 and SH12, and pick rows for
drivers with no picks. The 10/10 and 10/24 tabs hide pick rows the same way. The
Sheets API returns hidden rows like any other, and the app keeps them.

**Since 2026-10-14 hidden job rows are kept from drivers** (`COVER-JOB-HIDING.md` →
"Automatic hides"). The hidden job rows are the shifter jobs at the top of the tab, which
aren't for cover drivers (on 10/24/2026: SH16, WA03, WA09 and SH12). A refresh makes one
more request per tab for `rowMetadata.hiddenByUser` (`getHiddenRows`,
`lib/googleSheets.js`), which carries no cell data, and saves each job's `sheetHidden`.
Admins still see them on `/admin/cover/jobs`, labeled "Hidden in sheet". Sleeper jobs
(`ER` and a digit) are hidden the same way, and a row the tab lists twice with every
field the same is saved once (`dedupeJobs`, `lib/coverSheetParser.js`).

---

## Stage 1 — Refresh a cover week on `/admin/cover/jobs` (built)

Replaces the photo upload with a **Refresh** button for the week picked on the calendar.

- [x] **Sheet reader.** `lib/googleSheets.js`, server-only, plain `fetch`, no new dependency:
  - `listTabs()`: tab names and ids only.
  - `getTabValues(title)`: formatted values, exactly what people see.
  - Env `GOOGLE_SHEETS_API_KEY` and `ON_CALL_SHEET_ID`, both in `.env.example`.
- [x] **Tab names.** `lib/onCallSheet.js`:
  - `weekEndingFromTabTitle` matches a name that is *only* a date: `M/D/YYYY`, `M.D.YYYY`,
    or a 2-digit year.
  - Also here: `findWeekTab`, `findJobsTab`, `isSaturday`, `formatWeekEnding` and
    `SheetFormatError`.
- [x] **Parser.** `lib/coverSheetParser.js`:
  - `parseCoverTab(values)` → `{ weekEnding, jobs, picks }`.
  - Day cells go through `normalizeDayTime` (`lib/dayFormat.js`).
  - Tested on a CSV download of the 10/17/2026 tab: 35 jobs and 59 pick rows.
- [x] **Diff helper.** `lib/sheetDiff.js`: `diffByKey(oldRows, newRows, { keyOf, flatten })`
  → added / removed / changed. Shared with stage 2.
- [x] **Preview.** `npm run sheet:preview -- YYYY-MM-DD [--tabs]` or `-- --jobs`
  (`scripts/previewSheetWeek.mjs`). It prints what a refresh would save and never writes.
- [x] **Storage:**
  - `replaceCoverBidJobsForWeek` in `lib/db/coverBidJobs.js`:
    - It inserts the sheet's rows (`source: 'sheet'`, sheet order) before removing the old
      ones, so a failure never leaves the week empty.
    - It writes nothing when nothing changed.
  - `lib/db/coverBidPicks.js`:
    - `cover-bid-picks`: one doc per week, plus who refreshed it and when.
    - `cover-bid-pick-events`: one row per pick that changed. A week's first refresh records
      none.
  - Indexes in `scripts/createIndexes.js`.
- [x] **Shared refresh.** `refreshCoverWeek()` in `lib/onCallSheetSync.js` returns
  `{ status: 'ok' | 'no-tab' | 'uploaded' | 'format', message, data }`. The button's route
  and stage 3's webhook both call it.
- [x] **Routes:**
  - `POST /api/cover-bid-jobs/refresh` `{ weekEnding, replaceUploaded? }`: admin-only,
    rate-limited per user. Responses:
    - 400: `weekEnding` isn't a Saturday.
    - 404: no tab for that week.
    - 409: the week has uploaded jobs; the client asks before retrying with
      `replaceUploaded`.
    - 422: the tab isn't laid out as expected.
    - 502: Google or the database failed.
  - `GET /api/cover-bid-jobs/picks?weekEnding=` reads Mongo only.
- [x] **Page.** On `/admin/cover/jobs`:
  - `BidSheetUploader` is gone from the page.
  - `SheetRefreshButton` ("Refresh W/E … from sheet") confirms in place and asks before
    replacing uploaded jobs.
  - `CoverBidPicks` under the jobs shows the picks table, "refreshed … by …" and the recent
    changes.
  - `PickedByList` sits in the job dialog, through its `footer` prop.
  - The page fetches picks once with `hooks/useCoverBidPicks.js`.
- [x] **Picked jobs gray out.** A job whose NAME column has text has been picked
  (`isPicked`, `lib/coverBidJobRow.js`).
  - It shows grayed (`pickedSx`) with a "Picked" label (`PickedLabel`), both in
    `components/coverBidJobs/jobGrid.jsx`.
  - It still opens on a tap or click.
  - This applies on `/covers` and `/admin/cover/jobs`, as tables and cards.
  - "cut" in NAME counts as picked too.
- [x] **Keep the old upload code for now** (deleted in stage 4, 2026-10-10):
  - `BidSheetUploader.jsx`, `BidSheetSourceViewer.jsx`, the `extract` route and
    `GEMINI_API_KEY` stay, unused by the page, until stage 4.
  - Putting the button back is one line if the sheet route fails.

## Stage 2 — All jobs on `/admin/jobs`, with a change history (built)

- [x] **Parser.** `lib/jobsSheetParser.js`:
  - `parseJobsTab(values)` → one row per job:
    `{ jobName, driver, days: { sun: { start, hours, miles }, … }, description, weekHours, seniority }`.
  - `flattenJob` (fields like `driver`, `mon.start`, `weekHours`) and `fieldGroup`
    (driver / times / description / seniority).
  - Tested on a CSV download of the tab: 213 jobs, with drivers, times and seniority
    matching the sheet.
- [x] **Storage.** `lib/db/sheetJobs.js`:
  - `sheet-jobs`: the current snapshot, one doc per `jobName`, in sheet order. A job that
    leaves the sheet gets `removedAt`; it isn't deleted.
  - `sheet-job-changes`: one row per field that changed, plus added/removed jobs:
    `{ jobName, kind, field, group, from, to, seenAt, source }`.
  - The first refresh is a baseline and records no changes.
  - A job name listed twice keeps its first row; the repeats are noted in `sync-state`.
  - `sync-state` `{ _id: 'jobs', lastSyncedAt, lastSource, duplicates }` records each read.
    Stage 3's lock and ping times go in the same collection.
  - For stage 3: `getUnseenJobChanges(iso)`, `getUnseenJobChangeRows(iso)` (the push's
    summary) and `latestJobChange()`.
  - Indexes in `scripts/createIndexes.js`.
- [x] **Shared refresh.** `refreshJobsTab({ source })` in `lib/onCallSheetSync.js`.
- [x] **Routes:**
  - `POST /api/sheet-jobs/refresh`: admin-only, rate-limited.
  - `GET /api/sheet-jobs/changes?before=&beforeId=&job=&group=`: newest first, 100 per
    page. One refresh's changes share a `seenAt`, so paging also uses the id.
- [x] **Page.** `app/admin/jobs/page.jsx`:
  - A server component reading Mongo; the panel renders in the browser (`HydrationGuard`)
    so times are local.
  - Refresh button with "Last checked …".
  - A **Changes** feed grouped by day, with filter chips (All / Driver / Times /
    Description / Seniority) and "Show older". Tapping a change opens its job.
  - **All jobs**, searchable by job, driver or route: a table when wide, cards on a phone.
  - A job dialog with details, schedule (start / hours / miles) and that job's history.
  - Since 2026-12-31 the feed and the jobs are two views, **All jobs** (the default) and
    **Changes** (`?view=changes`, where the banner and the push link), with the number of new
    changes on the Changes button.
  - Components are in `components/admin/sheetJobs/`.
- [x] **Navigation.** `['/admin/jobs', 'Jobs']` in `PAGE_TITLES`; `/admin` already links
  to it.

## Stage 3 — Your script, automatic sync and job-change alerts (in progress)

The admin runs the Apps Script from their own Google account; the guide is
`docs/guides/on-call-sheet-apps-script.md`. When the `Jobs` tab or a dated tab is edited, the
script pings the app, and the app re-reads that part of the sheet. Jobs changes raise an
alert, and since 2026-10-14 so do cover weeks.

- [x] **Guide.** `docs/guides/on-call-sheet-apps-script.md`:
  - A standalone script with two installable triggers:
    - `onSheetEdit` sends `{ tab }`, only for `Jobs` or a dated tab;
    - `onSheetChange` sends `{ changeType }` for added or removed rows, columns or tabs.
  - **The webhook must match it:**
    - `POST https://www.slics.app/api/webhooks/on-call-sheet`;
    - header `x-sheet-secret` (the script property `APP_SECRET`);
    - answers 200 when done, 202 when queued behind a running sync, 401/403 for a missing
      or wrong secret.
  - Until the webhook ships, `testPing` gets 404.
- [x] **Webhook.** `app/api/webhooks/on-call-sheet/route.js` (POST, `maxDuration` 60):
  - Checks the secret against `ON_CALL_SHEET_WEBHOOK_SECRET` with `crypto.timingSafeEqual`
    on SHA-256 hashes (401 when missing, 403 when wrong).
  - Has a global `checkRateLimit` (120/min) and records `lastPingAt` and the ping's body in
    `sync-state` `{ _id: 'ping' }` (`recordSheetPing`).
  - `{ changeType: 'TEST' }` (the script's `testPing`) reads nothing and answers 200.
  - Otherwise it calls `syncFromSheet(hint)` (`lib/onCallSheetSync.js`). The body is only a
    hint about what to re-read. Data always comes from the sheet:
    - `{ tab: 'Jobs' }` → `refreshJobsTab({ source: 'ping' })`.
    - `{ tab: '<date>' }` → `refreshCoverWeek` for that week, only if its Saturday is today
      or later (America/New_York). Older weeks are ignored.
    - Any other tab → nothing.
    - No tab → Jobs plus every dated tab from this week on (one tab list for all).
  - Automatic cover refreshes pass `replaceUploaded: false` and no user. `'uploaded'` means
    "skip this week": it's recorded as the outcome, not as an error, with no alert.
  - Answers 202 only when every target was already being read.
- [x] **Sync lock.** `lib/db/syncState.js`, used by `syncTarget` in `lib/onCallSheetSync.js`:
  - Each target (`jobs`, `week:YYYY-MM-DD`) has a 60 s lease in its `sync-state` doc
    (`acquireSyncLock`: an upsert whose duplicate-key error means "held").
  - A ping that finds it held sets `pending: true` and gets 202. If the holder let go in
    between, it tries once more to take it.
  - `releaseSyncLock` only lets go when `pending` is unset; otherwise it renews the lease
    and the holder reads again. At most 3 passes; after that the flag stays set for the
    next ping or the cron.
  - A full read (the daily cron) clears the error of a week whose tab is gone from the sheet
    (since 2026-12-31, `clearErrorsWithoutTab`), as after the move to the 2027 sheet.
  - Records `lastRunAt`, `lastOutcome` and `lastError` (`{ message, at }` or null) per
    target. The Jobs doc keeps its `lastSyncedAt` / `lastSource` from stage 2.
  - Tested 2026-10-10 on a scratch build against a throwaway database: 401/403, SHIFTERS
    and a past week read nothing, `TEST` reads nothing, a full ping read Jobs and three
    weeks in 2.8 s, and two Jobs pings at once gave one 202 and one 200 with 2 passes.
- [x] **Daily backstop.** `vercel.json` cron → `GET /api/cron/on-call-sheet-sync`, at
  10:00 UTC (6 AM Eastern in summer, 5 AM in winter). Hobby runs crons once a day, at
  some point within the scheduled hour, and only on the production deployment.
  - It checks `Authorization: Bearer ${CRON_SECRET}` (`secretsMatch`, `lib/secretsMatch.js`,
    shared with the webhook) and does the same full refresh as a ping with no tab
    (`syncFromSheet({}, { source: 'cron' })`).
  - Tested 2026-10-10 on a scratch build against a throwaway database: no token, a wrong
    token or the bare secret → 401, POST → 405, the right token read Jobs and three weeks
    in 3.1 s with `lastSource: 'cron'`.
- [x] **Alerts** (the Jobs tab; cover weeks below, since 2026-10-14):
  - **Seen marker:** `jobChangesSeenAt` on the admin's `users` doc (server-side, so phone
    and desktop agree), through `getJobChangesSeenAt` / `markJobChangesSeen` in
    `lib/db/users.js`. `null` means everything since the baseline is new. The mark only
    moves forward (`$max` on the ISO string), so a page posting late can't undo a newer
    one.
  - **`GET /api/sheet-jobs/unseen`** (admin-only) → `{ count, jobs, latest: [3] }`, from
    `getUnseenJobChanges` (`lib/db/sheetJobs.js`). `jobs` is the distinct job names,
    newest first, at most 20. `/admin` calls the same function on the server.
  - **`POST /api/sheet-jobs/seen` `{ upTo }`:** marks seen up to the newest change the page
    *rendered*, not "now", so a change arriving at the same moment isn't cleared unseen.
  - **Banner on `/admin`:** `components/admin/sheetJobs/JobChangesNotice.jsx`, a
    `SoftNotice`:
    - "**3 job changes** since you last looked (LV56, BE11)", the latest 3 on one line
      each, and "View changes" → `/admin/jobs?view=changes`.
    - Nothing when the count is 0.
  - **Menu badge** (`components/header/UserMenu.jsx`, admins only):
    - A numbered `Badge` on the Admin row and a dot on the menu button.
    - The text changes too ("3 job changes"), not color alone.
    - The count lives in `lib/jobChangesStore.js` (the `lib/tipsStore.js` pattern),
      fetched from `/unseen` when the path changes.
  - **Clearing:** opening the Changes view on `/admin/jobs` (since 2026-12-31; the whole page
    before) POSTs `/seen` with its newest change's `seenAt`
    (only when that's newer than the mark) and zeroes the store (`markJobChangesSeen` in
    `lib/jobChangesStore.js`). A version counter drops any count fetched before the POST
    lands. The feed puts a "New" label on changes after the mark the page opened with,
    for the whole visit.
  - Tested 2026-10-10 on a scratch build with a seeded throwaway database:
    - `/unseen` and `/seen` answer 401 signed out.
    - With the mark a day back, 4 of 5 changes counted (SH03, BE11, LV56).
    - The banner, the feed's "New" labels, the Admin row's badge and the menu button's
      dot ("Open menu, 3 job changes") were checked at 390px, light and dark.
  - **The push** names what changed: "LV93 driver changed and LV57 times changed", or
    "7 jobs added, 1 removed, 2 changed" past three jobs (`lib/pushEvents.js`). Job codes
    and the kind of field only, never a value: a value can be a driver's name. Since
    2026-11-11 it's a digest, sent once the sheet has gone quiet, that says where each
    job ended up (`PUSH-NOTIFICATIONS.md` → "Sheet digests"); the same for cover weeks
    below, whose picks moved to the Cover picks kind.
- [x] **Alerts for cover weeks** (2026-10-14). Until then a week's jobs were replaced
  without a record of what changed, and the only alert was a push that's off by default
  and that Apple refused (`PUSH-NOTIFICATIONS.md`, "Worth knowing"), so a job added to
  W/E 10/24 went unnoticed. Now it works like the Jobs tab:
  - **`cover-job-changes`** (`lib/db/coverJobChanges.js`): `replaceCoverBidJobsForWeek`
    diffs the saved week against the tab (`diffCoverJobs`) and records each job added,
    removed or changed, field by field, keyed by job number like the hides. A week's
    first save is one `posted` row. Jobs that only moved up or down the tab aren't a
    change, so they send nothing. The rows go in before the jobs are replaced: a failure
    in between records a change twice rather than losing it. `source` says what read it.
  - **Seen marker:** `coverChangesSeenAt` on the admin's `users` doc, the same rules as
    `jobChangesSeenAt` (`getCoverChangesSeenAt` / `markCoverChangesSeen`).
  - **Routes:** `GET /api/cover-job-changes` (every week's changes, newest first, 10 a
    page, with the admin's mark on the first page), `GET /api/cover-job-changes/unseen` →
    `{ count, latest: [3], week }` and `POST /api/cover-job-changes/seen { upTo }`.
  - **Banner on `/admin`:** `coverBidJobs/CoverJobChangesNotice.jsx`: "**3 cover job
    changes** since you last looked", the latest 3 ("W/E 10/24/2026 · SH16 · added"), and
    "View changes" → `/admin/cover/jobs?week=` the newest one's week.
  - **Menu badge:** counted with the others ("2 cover job changes"), from
    `lib/coverJobChangesStore.js`.
  - **Clearing:** the **Job changes** list on `/admin/cover/jobs`
    (`coverBidJobs/CoverJobChangesFeed.jsx`), under Refresh, shows every week's changes
    with "New" on the unseen ones (the latest 3, or every new one, then "Show all" and
    "Show older"). Showing them moves the mark. Tapping a change opens its week.
  - **The push** (`coverJobs`, on by default since 2026-10-14): each admin's unseen
    changes, week by week: "W/E 10/24/2026: SH16 added and LV92 times changed." A week
    posted since they looked is "W/E 10/31/2026 posted with 31 jobs." Job numbers and the
    kind of field only: a cover job's `name` is a driver's, and its reason is why they're
    off. One tag, so a burst of pings updates one notification.
  - **Activity:** the super admin's feed has a "Cover jobs" kind, one row per read that
    changed a week.
  - Checked 2026-10-14 against production, read only: the new queries run under Stable
    API strict, both current weeks' tabs matched their saved jobs (nothing pending), and
    the routes answer 401 signed out on a production build. Not yet seen: a real sheet
    edit raising the banner, badge and push.
- [x] **Health on `/admin/jobs`:** `components/admin/sheetJobs/SheetSyncHealth.jsx` under
  the Refresh button, fed by `getSheetSyncHealth` (`lib/db/syncState.js`).
  - "Last checked …" names what read it: Refresh, a sheet edit or the daily check
    (`lastSource`).
  - "Sheet notifier: last ping …".
  - A warning Alert after 2 days with no ping (or none ever): "Your sheet script may be off".
  - An error Alert per target whose last read failed, for the Jobs tab and weeks from today
    on (an old week's error is dropped). It clears on the next good read of that target.
  - `todayInNewYork` moved to `lib/onCallSheet.js` so the page can use it.
  - Checked 2026-10-10 at 390px, light and dark, on a scratch preview page with healthy,
    silent and failing states.
- [x] **Env** (`.env.example`):
  - [x] `ON_CALL_SHEET_WEBHOOK_SECRET` (`openssl rand -hex 32`; the same value is the
    script's `APP_SECRET`): in `.env` and on Vercel since 2026-10-10.
  - [x] `CRON_SECRET`: in `.env.example`, `.env` and on Vercel since 2026-10-10. Without
    it the cron route answers 500.
- [x] **Install.** The admin installed the script on 2026-10-10; `testPing` answered 200.
  - [x] A heads-up to their superior.

## Stage 4 — Cleanup (after stage 1 has run for a few weeks)

- [x] **Delete the photo upload** (2026-10-10, early: the app had no other use for Gemini).
  - `BidSheetUploader.jsx` and `BidSheetSourceViewer.jsx`, plus the uploaded-page branch in
    `CoverBidJobReviewDialog.jsx`.
  - `app/api/cover-bid-jobs/extract` and its `coverBidJobs/extract` alias.
  - `@google/genai` and `GEMINI_API_KEY`.
- [x] **Docs.** `CLAUDE.md`'s cover bid jobs section, `.env.example`, the privacy page,
  `OPERATIONS.md` and `SECURITY.md`.
- [ ] **Outside the repo:** revoke the key in Google AI Studio and remove `GEMINI_API_KEY`
  from the local `.env`. It's already gone from Vercel (checked 2026-10-14).

---

## Verifying

- **Stage 1:**
  - `npm run sheet:preview -- 2026-10-17 --tabs` reads only the requested dated tab, with
    `SHIFTERS` listed as not read.
  - Its jobs and picks match the sheet.
  - In the app:
    - A refresh shows the week and its calendar dot.
    - A second refresh reports no pick changes.
    - A week with no tab shows the "no tab" message.
    - A week with uploaded jobs asks before replacing them.
    - Reloading the page makes no Google call.
- **Stage 2:**
  - `npm run sheet:preview -- --jobs` shows 213 jobs.
  - The first refresh saves them as a baseline with no changes.
  - A second refresh reports "no changes".
  - A later refresh after a real edit shows only that edit.
- **Stage 3:**
  - `curl` the webhook:
    - no secret → 401, wrong → 403;
    - `{tab:'SHIFTERS'}` → 200, nothing read;
    - `{tab:'Jobs'}` → Jobs re-read;
    - two at once → one 202, then one extra pass.
  - The cron route without the bearer token → 401.
  - Once a real Jobs change comes in, the `/admin` banner and the menu badge show it, and
    opening `/admin/jobs` clears both.
    - `.env` points at production, so a hand-made test change goes in only with the
      admin's OK, and is deleted after.
  - Never make test edits to the sheet.

## Worth knowing

The sheet is shared as "anyone with the link can edit". That's the owner's decision, not
the app's. If someone wipes it, stage 2's history shows a burst of "removed" and the
snapshot keeps the last values.
