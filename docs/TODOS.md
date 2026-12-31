# TODOs

The hub: everything to do and every idea worth keeping, one line each, linking to the doc
with the detail. Items move **Inbox → Ideas → Next → Now → done**, and a done item goes to
`archive/DONE.md` (`README.md` → "Conventions" has the rules). Use absolute dates.

---

## Inbox

<!-- Add anything here, any wording. -->

- [ ] **Check for Users with duplicate accounts** Users create accounts using different email addresses. I would like to have a filtering option in the admin/users page that shows all users with the same name or similar name.
- [ ] **Jobs Page** Make sure the jobs are coming from the new Google Sheet. Also, let's put the changes and the table separately. It is too cluttered otherwise.

---

## Now

Built and live, waiting on a check or a step only Tiago can do.

- [ ] **Year-end card** (live since 2026-12-31, badges included; only the super admin has
      it): try it on a phone, Share included, and link the
      supporters under "No matching account" on `/admin/super/supporters`, or their cards
      won't show their coffees. Then turn on "Year-end card for every driver"
      (`/admin/super/features`). It comes down January 18, 2027 (`YEAR_CARD` in `constants.js`)

- [ ] **Home buildings** (steps 1–4 built 2026-11-16, `MULTI-HUB.md` "Home base"): 202 of
      222 accounts were unknown; on 2026-12-05, 93 of 247 had answered (12 outside BETPA,
      most often BAYNJ). Watch Home buildings on `/admin/super` fill in, check each
      building under Added by drivers, and see the `/home` card on a real driver's phone

- [ ] **Jobs page** (`/jobs`, built 2026-11-14, admins only): try it on a phone and a wide
      screen, then go through the rollout checklist before turning on "Jobs for verified
      drivers" (`JOBS-PAGE.md` → Verifying)
- [ ] **Creator mode** (stage 2 built 2026-11-12): try every driver page on a phone as the
      super admin, then record the tutorials with it (`CREATOR-MODE.md` → Checklist)
- [ ] **SLIC directions** (stages 1–3 live 2026-11-12): go over each route on its edit page
      (`ROUTE-REVIEW.md`; move arrival notes out; NWTVA done), and on a phone try Read
      aloud, Step by step and the two documents now on production (`SLIC-DIRECTIONS.md`)
- [ ] **Sheet conventions:** print `print/ON-CALL-SHEET-CONVENTIONS.pdf` for dispatch. The
      digests and blank-row reading it describes are live (checked 2026-11-13)
- [ ] **Cover reports** (built 2026-11-07, none filed yet): send a test report from
      `/covers` on a phone, check the push, the menu badge, the `/admin` banner and
      `/admin/cover/reports`, then Delete it (`COVER-BIDDING.md` → "Reference only and
      cover reports")
- [ ] **Password reset:** on a phone, open an admin-made link for a test account, and an
      emailed reset sent to a password account (the 2026-10-12 test went to a Google
      account) (`archive/PASSWORD-RESET.md` → "Verifying")

---

## Waiting

- [ ] **Waiting on dispatch (2026-11-16): `print/SHEET-IDEAS-FOR-DISPATCH.pdf`.** All 16
      ideas work with the app as it is: since 2026-11-30 it reads the `SLEEPER TEAMS` and
      `SHIFTER JOBS` headings (ideas 4 and 1; `ON-CALL-SHEET-SYNC.md` "Section headings").
      When dispatch first uses the sections, watch that week on `/admin/cover/jobs`: the
      shifter jobs should be labeled "Hidden in sheet" and nothing else

- [ ] **On hold (2026-12-05), likely until the new year: Covers stage 3,** picking in the
      app on the clock, with auto-pick (`COVER-BIDDING.md` → "Stage 3"). It waits for
      dispatch to evaluate the sheet ideas above, which peak season has held up. The
      sheet has been botched several times meanwhile (two cover jobs with the same name,
      misspelled names), and picking would turn those into wrong picks. Then settle the
      open questions, starting with the source of truth once the app can't write the sheet

- [ ] **On hold (2026-11-12) until Tiago picks it back up: SLIC directions, stage 4,** the
      route as waypoints in Google Maps (`SLIC-DIRECTIONS.md`). Before then: confirm
      `ROUTE-REVIEW.md` → Do first with drivers (a gate code in a public PDF, low
      clearances) and settle its 28 app-vs-PDF mismatches

**Old data to drop.** Tiago's call; the system health page counts the two collections
(`lib/systemHealth.js`).

- [ ] the `cover` collection (20 rows), once you're sure the sheet's cover list has proven
      itself: its code went 2026-10-10, and Covers has run from the sheet since
- [ ] the `bid-jobs` collection (148 rows), when sure nobody wants the old list (`/bids`,
      its only reader, was deleted 2026-10-10 with `SECURITY.md` #7)
- [ ] `users.driverId`, the old roster link (on one account; nothing reads or writes it
      since 2026-10-10, `COVER-BIDDING.md` → "Data")

---

## Next

Nothing committed: Covers stage 3 is on hold (Waiting).

---

## Ideas

Not committed. Numbers are `RECOMMENDATIONS.md` items, where the design notes are.
Effort: S = an evening or two · M = a few evenings · L = a project with stages.

### For drivers

- **Drivers helping drivers** (M–L, #21): a driver shares the hours they can take calls,
  and drivers who need help find and call them
- **My Daily Log** (L, #1): log the day's route from your job, legs pre-filled; Tiago's
  notes are in #1
- **Forum page** for discussions (on hold since 2026-10-10). The Places count was due
  2026-11-12: by 2026-11-13, 9 places (7 since 2026-10-12) and 3 place comments in all.
  Check the `/places` pageviews in Vercel Analytics, then decide. If yes, build on the
  places comment code (`lib/db/places.js`, `components/places/`); someone has to moderate
- **Pinned SLICs** (S, #8): a star on the card; pinned SLICs lead the search list and the
  empty state (`archive/UI-SUGGESTIONS.md` #54)
- **Home-screen shortcuts** (S): "Look up a SLIC" and "My history" on a long-press of the
  icon (`app/manifest.js`, `archive/UI-SUGGESTIONS.md` #55)
- **Bottom navigation** (on hold since 2026-10-10, `archive/UI-SUGGESTIONS.md` #52): a
  prototype is on the local branch `bottom-nav-preview`. Open: the hamburger on phones,
  the back arrow on tab pages, a stronger top edge in light mode
- **Safety notes at the top of the card** (S–M, #6): low bridges, no-truck roads, a closed
  dock
- **Tip freshness** (S, #7): a tip's age, and "Still right?" after 6 months
- **Share a SLIC** (S, #9): `navigator.share` with the `/home/<slic>` link
- **"What's new" after a release** (S, #10): a one-time sheet with two or three lines
- **Faster cards on a weak signal** (S, #11): keep the last lookups' address and phone on
  the device

### For the admin

- **Suspend and block an account** (M, `USER-BLOCKING.md`): signed out, posts hidden, sheet
  name kept; stage 2 blocks the same email and Google account. Open questions first
- **A data-health page** (S, #12): SLICs with no PDF or phone, stale ones, duplicates
- **An admin audit log page** (S, #14): who changed what, on one page; `admin_audit` and
  the hub's Activity cover part of it, the rest is `SECURITY.md` #17
- **Notifications for dispatchers:** `canUsePush` still goes by the admin role, so a
  dispatcher with SLIC reports gets no reports push (`archive/STAFF-ROLES.md` →
  "Follow-ups")
- **Per-person tool exceptions:** tools are per role; add overrides on an account if one
  dispatcher needs a tool the others don't (`archive/STAFF-ROLES.md`)

### Platform

- **Other hubs** (L, `MULTI-HUB.md`): stages 0–1 live 2026-11-12; stage 2 on hold until a
  hub asks or Covers picking starts, built on a new branch in its own worktree
- **A small test suite** (M, #16): the sheet parsers and the route auth test
- **CI on GitHub Actions** (S, #17): build and lint on every push
- **Schemas at the API boundary** (M, #18): zod per collection (`SECURITY.md` #11 now
  recommends per-route `validateX` functions instead)
- **Next 16** (M, #19): **by 2027-01-31**, when Next 15's security releases end
  (`SECURITY.md` #31 has the steps); #12's nonces after it, on their own
- **Error alerts** (S, #20): a 500 on a driver's phone reaches you first
- **Static public pages** (M): `/`, `/help`, `/privacy`, `/terms` and the 404 as static
  files, with the header's signed-in parts from the client. Less pressing on Vercel Pro
  (the team's plan, checked 2026-10-22)
- A dev database (#15) is under Security → #20

---

## Security

Detail in `SECURITY.md` (re-evaluated 2026-12-31); its "At a glance" table has each
item's risk and change risk. In this order:

- [ ] **#31** what's left: Next 16 by 2027-01-31 (Platform), `@vercel/blob` 3, `mongodb` 7
      once the adapter allows; merge Dependabot's PRs as they come
- [ ] **#15** unique indexes on `users.email`, `accounts`, `slics.numSlic` (no duplicates
      on production, checked 2026-12-31)
- [ ] **#20** console checklist; first the dev database (`DEV-DATABASE.md`, stages 1–2 done
      2026-11-12): stage 3, `.env.development.local` and the dev-time warning; stage 4,
      Vercel Preview on it
- [ ] **#33** what's left: delete `slics-final` and `slics5` (behind Vercel Authentication
      since 2026-12-31) once nobody misses them, and `slics-beta` (a redirect to
      www.slics.app since 2026-12-31) once it has done its job; remove the old sites from
      the Google OAuth client
- [ ] then #11 (the SLIC form's field types), #17, #13 step 3, #27, #25; #12 step 2 after Next 16
- [ ] Decide: retire #14's rest, #16, #18 and #21's TTL (`SECURITY.md` section 4)

---

## Housekeeping

- [ ] **The Supabase bucket** (Customer Center Directions): SLICs stopped reading it on
      2026-12-05 (the fallback and the migration scripts are gone; every SLIC with a PDF
      has `pdfUrl`). It stayed for the old site, slics-beta (Tiago, 2026-12-06), which has
      been a redirect to www.slics.app since 2026-12-31 (`SECURITY.md` #33), so nothing
      reads it now. Delete the bucket, which closes step 1 of `SECURITY.md` #13, then the
      Supabase project
- [ ] Gemini: revoke the key in Google AI Studio and remove `GEMINI_API_KEY` from `.env`
      (still there 2026-11-13; gone from Vercel and the code since 2026-10-10)
- [ ] `/admin/drivers`: link the 20 suggested matches, add details for the new hires, and
      delete the roster rows of drivers who left
- [ ] check the three SLIC numbers on two hubs in `allHubs`: 0269 (PRORI Warwick, YARMA W.
      Yarmouth), 7752 (BAYTX Baytown, FTW1 Dallas), 9079 (LGBAP Long Beach Airport, SNAAP
      Santa Ana). Both of a pair share one set of tips
- [ ] lint for unused imports (`eslint.config.mjs`; `archive/STRUCTURE.md` #34)
- [ ] `package.json`: `"engines": { "node": ">=20.6" }`, a `"description"`, a version off
      `0.1.0`, and drop `@types/node` (`archive/STRUCTURE.md` #32, #35)
- [ ] README: fill in or remove `[Live demo link coming soon]`, add screenshots, refresh the
      usage numbers (`archive/STRUCTURE.md` #36)
