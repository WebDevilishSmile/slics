# DEV-DATABASE.md

A database for local work and preview deployments, filled with a copy of production that
has the people taken out (`SECURITY.md` #20, `RECOMMENDATIONS.md` #15).

## Why

`.env` points at production. So `npm run dev`, every script and every "quick check" run
against the live database, and anything clicked locally happens for real. Checking a
signed-in screen meant either a driver's own phone or a scratch preview page with made-up
data. A dev copy lets the app run locally as an admin and as a driver, with realistic
sheets, cover weeks and SLICs, and nothing anyone did there reaches a driver.

## Status (2026-11-12)

- Stage 1 is built: the seed script.
- Stage 2 is done: the `slics-dev` Atlas user, `DEV_MONGODB_URI` in `.env`, and the first
  copy, written 2026-11-12.
- Stage 3 follows.
- Stage 4 is done (2026-12-31): Vercel Preview uses the dev copy, behind Vercel's login.

## Stage 1 — The seed script (built 2026-10-14)

`npm run db:dev-seed` (`scripts/seedDevDb.mjs`). `-- --dry-run` reads and reports without
writing.

- **Reads production** with `MONGODB_URI`, using `find` only.
- **Writes the dev database** with `DEV_MONGODB_URI`.
  - It refuses a database whose name doesn't contain "dev", or one with the same name as
    production's (`test`).
  - Each run drops the dev collections it writes and copies them fresh, so re-running is
    how the copy is refreshed.
- **Each collection is kept, scrubbed or dropped** (`PLAN` in the script):
  - **Kept:** SLICs, hubs, places, tips and comments (drivers' public words), lookups
    (without private notes), report kinds (the notes are replaced), the push log, sync
    state, feature switches.
  - **Scrubbed:** accounts (made-up names, `user<N>@example.test`, no password, phone or
    picture), the roster (a made-up employee ID, since the field is required and unique, and
    no phone), and every driver name on the Jobs tab,
    the cover tabs, picks and change logs.
    - Each real driver name gets the same made-up name everywhere, so the sheets still line
      up. The dry run prints the matches before and after, and they're equal: on 2026-11-12,
      75 pick names on the Jobs tab, 327 cover-job names on the picks, 12 account links.
    - A cover job's reason, often the last name of the driver whose job it is, is swapped
      like a name, and so is each half of a change row's "name · reason" (since 2026-11-12).
    - A value with a digit isn't a name: old pick events have job codes in their name
      column. And no made-up name is ever a real driver's or account's name, so the leak
      check stays exact.
    - Admin stamps (`{ id, name, email }`) get the account's made-up name and no email.
    - Audit rows lose supporter details, and an email address as their target.
  - **Dropped:** OAuth tokens (`accounts`), `sessions`, push addresses, password resets,
    rate limits, Buy Me a Coffee events, driver claims and disputes (employee IDs), and the
    old cover/bid lists.
- **A leak check runs before anything is written.**
  - It compares every string in the scrubbed collections, and each part of a
    "name · reason", with every real email, name, phone and employee ID.
  - On any match it stops and prints only where: the collection and field, never the value.
  - The 2026-10-14 dry run: 331 last names swapped, 0 left. The 2026-11-12 one first found
    138 (cover reasons, job codes read as names, made-up names matching real ones, email
    targets), fixed as above: 363 swapped, 0 left.
- **Two test accounts** are added, from `TEST_ACCOUNT_EMAIL` / `TEST_ACCOUNT_PASSWORD` in
  `.env.local`:
  - the address itself, a super admin linked to a driver covering a job in the newest
    posted week. It's super admin on the copy only, so the feature switches and hub pages
    can be tried there;
  - `+driver` on the same address, a plain user linked to a driver on their own job.
- **The indexes** are built from `lib/db/indexSpecs.mjs`.

## Stage 2 — The Atlas user and the first copy (done 2026-11-12)

1. **Atlas → Database Access → Add New Database User.**
   - Password authentication, username `slics-dev`.
   - Built-in role: none. Atlas fills one in (Atlas admin); delete it, or the user can read
     and write production. Under **Specific Privileges**, add `readWrite` on database
     `slics-dev`, collection blank. It must not be able to read `test`: a `findOne` on
     `test` as this user is refused (checked 2026-11-12).
2. **Copy the cluster's connection string**, change the user and password to the new ones,
   and put `/slics-dev` in the path: `mongodb+srv://slics-dev:<password>@<cluster>/slics-dev?retryWrites=true&w=majority`.
3. **Add it to `.env`** as `DEV_MONGODB_URI=…`.
4. **Run** `npm run db:dev-seed -- --dry-run`, then `npm run db:dev-seed`.

## Stage 3 — Local work on the dev copy

- **`.env.development.local`** with `MONGODB_URI=<the dev URI>`.
  - `next dev` loads that file over `.env`, so `npm run dev` uses the copy.
  - `next build`, `next start` and the `scripts/*` tasks keep reading `.env`, so they stay
    on production, on purpose.
- **Sign in locally** with the test accounts.
  - Google sign-in on localhost needs `http://localhost:3000/api/auth/callback/google` on
    the OAuth client; the email accounts don't.
  - Push works on `http://localhost`.
- **A warning in `lib/db/client.js`** (to build): under `next dev`, a connection to `test`
  logs a loud one-time warning, so pointing at production is never silent.

## Stage 4 — Vercel Preview on the dev copy

- Done 2026-12-31: `MONGODB_URI` for the **Preview** environment is the dev URI, so a branch
  deployment never touches production's database. It was one variable shared by all three
  environments; Production and Development keep that one. Preview still has the live Resend,
  push and Blob keys, so an email sent or a file uploaded from a preview is real.
- Deployment Protection already covers every preview (`SECURITY.md` #20, checked 2026-12-31).
- Keep the cron and webhooks pointed at production only. They're production-only already
  (`vercel.json`, `OPERATIONS.md`).

## Verifying

- **The dry run** reports 0 leaks and equal match counts before and after.
- **After the first copy:** sign in on `npm run dev` as the test super admin. `/profile` shows
  This week as a cover driver, `/admin/users` shows only made-up names, and the drivers
  page has no employee IDs or phones.
- **Then the plain test driver:** with Covers closed, `/profile` has no This week, as on
  production. Turn on "Covers for every driver" on the copy's `/admin/super/features`, and
  it shows their own job.
