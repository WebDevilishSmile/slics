# SECURITY.md

The security punch list and the standing rules for this repo. The first audit was
2026-09-20. **Re-evaluated 2026-12-31** against the code, production (read-only counts,
no personal data printed) and the Vercel and GitHub settings. The one-line version of
what's open is in `TODOS.md` → "Security"; this file has the detail.

**Item numbers never change.** Code and docs cite them (`SECURITY.md #8`, `#12`…), so a
closed item keeps its number and new items start at #31. The original 2026-09-20
write-up of every finding (its evidence and first fix plan) is in git:
`git show 279bca9:docs/SECURITY.md`.

**How it's laid out:**

1. **At a glance**: the open items, in the order to do them.
2. **Threat model**: what we protect, from whom, and where the real walls are.
3. **Open items**, in that order.
4. **Proposed to retire**: items the re-check found aren't worth doing. Each one waits
   for Tiago's yes before it moves to Done.
5. **Standing practices**: the rules that keep the list from growing back.
6. **Done**: checked off at the bottom, with what shipped and the rule it left.

**Every item has two labels:**

- **Risk** is what leaving it open costs the app:
  - 🔴 **High**: a realistic path to driver data or accounts, or to taking the app down.
  - 🟠 **Medium**: needs an unlikely step, or the harm is contained.
  - 🟡 **Low**: hygiene, or defense in depth.
  - ⚪ **Info**: a rule to keep, with nothing to fix.
- **Change risk** is the chance the fix itself disturbs the live app:
  - **Low**: additive and invisible to drivers.
  - **Medium**: touches a path drivers use, so test it on a phone.
  - **High**: can break sign-in or pages, so it needs a staged rollout.

**Before shipping any item:** the app is used daily in production, and there is no test
suite.
- `npm run build` is the gate, in a scratch copy, never while `next dev` runs.
- For anything touching sign-in or sessions, test both the Google path and the
  email/password path on a phone before pushing. Use the installed iPhone app if the change
  touches headers.
- Prefer additive, reversible changes with a dry-run, the pattern
  `scripts/backfillHubId.mjs` follows. One commit per step.

---

## 1. At a glance

| Order | # | Item | Risk | Change risk | Effort |
|---|---|---|---|---|---|
| 1 | 31 | What's left of the dependency fixes (the patch shipped 2026-12-31): **Next 16 by 2027-01-31**, when Next 15's security releases end; `@vercel/blob` 3; `mongodb` 7 once the adapter allows | 🟡 Low, 🔴 High from 2027-01-31 | Medium | M |
| 2 | 15 | Unique indexes on `users.email`, `accounts` and `slics.numSlic` (production has no duplicates, so they can go in now) | 🟠 Medium | Low | S |
| 3 | 20 | Console checklist: the dev/prod split, Atlas, Google OAuth, Firewall, GitHub | 🟠 Medium | Low | Checklist |
| 4 | 33 | Old deployments: none is public since 2026-12-31 (`slics-beta` redirects to www.slics.app, `slics-final` and `slics5` are behind Vercel Authentication). Left: delete the projects and Supabase, and clean up the OAuth redirect URIs | 🟡 Low | Low | XS |
| 5 | 11 | The last unchecked inputs: SLIC field types and lengths (profile names and phone done 2026-12-31) | 🟡 Low | Low | S |
| 6 | 17 | Audit rows for moderation deletes and roster edits | 🟡 Low | Low | S |
| 7 | 13 | Delete the Supabase bucket; check a PDF upload by its bytes | 🟡 Low | Low | XS |
| 8 | 27 | "Sign out everywhere" for one account; trim the token | 🟡 Low | Medium | S |
| 9 | 12 | CSP step 2: nonces instead of `'unsafe-inline'`, after Next 16 | 🟡 Low | High | M |
| 10 | 25 | An `engines` field, pinned to the project's Node version | 🟡 Low | Low | XS |

**Proposed to retire** (section 4): the rest of #14, #16, #18, and #21's TTL.

**New on 2026-12-31:** #31, #32 and #33. #32 and most of #31 were fixed the same day, and #32
is in Done. #24 was fixed the same day too, with #11's profile half. #10 moved to Done: the SLIC PATCH route allowlists its fields, and what's left
of it (types and lengths) is in #11.

---

## 2. Threat model

**What we are protecting**

| Asset | Where it lives | Who may see it (per `app/privacy/page.jsx`) |
|---|---|---|
| The SLIC dataset: addresses, phones, routes, arrival notes, PDFs and photos | `slics`, `slic-routes`, `slic-documents`, Vercel Blob | Signed-in drivers |
| Accounts: name, email, phone, bcrypt hash, role, areas, membership, home base | `users`, `accounts` | The user (their own), staff with the Users area |
| Tips, places, comments and votes | `comments`, `places`, `placeComments` | Any signed-in driver (first name and avatar only) |
| Lookup history | `slicViews` | The user (their own, members only) and the admin |
| The driver roster: ~270 real people, with name, employee ID, seniority date and personal phone, including people with no account | `drivers` | Nobody lists it since `/admin/drivers` was removed (2026-12-31); staff with the Driver claims area see the one row that matches a claim's employee ID |
| Driver verification, cover picks and lists, the on-call sheet's names and statuses | `driver-claims`, `cover-*`, `sheet-jobs` | Staff. A verified driver sees jobs with no names, and only their own row and list |
| Push devices, sent email, the admin audit | `push-subscriptions`, `push-log`, `admin_audit` | The super admin |
| Staff power: edit the dataset, roles, moderation, email everyone | `users.role`, `users.superAdmin`, `app-settings` roles | Staff, per area |
| Secrets: `AUTH_SECRET`, Google OAuth, the Atlas URI, Blob, BMC, the sheet key and webhook, `CRON_SECRET`, Resend, VAPID | Vercel env, local `.env` | Nobody (`OPERATIONS.md` → "Secrets") |

**Who we are protecting it from**

1. **Anyone on the internet.** Sign-up is open by decision (#8). In practice the SLIC
   dataset is readable by anyone willing to make an account, so the sign-in wall stops
   crawlers and bots, not a determined person. Covers and Jobs have a real second wall:
   driver verification by an admin.
2. **A careless or malicious signed-in driver.** They can call every `/api/*` route
   directly, from building wifi they share with everyone else. That's why limits are keyed
   by user id where possible. They can post only plain text.
3. **A compromised staff account.** There are 8 staff, all signing in with Google and none
   with a password (checked 2026-12-31). A staff session has every area its role has; the
   super admin has everything, including emailing every driver.
4. **Third parties we hand data to:**
   - Google: sign-in, and the read-only Sheets key.
   - Vercel: hosting, Blob, logs, analytics.
   - MongoDB Atlas.
   - Resend (outgoing email) and ImprovMX (forwarding).
   - Buy Me a Coffee.
   - The push services (Apple, Google, Mozilla).
5. **Readers of the public GitHub repo.** `github.com/WebDevilishSmile/slics` is public, so
   every endpoint and every commit is visible.
6. **Our own old deployments** (#33): sites that nobody updates, still answering on the
   internet.

**Where the real walls are**

- **`middleware.js` is UX, not a wall.** It sends signed-out people to `/sign-in`. It skips
  `/api/*` and any path with a dot.
- **The wall is `lib/authz.js`, called first in every handler and page.** Routes call
  `requireUser`, `requireArea`, `requireStaff`, `requireSuperAdmin`, `requireCovers`,
  `requireVerifiedDriver` or `requirePush`; pages call `getSession` or `getAreaSession`.
  On 2026-12-31 a scan listed all 100 `app/api/**/route.js` files and the guard each
  handler calls first, and every handler has one. The webhooks and the cron check a secret
  with `secretsMatch`; the four pre-auth `auth/*` routes are rate-limited.
- **What drivers receive is decided by serializers that name their fields:**
  `toDriverSlic`, `toDriverCoverJob`, `toDriverSheetJob`, `toDriverRoute`, `toDriverWeek`,
  `toPublicUser` and `toSelfUser`.
- **`lib/db/*.js` trusts its callers.** There's no check at the data layer, because the
  webhook, the cron and the scripts have no session. Each caller checks instead.

---

## 3. Open items

### [ ] 31. Dependencies are behind on security fixes again

**Risk:** 🟡 Low since the 2026-12-31 patch (it was 🔴 High), 🔴 High again on 2027-01-31 if the app is still on Next 15 · **Change risk:** Medium (Next 16, `@vercel/blob` 3) · **Effort:** M · **New 2026-12-31, mostly done the same day**

On 2026-12-31, `npm audit --omit=dev` reported 11 problems: 4 critical, 6 high and 1
moderate. Section 5's "audit before every deploy" hadn't been happening, and the repo's
Dependabot alerts and security updates were off.

**Done 2026-12-31:**

- `next` and `eslint-config-next` went from 15.5.27 to 15.5.31 (still pinned exactly). That
  fixed:
  - the image optimizer RCE with SVG (GHSA-2464-fhr4-w9xw, critical);
  - the server-action DoS (GHSA-p3m5-59mp-jv5r);
  - the HttpOnly cookie exposed on Edge routes (GHSA-f3mh-rxg3-f5g2).
- `mongodb` went from ^6.16.0 to ^6.22.0. That fixed GHSA-77w5-j825-v4qm (high): after a
  timeout, a request could get **another request's database reply** from the shared
  `MongoClient`. The driver is still 6.x, inside `@auth/mongodb-adapter`'s `^6` range, and
  Stable API strict is unchanged.
- `npm audit fix`, without `--force`, updated three transitive packages: `undici` 6.29.2,
  `cross-spawn` 7.1.2 and `semver` 7.8.6. It also moved `@vercel/blob` from 2.8.0 to 2.9.0,
  inside its `^2.8.0` range.
- **Dependabot alerts and security updates are on** (GitHub API). Their PRs wait for a
  merge, which fits deploying by pushing `main`.
- **Checked:** `npm run build`, then the built app on `next start` against production:
  - Signed out: the middleware's redirects worked.
  - Signed in as the test account with a password: `/home`, a lookup, `/places`, a SLIC's
    tips and the lookup counter all loaded through the new driver.
  - The server log had no errors.
- **After the deploy, on a phone:** Google sign-in, a PDF upload, an admin toggle and the
  cover Refresh. The Refresh exercises the Mongo driver's heaviest writes.

**Left: 8 findings in 4 packages, none on a path that handles a request:**

| Package | Advisory | Why it can wait | Fix |
|---|---|---|---|
| `mongodb` 6.22.0 | GHSA-qmhq-mh7j-xr7c (critical): SRV validation can redirect database traffic | Needs control of DNS for the cluster's SRV lookup | 7.8 or later, once `@auth/mongodb-adapter` accepts v7 |
| `mongodb` 6.22.0 | GHSA-c5cf-gf4q-92vj (moderate): OIDC `ENVIRONMENT` confusion leaks bearer tokens | The app signs in to Atlas with the password in `MONGODB_URI`, not OIDC | Same |
| `postcss` 8.4.31, pinned inside `next` | Four advisories (high and moderate): source-map file reads, an unescaped `</style>` | Runs only at build time, on the app's own CSS. 15.5.31 still pins it | Next 16 |
| `zod` 4.1.11, via `@vercel/blob` → `@vercel/oidc` → `@vercel/cli-config` | GHSA-mrhx-c7xc-m3w5 (high): memory exhaustion | It's the CLI config reader, not request handling | `@vercel/blob` 3 |

**Next 15's security releases end 2027-01-31** (`nextjs.org/support-policy`, extended from
2026-10-21). After that a new Next.js advisory has no 15.x fix, so Next 16 has to land in
January.

**Fix, what's left:**

1. **Next 16 by 2027-01-31**, as its own commit, through a preview deployment first. It
   means:
   - production builds on Turbopack, which dev already uses (`next build --webpack` is the
     fallback);
   - `next lint` replaced by `eslint .`;
   - `revalidateTag`'s new second argument in `lib/db/appSettings.js`, with an immediate
     expiry so a feature switch still applies at once;
   - `middleware.js` → `proxy.js`, later and on its own (the old name still works).

   The nonces (#12) follow once 16 has run cleanly, so a blank page has only one
   suspect.
2. `@vercel/blob` 3 as its own commit, testing a SLIC PDF, a SLIC document and an email
   attachment.
3. `mongodb` 7 once the adapter's peer range allows it.
4. Merge Dependabot's PRs as they come (section 5).

**Keeping it working:** every bump so far stayed on its own line. Roll back with
`git revert` and a redeploy.

---

### [ ] 15. No unique indexes where the app has a uniqueness rule

**Risk:** 🟠 Medium · **Change risk:** Low · **Effort:** S

Every uniqueness rule is still "look, then write": registration, `createSlic`, and the
Google link by email (#8). `lib/db/indexSpecs.mjs` has `users.email` and `slics.numSlic`
as plain indexes, and Auth.js's `accounts` has none at all, because the adapter creates
none. A double-tapped sign-up on a slow connection makes two rows with one email, and then
it's ambiguous which account a Google sign-in links to. That ambiguity is the hole #8
closed.

**Production, 2026-12-31:**
- 272 users, with 0 duplicate emails (exact or case-insensitive; every email is stored
  lowercase).
- 0 duplicate `accounts` (provider, providerAccountId) pairs.
- 364 SLICs, with 0 duplicate `numSlic`.

So all three unique indexes can be built today. `alphaSlic` has 9 duplicated codes, so
leave it non-unique (decide separately whether those are real).

**Fix:**

1. In `indexSpecs.mjs`, make `users.email` and `slics.numSlic` unique. Add
   `accounts { provider: 1, providerAccountId: 1 }` unique and `accounts { userId: 1 }`.
2. Mongo refuses an index with the same key and different options, so
   `scripts/createIndexes.js` must drop the old plain index first. Give it a `--dry-run`
   that only reports duplicates.
3. Catch `E11000` in `app/api/auth/register` and `createSlic`, and return the existing 409
   message.

The System health page picks up the new specs on its own. If a duplicate appears before the
run, the build fails and changes nothing.

---

### [ ] 20. Confirm the database and hosting configuration

**Risk:** 🟠 Medium · **Change risk:** Low · **Effort:** a checklist

These can't be seen from the code. Two were checked on 2026-12-31 through the Vercel and
GitHub APIs.

- [x] **Vercel Deployment Protection** (checked 2026-12-31): Vercel Authentication covers
  every preview and every deployment URL of `slics`. The old projects are #33.
- [ ] **Dev/prod split.** Local `.env` still points at production, so `npm run dev`, every
  script and every "let me just check" query run on live data. Finish `DEV-DATABASE.md`
  stages 3–4: `.env.development.local` with the dev-time warning, then Vercel Preview on
  the dev database. **This is the most useful line here.**
- [ ] **Atlas least privilege:** the app's user has `readWrite` on the one database and
  nothing more. A second user with `dbAdmin` runs the index scripts from a laptop.
- [ ] **Atlas network access:** with Vercel's dynamic IPs it's probably `0.0.0.0/0`. That's
  acceptable with a long random password and TLS.
- [ ] **Atlas backups:** continuous backup is on, and one restore to a scratch cluster has
  been tried.
- [ ] **Vercel env vars** are marked Sensitive, and Production and Preview have different
  `AUTH_SECRET`s.
- [ ] **Google Cloud:** the OAuth client's redirect URIs are exactly the production origins
  (plus previews if used), with the old sites removed (#33). The consent screen is "In
  production".
- [ ] **The Gemini key** is revoked in Google AI Studio. The code stopped using it on
  2026-10-10.
- [ ] **Vercel Firewall:** a rate-limit rule on `/api/auth/*`, as a platform backstop to
  the in-app limiter, which fails open by design. The team has been on Pro since
  2026-10-22, so it's available.
- [ ] **GitHub:** protect `main` against force-pushes and deletion only, with a ruleset
  that doesn't require PRs, so deploying by pushing `main` still works. `main` has no
  protection today (2026-12-31).

---

### [ ] 33. Old public deployments run unmaintained code with live credentials

**Risk:** 🟡 Low since 2026-12-31 (it was 🟠 Medium) · **Change risk:** Low for www.slics.app (separate projects) · **Effort:** XS · **New 2026-12-31, mostly done the same day**

Besides `slics`, the Vercel team has three older projects (Vercel API and CLI,
2026-12-31, variable names only):

| Project | Answers at | Last production deploy | Holds |
|---|---|---|---|
| `slics-beta` | slics-beta.vercel.app, public (200) until 2026-12-31, now a redirect to www.slics.app | 2026-09-30 (the old app) | Supabase service-role key, Supabase URL and anon key, Google OAuth ID and secret, `AUTH_SECRET` |
| `slics-final` | slics-final.vercel.app, public (200) until 2026-12-31, now behind Vercel Authentication | 2025-04-24 | Google OAuth ID and secret, Supabase service-role key, `AUTH_SECRET` |
| `slics5` | slics5.vercel.app (500) until 2026-12-31, now behind Vercel Authentication | 2025-04-13 | Supabase public keys |

None of them has a MongoDB variable, so none can reach production's database. But:

- They run code nobody updates. Their Next.js versions predate every fix in #3 and #31.
- A service-role key bypasses Supabase's row security. Anyone who gets code execution on
  one of them (the RCE in #31's table) gets the whole Supabase project, including the old
  directions PDF bucket.
- If they share www.slics.app's Google OAuth client, its redirect URIs list sites that
  nobody watches.

Tiago said on 12/6 that `slics-beta` still uses the Supabase project (`TODOS.md` →
Housekeeping).

**Done 2026-12-31:**

- **`slics-final` and `slics5`** were last deployed in April 2025. Their Vercel
  Authentication now covers every address, production included (`ssoProtection: all`, set
  through the Vercel API), so both addresses redirect to Vercel's sign-in. To undo it, set
  it back to `prod_deployment_urls_and_all_previews` (Settings → Deployment Protection).
- **`slics-beta` is retired as planned** (Tiago: deprecate it, and send anyone who uses its
  address to www.slics.app):
  - Its production is now a deployment with no code. It's a `vercel.json` whose redirect
    sends every path to `https://www.slics.app/` with a 307, plus an `index.html` that says
    the same. It's small enough to remake from this description: `framework: null`, no
    install or build command, `outputDirectory: 'public'` and one redirect,
    `{ source: '/:path*', destination: 'https://www.slics.app/', permanent: false }`.
  - Its other addresses point at that deployment too: the project's team alias, and the
    `git-master` branch alias, which was still serving the old app publicly.
  - The project is disconnected from the `slics_beta` repo, so a push there can't redeploy
    the old app.
  - The old deployments are still in the project, behind Vercel Authentication at their own
    URLs. To undo it, promote `dpl_862ttfMgszTWNr8XWhFiJ7ZoDayi` and reconnect the repo.
  - The redirect is a 307 rather than a 308, so browsers don't cache it and it stays
    reversible.
- Checked: every `slics-beta`, `slics-final` and `slics5` address either redirects to
  www.slics.app or asks for Vercel sign-in, and www.slics.app is unaffected.
- None of the three projects had Web Analytics. In the two weeks before 2026-12-31, the
  only runtime logs on `slics-beta` were two Google sign-in posts without a CSRF token,
  which looks like a bot, not a driver.

**Fix, what's left:**

1. **Delete `slics-final` and `slics5`** once nobody misses them, and `slics-beta` once the
   redirect has done its job. Their environment variables, the Supabase service-role key
   among them, go with the projects.
2. **Supabase:** nothing reads it now. Delete the bucket (#13 step 1), then the project, or
   rotate its service-role key if the project stays.
3. **Google Cloud:** remove the old sites from production's OAuth client's redirect URIs
   (#20).

---

### [ ] 11. The last unchecked inputs

**Risk:** 🟡 Low · **Change risk:** Low · **Effort:** S

Since the audit, every newer route validates its body:
- tips, places and their comments, history notes, routes and suggestions, reports;
- the cover routes, drivers (`validateDriverFields`) and registration (`lib/registration.js`);
- push subscriptions (only known push-service hosts, `lib/db/pushSubscriptions.js`).

These are what's left (re-checked 2026-12-31):

- ~~**`PATCH /api/users/[id]/add-phone`:**~~ done 2026-12-31 with #24: names are capped at
  registration's 60 (`ACCOUNT_NAME_MAX_LENGTH`), and a phone is empty or 10 digits, saved
  as `(610) 555-0134`, the shape of all 14 phones on production.
- **SLIC create and edit (staff only):** the field names are allowlisted (#10), but not
  their types or lengths (`name`, `phone`, `address.*`, `directions`). `numSlic` and
  `alphaSlic` could arrive as objects in `createSlic`'s `$or` lookup. Add one
  `validateSlicFields` in `lib/db/slics.js`, shared by POST and PATCH.

The old plan was zod for every route (RECOMMENDATIONS #18). The re-check recommends the
`validateX` functions the newer code already uses: no new dependency, and nothing to
rewrite.

---

### [ ] 17. The audit trail has holes

**Risk:** 🟡 Low · **Change risk:** Low · **Effort:** S

`admin_audit` (`lib/db/adminAudit.js`) now records about 30 kinds of action, written
before the change. Among them:
- roles and areas;
- membership grants and Supporters deletions;
- driver verification and claims;
- features, emails, push, password reset links and account deletion by the super admin;
- home buildings, report deletions and route imports.

`deleteSlic` writes a `deleted` history entry with the removed fields, and the BMC webhook's
flips are recorded in `bmc-events`.

**Still unrecorded (2026-12-31):**

- **Moderation:** staff deleting *another* driver's tip, place or comment (the Comments
  area). Record `comment.deleted` and `place.deleted` with ids, the SLIC and the author's
  id, never the text, only when the deleter isn't the author.
- ~~The roster~~: the app no longer writes it (`/admin/drivers` and `/api/drivers*` were
  removed on 2026-12-31).

**Dropped from the plan:** a transaction around SLIC history. On a live app, a failed
history write turning a good save into a failed one is worse than a rare gap in history.
Self-service account deletion stays unaudited on purpose (`ADMIN-USER-DELETION.md`).

---

### [ ] 13. Directions PDFs and SLIC documents are public URLs

**Risk:** 🟡 Low · **Change risk:** Low · **Effort:** XS

- **Step 1** (code done 2026-12-05): every SLIC with a PDF has a Blob `pdfUrl`, and the
  Supabase fallback, the migration scripts and the bucket's address are gone. **Left:**
  delete the bucket itself. Nothing reads it since `slics-beta` became a redirect on
  2026-12-31 (#33; `TODOS.md` → Housekeeping).
- **Step 2** (serve files through a signed-in route): **proposed to retire.** Sign-up is
  open (#8), so a file's URL reaches only people who could make an account and see it
  anyway. A proxy route would also make every PDF and photo a function call (the cost
  that stopped link prefetching, 2026-10-15), and a PDF would no longer open straight
  away. The random-suffix URLs are unguessable, and re-uploading a file revokes its old
  URL. Accept that.
- **Step 3** (check uploads by content): SLIC documents already do it (`detectDocumentType`,
  `lib/slicDocumentFile.js`), and email attachments check their first bytes. **Left:** the
  PDF route (`app/api/slics/[id]/pdf`) checks only the MIME type or a `.pdf` name. Give it
  the same `%PDF-` check. It's staff-only, and the files are served from the Blob origin,
  not the app's, so the risk is low.

---

### [ ] 27. Session and token hygiene

**Risk:** 🟡 Low · **Change risk:** Medium (token shape; test both sign-ins) · **Effort:** S

Some of the old plan isn't needed:
- `sessionVersion` ends every session on a password reset or change, and on a Google link
  that removes an unconfirmed password. It deletes the push devices too (2026-12-05).
- Role, areas, membership and `driverVerified` are re-read on every server request, so a
  demotion is immediate. Bumping `sessionVersion` on a demotion adds nothing, so that part
  is dropped.

**Left:**

1. **"Sign out everywhere" for one account,** for a lost phone or a shared tablet. It's a
   super admin button on `/admin/users/[id]` that bumps `sessionVersion` and calls
   `endUserPushSubscriptions`. `USER-BLOCKING.md`'s suspend plan needs the same step, so
   build it once.
2. **Trim the token:** `comments` is always `[]` and `created_at` is unused. Nothing in
   `app/`, `components/` or `lib/` reads `session.user.comments` or `.created_at`
   (2026-12-31). Every request's cookie carries both.

---

### [ ] 12. Security headers: step 2, nonces

**Risk:** 🟡 Low · **Change risk:** High · **Effort:** M

**Step 1 shipped 2026-10-10** and was checked on the live site (signed-in pages, Google
sign-in, the installed iPhone app) by 2026-11-13. `next.config.mjs` sends a CSP, `nosniff`,
`Referrer-Policy`, `X-Frame-Options: DENY` and a `Permissions-Policy` that allows only
geolocation (for this site). `poweredByHeader` is off. It differs from the first draft in
these ways:

- `Permissions-Policy` has `geolocation=(self)`, for "Use my location", pins and gym
  distance.
- `img-src` adds `yt3.ggpht.com` (a `next/image` host) and keeps `data:` for the SVG
  avatars.
- `connect-src` is `'self'` plus `https://vercel.com/api/blob/`, for the super admin's
  email attachments. They upload straight to Blob with a one-file token, and the send route
  reads back only from this app's store under `email-attachments/` (`isOwnBlobUrl`) and
  checks their first bytes.
- In dev only: `'unsafe-eval'`, Analytics' dev script, `ws:`/`wss:`, and no
  `upgrade-insecure-requests`. On previews only: the Vercel toolbar's origins.
- **One exception (2026-12-04):** `/api/flyers/[key]` gets every header but the CSP. It
  serves the printed flyers' PDFs to the super admin, and `object-src 'none'` blocks a PDF
  viewer. It's super admin only and serves only the files named in `lib/flyers.js`.

**Step 2, re-examined:** nonces instead of `'unsafe-inline'` in `script-src`. No user
content is ever rendered as HTML (plain text since 2026-10-07, #2), and React escapes
the rest. So nonces guard against a bug that doesn't exist yet. They'd cost:
- a nonce per request in the middleware;
- the nonce on `InitColorSchemeScript` and the install-prompt script in `app/layout.jsx`;
- a full iPhone standalone test.

A missed script is a blank page for drivers. **Recommendation:** do it after the Next 16
migration (RECOMMENDATIONS #19, due by 2027-01-31, #31) has run cleanly, as its own change:
then a blank page has one suspect, not two.

---

### [ ] 25. Dependency hygiene: an `engines` field

**Risk:** 🟡 Low · **Change risk:** Low if pinned exactly · **Effort:** XS

`crypto`, `lib/stripe.js` and the eslint mismatch are gone (#3). Only the `engines` field
is left. Vercel's project is on Node 22.x, and `engines.node` overrides the project
setting. So pin it exactly, `"engines": { "node": "22.x" }`. A range like `">=20"` makes
Vercel pick the newest Node, which would be a silent runtime change on the next deploy.

---

## 4. Proposed to retire

The re-check found these aren't worth their cost on this app. Each needs Tiago's yes,
then it moves to Done as "Retired, with the reason".

### 14 (the rest). BMC webhook: a freshness check and an `admin_audit` row

Everything else in #14 is done (section 6). The two leftovers add nothing:
- **Replays are already harmless.** A repeated body is a no-op through its hash's unique
  index (`bmc-events.key`), and a different body needs the secret.
- **There's nothing to check freshness against.** BMC documents no signed timestamp.
- **The audit already exists.** Every delivery is saved in `bmc-events` with the account it
  matched (`userId`) and shown on the Supporters page, which is the record #17 asked for.

**Proposal:** close #14 as done.

### 16. `$jsonSchema` validators on the collections

The app's own validation covers every writer that matters (#11), and the only other
writers are scripts with dry-runs. A validator set to `error` can reject a write that an
old path still makes: the 209 `slicViews` rows with a non-string `numSlic` show old shapes
exist. On a live app with no tests, that's an outage waiting for a rare path.

**Proposal:** retire. If it's ever wanted, start with `validationAction: 'warn'`, which
only logs. Drop the `MM/DD/YY` date normalization too; CLAUDE.md's "don't assume" note
covers it.

### 18. Soft-delete SLICs

`deleteSlic` writes a full `deleted` history entry with the removed fields (since
2026-10-16), so a deleted SLIC can be put back by hand. Deletions are rare and staff-only.
The "orphaned" tips coming back when a `numSlic` is re-created is what drivers would
want. Soft delete would add a filter to every SLIC read in the app.

**Proposal:** retire.

### 21. Retention: the `slicViews` TTL

The privacy page promises "Lookup history is kept while your account exists", and
`/home`'s lifetime counter counts every row. A TTL would break both. It's 17,475 rows,
about a megabyte, and account deletion deletes them all.

**Proposal:** retire the TTL. One small piece is still worth a line someday: a
**dispatcher** can delete their own account (only admins are refused), which leaves their
`{ id, name, email }` stamps on SLICs and SLIC history. `deleteUserAccount` could set the
name to "Deleted user" and the email to null on those, and keep the id.

---

## 5. Standing practices

These are the rules that keep section 3 from refilling. CLAUDE.md's "Auth" and "API
routes" sections say the same in their own words.

### Every route handler and page

1. The first statement is a guard from `lib/authz.js`, then `if (denied) return denied;`.
   Routes use `requireUser`, `requireArea('<area>')`, `requireStaff`, `requireSuperAdmin`,
   `requireCovers`, `requireVerifiedDriver` or `requirePush`. Pages use `getSession()`,
   and admin pages use `getAreaSession('<area>')`, which renders `admin/NoAccess.jsx`
   without a session, before any read. **Nothing calls `auth()` directly** (#4). A `GET` is
   not exempt.
2. The body goes through a `validateX` function and route params through
   `ObjectId.isValid`. A request body is never spread into `$set`; name the fields (#10).
3. Identity comes from `session.user.id`, never from the body. A `userId` in the URL is a
   *target*, and the handler decides whether the caller may act on it.
4. Errors are `{ error: string }` with a status of 400 or more, and human-readable. The
   data layer throws `HttpError(status, message)` and the route answers through
   `errorResponse`. Never send a caught `error.message` (#23).
5. User content is plain text, always (#2). Nothing uses `dangerouslySetInnerHTML` except
   the install-prompt script in `app/layout.jsx`.
6. What a driver receives goes through a serializer that names its fields (`toDriver…`,
   `toPublicUser`). `serializeSlic` and spreads are for admin pages only.
7. A new write gets a limit (`checkRateLimit`), keyed by user id, or by IP before sign-in.
8. A change to roles, membership, the roster, features or someone else's content writes
   `admin_audit` first (#17).
9. A URL someone else supplied goes through `safeCallbackUrl` before any redirect or
   `router.push` (#32).

### Data layer (`lib/db/*.js`)

- Never `'use server'` (#5).
- The user reads exclude `password` by default. Only `authorize()` in `auth.js` sees the
  hash (#6).
- A new collection gets, in one commit:
  - its indexes in `indexSpecs.mjs`, unique wherever it has a uniqueness rule;
  - a retention decision (a TTL, or "deleted with the account" plus a line in
    `deleteUserAccount`);
  - a privacy page line and a `DATA-MODEL.md` row;
  - `hubId` if it's per hub.
- Mutations to `slics` go through `createSlic`/`updateSlic`, which write history.

### Sessions and identity

- `session.user` is trusted because `auth.js` re-reads the row on every server request. If
  that read is ever cut for speed, every role check goes stale.
- Middleware is UX. It may redirect; it may never be the only check.
- Look users up by `_id`, never by email.
- Bump `sessionVersion` anywhere new and also call `endUserPushSubscriptions`, then
  `resaveThisDevice` on a password sign-in (CLAUDE.md "Auth").
- No CORS headers on `/api/*`, ever. The app has no cross-origin clients, and `SameSite=Lax`
  cookies plus no CORS is what keeps it CSRF-proof (#28).

### Logging

- Log ids, counts, field names and error classes. Never log documents, request bodies,
  passwords or hashes, emails, phones, tokens or sessions (#22).
- A bare `catch {}` is a bug. Log at least the route and the error's class.

### Dependencies

- Run `npm audit --omit=dev` before every deploy that changes `package.json`, and once a
  month regardless. Fix anything high or critical in `next`, `next-auth`, `@auth/*`,
  `mongodb`, `bcryptjs` or `web-push` before deploying (#31 is what skipping it looks
  like).
- Dependabot alerts and security updates stay on.
- Merge patch releases of `next`, `next-auth` and `mongodb` within a week. Watch
  `github.com/vercel/next.js/security/advisories` and
  `github.com/nextauthjs/next-auth/security/advisories`.
- Before adding a package, check its weekly downloads, its last publish date and its
  name's spelling.

### Secrets, environments and deployments

- `.env.example` lists every key the code reads and nothing else.
- The rotation table and incident steps are in `OPERATIONS.md` → "Secrets" (#29). Rotate on
  suspicion, not on proof.
- Previews and deployment URLs stay behind Vercel Authentication.
- An old project is deleted or protected, never left public (#33).
- GitHub keeps secret scanning and push protection on, and `main` can't be force-pushed or
  deleted.

### Testing the boundary

There's no test suite. The cheapest useful check is the route-guard scan run on
2026-12-31: list every `app/api/**/route.js` and the guard each exported handler calls
first, then flag any that calls none. Make it `scripts/checkRouteGuards.mjs`
(`npm run security:routes`), so it can run before a deploy that adds a route. It's an idea,
not built.

### Before shipping a security change

- `npm run build` in a scratch copy, and `npm run lint`.
- Both sign-in paths on a phone. Use the installed app if the change touches sessions or
  headers.
- Make it reversible: additive fields, a `--dry-run` and an undo, one commit per step.
- Run `/security-review` on the change, and read what it says.

### Privacy

- The privacy page is edited in the same commit as any new collection, third party or
  field it describes.
- Data minimization is a review question: "do we need to store this?" Employee IDs, full
  phone numbers and per-lookup rows are the three to keep asking about.
- A request to correct or remove roster data has an owner: Tiago. Edit or delete the row in
  Atlas (`OPERATIONS.md`); `/admin/drivers` was removed on 2026-12-31.

---

## 6. Done

Checked off, oldest first. Each entry says what shipped and the rule it left. The original
finding is in `git show 279bca9:docs/SECURITY.md`.

### [x] 1. Driver PII in the public git history

**Was:** 🔴 Critical · **Done:** 2026-10-10. The last steps were closed 2026-11-13.

- `git filter-repo` dropped seven paths from history on a fresh mirror clone:
  `utils/random.js`, `utils/random2.js`, `utils/comments.js`, `utils/allHubs.js`,
  `utils/centers.js`, `app/components/drivers/EditDriversData.jsx` and `public/data`. The
  roster (253 phones), 69 emails, and the SLIC dataset's facility phones were in them.
- HEAD's tree came out byte-identical, so production redeployed the same app. `main` was
  force-pushed, and PR #1 and its branch are gone.
- **SHAs cited in docs before 2026-10-10 name the old history.**
- Secret Protection and push protection have been on since 2026-10-10.
- Tiago closed the GitHub Support purge (ticket #4844294) and the question of telling the
  drivers on 2026-11-13.

### [x] 2. Stored XSS through comments

**Was:** 🔴 Critical · **Done:** 2026-10-10, without a sanitizer.

- Tips have been plain text (`format: 'text'`) since 2026-10-07.
- `CommentContent.jsx` renders text only. It flattens any old Tiptap HTML with `htmlToText`
  (`lib/commentText.js`, no DOM).
- `html-react-parser` is uninstalled.
- `npm run comments:to-text` (`scripts/convertHtmlComments.mjs`, with `--dry-run` and
  `--undo`) converted all 43 HTML rows, keeping the originals in `content_html`.

**Rule:** no user content is ever parsed as HTML. Routes, places, reports and suggestions
follow it too (`lib/routeText.js`).

### [x] 3. Next.js and Auth.js behind on published security fixes

**Was:** 🔴 Critical · **Done:** 2026-10-07.

- `next` went from 15.3.6 to 15.5.27, `next-auth` from beta.28 to beta.32,
  `@auth/mongodb-adapter` to 3.11.3, and `eslint-config-next` to 15.5.27. Tiptap was
  removed outright.
- The fail-closed behavior was checked with no `AUTH_SECRET`: every route still answered
  401.
- `npm run lint` covers `.jsx` again.
- The `postcss` that Next pins was left for Next 16. Next 15.5.31 still pins it, so it
  goes with Next 16 (#31).
- **The practice this item became has lapsed. See #31.**

### [x] 4. `if (!session)` failed open; one guard

**Was:** 🔴 Critical · **Done:** 2026-10-10.

- `lib/authz.js` is the only caller of `auth()`. A session counts only if it has
  `user.id` (GHSA-8fpg-xm3f-6cx3).
- Guards return `{ session, denied }` instead of throwing, which kept every route's own
  error handling. There's no `route()` wrapper.
- `middleware.js` checks `req.auth?.user?.id`.
- Since 2026-10-16, admin tools are areas: `requireArea`, `getAreaSession` and
  `requireStaff` (`docs/archive/STAFF-ROLES.md`).
- Re-checked 2026-12-31: all 100 route files have a guard on every handler.

### [x] 5. `lib/db/comments.js` was a set of public server actions

**Was:** 🔴 Critical · **Done:** checked 2026-10-10.

No `lib/db` module has `'use server'`. The only server actions left are the inline
sign-in and sign-out ones.

### [x] 6. Password hashes and emails sent to the browser

**Was:** 🟠 High · **Done:** 2026-10-10, then 2026-10-15 and 2026-10-16.

- `getUsers`, `getUserById` and `getUserByEmail` leave out `password`. Only `authorize()`
  reads it.
- Allowlist serializers (`toPublicUser`, `toSelfUser`, `toAdminUser`) replaced the
  spreading ones.
- `add-phone` and the toggles return only what they edited.
- Drivers get SLICs through `toDriverSlic`, so the editors' stamps stay on admin pages.
  Dispatchers see stamps by name only (`withNamedStamps`).

### [x] 7. Authorization in the wrong layer for `app/admin/*`

**Was:** 🟠 High · **Done:** 2026-10-10, then 2026-10-16.

- Every server page under `app/admin/` checks `getAreaSession('<area>')` before reading,
  and renders `admin/NoAccess.jsx` without it.
- The layout is only the redirect message, and it lets in any staff account.
- `/bids` was deleted.
- The middleware matcher lost `/dashboard` and `/protected`.

### [x] 8. Open registration, email verification, and account squatting

**Was:** 🟠 High · **Done:** 2026-10-28, on Tiago's decisions.

1. **Access model: open.** The README ("Access"), the privacy policy and the terms say so.
   Covers and Jobs keep their own gate.
2. **Email confirmation is soft.** Sign-up emails a link (`lib/emailConfirmationSend.js`).
   Only its hash is stored (`email-confirmations`, 24 hours, with a TTL), and the token
   rides in the fragment of `/confirm-email`. `/profile` shows "Not confirmed" with Send
   link (3 an hour). Nothing is blocked without it.
3. **The squatting hole is closed.** A Google sign-in links to a same-email account
   (`allowDangerousEmailAccountLinking`, guarded by the `signIn` callback and
   `lib/db/accountLinking.js`).
   - An address Google hasn't verified never claims an account.
   - A linked account is marked confirmed.
   - A password nobody confirmed is removed (`passwordRemovedAt`), with its sessions and
     its reset links.
4. **BMC:** a membership flips only on an account that confirmed the email or signs in
   with Google. Otherwise it waits in the event until the email is confirmed
   (`findMemberAccount`, `applyMembershipFromEvents`).
5. **Sign-up hardening** (`lib/registration.js`): every field's type is checked, names are
   trimmed and capped at 60, emails at 254, passwords at 8–128, a body that isn't JSON gets
   a 400, and the avatar's initials are escaped.

### [x] 9. Password sign-in: brute force, reset, MFA

**Was:** 🟠 High · **Built:** 2026-10-11/12 · **Decided:** 2026-10-28.

**Built:**
- `authorize()` allows 10 tries per email and 50 per IP every 15 minutes. An unknown email
  runs bcrypt against a dummy hash, so the timing gives nothing away.
- A reset by an admin's link or by email ("Forgot your password?", 30 minutes, the same
  answer for every address), and a password change on `/profile`. Each ends every session
  (`docs/archive/PASSWORD-RESET.md`).

**Decided:**
- Staff sign-in stays as it is: no Google-only rule and no second factor.
- No breached-password check.
- The register route's 409 stays, because it helps a driver who forgot how they joined.

**Reopen it** if a password account is ever made staff (0 of 8 on 2026-12-31), or after a
phishing scare. The plan then is that `authorize()` refuses a password for staff and
`setUserRole` refuses to promote an account with no Google link.

### [x] 10. Mass assignment in PATCH routes

**Was:** 🟠 High · **Done:** 2026-10-10 (drivers), 2026-10-16 (SLICs), re-checked
2026-12-31.

- `PATCH /api/slics/[id]` keeps only `EDITABLE_FIELDS` (type, numSlic, alphaSlic, name,
  phone, address, directions, arrival). So `pdfUrl`, the stamps and `hubs` can't be set
  through it.
- `createSlic` builds the document field by field.
- Drivers go through `validateDriverFields`.
- `cover/[position]` was deleted.

Field types and lengths are #11.

### [x] 19. Self-demotion, the last admin, and identity by email

**Was:** 🟡 Medium · **Done:** 2026-10-10/11.

- Only a super admin changes roles (`setUserRole`, `lib/db/admins.js`), never their own and
  never a super admin's.
- Self-deletion refuses admins.
- Nothing finds the caller by email.

### [x] 22. PII in logs

**Was:** 🟡 Medium · **Done:** 2026-10-10/11.

Every `console.*` call was re-checked: they log ids, counts and caught errors. One thing to
know: a duplicate-key error quotes the duplicate value (on `users.driver.key`, a driver's
name).

### [x] 23. Internal error text in responses

**Was:** 🟡 Low · **Done:** 2026-10-11.

The data layer throws `HttpError` (`lib/httpError.js`) for the messages meant for the
caller, and `errorResponse` turns anything else into a plain 500.

### [x] 24. Rate-limit coverage: `track-view` took unbounded writes

**Was:** 🟠 Medium · **Done:** 2026-12-31.

- **The hole:** `POST /api/users/me/track-view` took a `numSlic` of any type and size and
  saved a `slicViews` row for every call, with no limit. With open sign-up, anyone could
  make an account and fill Atlas (6 MB in all on 2026-12-31) with rows of up to 4.5 MB each
  until the cluster's storage cap stopped writes for every driver.
- **The fix:**
  - `numSlic` must be a string or number matching `/^[A-Za-z0-9]{1,12}$/`, the SLIC tag
    rule, else 400. It's saved as a string, like every row of `slics.numSlic` (364 of
    364), which the History page joins on. A body that isn't JSON is a 400, not a 500.
  - 300 calls an hour per driver (`track-view:<userId>`). Over it nothing is saved and the
    answer is the same `{ slicViews }`, so `/home`'s counter never shows an error.
  - Tip and place-comment votes: 60 per 10 minutes per driver (`vote:`, `place-vote:`),
    429 with `Retry-After`. Both buttons already undo the vote and say so.
  - `add-phone`: 20 saves an hour per caller (`add-phone:`), with #11's name and phone rules.
- **Checked** on a build against the dev copy, as its plain `+driver` account: a valid
  SLIC 200; the same SLIC as a number counted as a repeat (one row, a string); an object,
  13 characters, 1 MB, `18-09`, a missing value and a non-JSON body 400. After 300 more
  calls a new SLIC wasn't saved and the count held. The 61st vote on a tip and on a place
  comment got 429, the vote left taken back. `add-phone`: `610.555.0134` saved as
  `(610) 555-0134`, a partial number, a 1 MB phone and a 61-character name 400, the 21st
  save 429.
- **Left as it was:** 210 old `slicViews` rows store `numSlic` as a number, so the History
  page can't show their SLIC's name. Converting them is a production write, Tiago's call.

**Rule:** a route that writes a row per call gets a per-driver limit and a type and length
check on every field it stores.

### [x] 26. Vote arrays and privacy wording

**Was:** 🟡 Low · **Done:** 2026-10-11, then 2026-10-28.

- Tips ship counts and `myVote`, never voter ids.
- `RequestAccess.jsx`, with a personal number, was deleted. The number is still in old
  commits.
- The privacy page says anyone can create an account.

### [x] 28. CSRF: safe by construction

**Was:** ⚪ Info · **Holds** (re-checked 2026-12-31).

There are no CORS headers anywhere, cookies are `SameSite=Lax`, and Auth.js protects its
own endpoints. The rule lives in section 5, "Sessions and identity".

### [x] 29. Secrets inventory, rotation and incident runbook

**Was:** ⚪ Info · **Done:** 2026-10-10.

The table is in `OPERATIONS.md` → "Secrets", and that's the copy to keep current.

### [x] 30. Small things

**Was:** 🟡 Low · **Done**, re-checked 2026-12-31.

- The comments route answers with real 400/500 statuses.
- The vote route checks `ObjectId.isValid`.
- Registration is hardened (#8).
- `cover/[position]` and `MapPhoneLinks.jsx` are gone.
- `target='_blank'` links carry `rel='noopener noreferrer'`.
- `poweredByHeader` is off.
- `/cover-bid-jobs` became a redirect.
- `isMobileDevice` is still a user-agent sniff, used for nothing security-relevant.

### [x] 32. Open redirect after sign-in

**Was:** 🟠 Medium · **Found and done:** 2026-12-31.

- **The hole:** `safeCallbackUrl` (`lib/callbackUrl.js`) matched strings. It checked for a
  leading `/`, `//` and a backslash, but not for a tab or newline, which the URL parser
  drops. So `/sign-in?callbackUrl=/%09/evil.com` arrived as `"/\t/evil.com"` and passed,
  and a browser resolves that to `https://evil.com/`. After a password sign-in,
  `router.push(returnTo)` in `SignInPanel.jsx` treated it as an external URL and left the
  site. A signed-in member opening the link got the same from `redirect(next)` in
  `app/sign-in/page.jsx`. The Google path was safe, because Auth.js puts the site's origin
  in front. The harm was phishing: a real sign-in, then a copy of the site saying "wrong
  password".
- **The fix:** the value is resolved against a stand-in origin
  (`https://slics.invalid`) and must keep it. The helper returns the resolved path, never
  the raw string, so nothing the parser would read differently reaches `router.push` or
  `redirect`. `/`, `/?…` and `/sign-in` still fall back, now checked on the resolved
  path (so `/./sign-in` and `/%2e/sign-in` do too). The middleware and `push/compose` use
  the same helper.
- **Checked:**
  - 23 cases on the helper. `/\t/evil.com`, `/\n/…`, `/\r/…`, `//evil.com`, `/\evil.com`
    and `https://evil.com` fall back. `/home?slic=1809`, `/covers?week=2026-12-26`,
    `/help#navigate` and `/home?slic=23PB&alpha=TOMVA` pass unchanged, and no passing value
    resolves off the site.
  - The built app: `/signin?callbackUrl=/%09/evil.com` and `/?callbackUrl=/%0a/evil.com`
    redirect to a bare `/sign-in`. The sign-in form gets `returnTo: "/home"` for the tab
    case and `"/home?slic=1809"` for a real path. Protected pages still carry their path
    and query through.

**Rule:** a URL someone else supplied is resolved and its origin compared, never
string-matched (section 5, "Every route handler and page" 9).

### #14, mostly. BMC webhook

**Done:** 2026-10-10 and 2026-10-28; the rest is proposed to retire (section 4).

- The signature is compared in constant time (`secretsMatch`).
- A repeated body is a no-op (a unique hash in `bmc-events`).
- Emails match case-insensitively, then the change is made by `_id`.
- There's an IP rate limit.
- No emails are logged.
- A membership needs a confirmed email (#8 step 4).
