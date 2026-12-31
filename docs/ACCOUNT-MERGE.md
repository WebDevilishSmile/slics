# Merging two accounts of one person

The super admin picks two accounts that look like the same person and asks. Each account
is told, on `/home` and by email. When both have said yes, signed in, they become one
account that keeps the tips, history and sign-ins of both.

## Status

- **All three stages built 2026-12-31:** ask, answer, delete and dismiss a pair (stage 1);
  the merge (2); the undo (3), run on the dev copy before the merge shipped.
- Needs its indexes on production (`npm run db:indexes`): `openIds` holds an account to one
  open question, and the TTL on `undoUntil` is what deletes a merge's saved copy after 30
  days.
- **To undo one:** `npm run account:unmerge` lists them, then `-- <id> --dry-run`, then
  `-- <id>` (`OPERATIONS.md`).
- **Stage 4 built 2026-12-31:** a driver who can't get into the other account asks for help,
  and the super admin decides.
- Question 4 (a driver starting it from `/profile`) is still open.

## Why

Tiago, 2026-12-31:

> SuperAdmin can click on two accounts that look alike (same name / similar name) Then
> activate a merging recommendation. This will alert the user upon login and send an email
> to the multiple accounts asking if this is the same person. Upon replying yes, the user
> accounts will be merged accordingly. Keep in mind safety and privacy considerations.

And the same day, on the plan:

> Maybe we should ask the driver if he wants to merge both accounts or delete one...

And on starting it:

> I know for a fact there is a pair of drivers with the same name but one is Sr. So maybe a
> dismissal in the possible duplicates, with a recheck button to run the check again

And once the merge was built:

> can a user choose to recommend deleting the other account, maybe they are locked out of
> that email account...

So a pair can be dismissed ("Not the same person"). The list is worked out again on every
load, so instead of a recheck there's "Dismissed (N)" with **Put back**. It's the pair that's
dismissed, not the name: a third account with it still shows. And Sr and Jr are now two
people (`lib/similarNames.js`); a suffix on only one side is "similar", not "same".

What production looks like (2026-12-31, counts only): 11 sets, 23 accounts.

- In 6 of the 11, at least one account is a password account whose email was never
  confirmed. Some of those addresses may be typos, which could be why there's a second
  account, so **an email alone can't be how we ask, or how we're sure**.
- In 5, one account is a verified driver. In none are two.
- Several second accounts have real history (up to 49 lookups beside 412), so deleting the
  spare one would lose something.

## Ground rules

- **The admin only asks. The person decides.** No admin, the super admin included, can
  merge two accounts without both answers. The one exception is deleting an account its
  owner is locked out of (stage 4), which the super admin does after talking to them.
- **A yes counts only from inside the account.** Each account answers while signed in to
  it. The email and the `/home` card only point there. That one rule covers the ways this
  could go wrong:
  - someone with the same name can't take over another driver's tips, history or Covers;
  - whoever owns a mistyped address can't answer for the driver;
  - a mail scanner that opens links can't say yes.
- **Neither account learns about the other until both have said yes.** The question says
  only "another account with a similar name". Not its email, its join date or its use.
- **Deleting needs only that account's answer,** and only ever deletes the account they're
  signed in to: it's their own account, and they could already do it from `/profile`. The
  other account is never touched. Asking for the other one to be deleted (stage 4) only
  asks: the app can't tell a locked-out driver from someone with the same name.
- **One no ends it,** and the pair isn't suggested again. The other account is told only
  that nothing changed.
- **The kept account needs a confirmed email or Google.** Otherwise a mistyped address's
  owner could reset the password of an account that now holds both histories. Stage 1 refuses
  to keep an unconfirmed account when the other one is confirmed. When neither is, the
  question still goes out, because deleting the spare one is a good answer too. The merge
  checks again, and the card says to confirm the kept email first.
- **All or nothing, and reversible for 30 days.**
- **Refused:** staff (change them to Driver first, as for deleting), a super admin, the
  super admin's own account, and two accounts verified as different drivers.

## How it goes

1. **Ask.** On `/admin/users` → Possible duplicates, a set of accounts gets **Suggest a
   merge** (super admin only). The dialog shows both accounts and which one is kept:
   one with a confirmed email first, then the verified driver, else the member, else the one
   with more lookups. The super admin can switch it. For a set of three, it's one pair at a time.
2. **Tell.** Each account gets a card on `/home` and an email. Sent once; one reminder can be
   sent by hand after 3 days. It expires after 30 days.
   - Card: "Do you have two accounts? Another SLICs account has a name like yours. If it's
     also you, you can combine them or delete the one you don't use." Three answers:
     - **Combine them** (the main button): keeps the tips and history of both.
     - **Delete this account**: for the spare one.
     - **That's not me**.
   - Email: the same question and a link to sign in. It names nobody, because the address
     may be a stranger's: "If you don't use SLICs, ignore this email."
3. **Delete this account,** if that's the answer, opens the profile's own delete dialog
   (`DeleteAccountDialog.jsx`), typed confirmation included. It says which account this is
   (its email), what goes with it (N lookups, N tips) and that it can't be undone. A verified
   driver or a member is told they'd lose that, and that combining keeps it. Afterwards the
   request closes, and the other account's card goes away.
4. **Combine them.** After the first yes: "Now sign in to your other account and say yes there
   too." If they can't get in, Forgot your password works, or an admin makes them a reset
   link (both exist).
5. **Merge.** The second yes shows what will happen, now that both sides are proven: which
   email they'll sign in with and what's combined. **Combine my accounts** does it.
   Either account can press it.
6. **After.** The merged account is signed out everywhere. The card confirms it, and each
   **confirmed** address gets a "Your SLICs accounts were combined" email with how to undo it
   (reply to `tiago@slics.app`). An unconfirmed one gets nothing: it may be a stranger's, and
   the email names both.

## What moves

Ids are strings in some collections and `ObjectId`s in others (`deleteUserAccount` in
`lib/db/users.js` and `MOVES` in `lib/db/mergeAccounts.mjs` are the two lists to keep in step).

| Data | What happens |
|---|---|
| Google sign-in (`accounts`) | Moves, so either Google button opens the kept account |
| Password | The kept account's stays. The merged one's is dropped, never copied |
| Tips, place comments, places, gym comments | Move, with their replies and dates |
| Votes on tips and place comments | Move. Voted from both: the kept account's vote stays |
| Lookups (`slicViews`), with notes and hidden rows | Move. The count becomes the total |
| Verified driver (`users.driver`) and claims | The kept account's, or the merged one's when it has none. The key is unique, so it's taken off one before it's put on the other |
| Cover lists (one per week) | Move for weeks the kept account has none |
| Open disputes, route suggestions | Move. Only one dispute can be open, so where both have one, the kept account's stays and the other is taken out (the undo puts it back) |
| SLIC, cover reports | Move |
| Membership and Buy Me a Coffee events | Events move. A member on either side is a member |
| Phone, picture, home building | Fill in only what the kept account is missing |
| Notification choices | The kept account's |
| Push devices, reset and confirmation links | Deleted. They turn notifications on again |
| Audit stamps | Stay as written |

**The old address.** If the merged account's email was confirmed, it's saved on the kept
account as `users.otherEmails`, so signing up or using Google with it later doesn't start a
third account, and a Buy Me a Coffee payment from it still finds them. An unconfirmed
address isn't saved: nobody has shown it's theirs.

## Stages

### Stage 1: Ask, answer and delete (nothing is merged yet)

- [x] `account-merges` (`lib/db/accountMerges.js`): one row per pair, `{ pair, ids, status
      (asked / agreed / declined / dismissed), keepId, mergeId, answers: { keep, merge },
      openIds, askedBy, createdAt, expiresAt }`. Expired is worked out from `expiresAt`. One
      open request per account; declined and dismissed pairs are remembered.
- [x] `POST /api/account-merges`, `DELETE /api/account-merges/[id]` (cancel, or put back) and
      `POST …/[id]/remind`: `requireSuperAdmin()`, both accounts re-read from the database,
      `accountMerge.asked` / `.cleared` in `admin_audit` first.
- [x] `POST /api/account-merges/dismissed`: "Not the same person" (`accountMerge.dismissed`).
- [x] `POST /api/users/me/account-merge` `{ answer }`: the account comes from the session
      only, rate-limited. The response never says who the other account is.
- [x] The buttons and status on `/admin/users` (`admin/users/DuplicatePair.jsx`); declined and
      dismissed pairs leave Possible duplicates for "Dismissed (N)".
- [x] The `/home` card (`home/AccountMergeCard.jsx`) and the email (`lib/accountMergeEmail.js`),
      from `tiago@slics.app` so a driver can reply to it.
- [x] **Delete this account** on the card, through the existing dialog and
      `DELETE /api/users/[id]`. `deleteUserAccount` deletes the account's rows here, so an
      open request goes with it, however the account is deleted.

It's safe to ship alone: it asks a question, and the only thing it can delete is the account
of the person answering, the way `/profile` already does. Until stage 2, a "combine" from both
sides waits as `agreed`, and the card says it's on its way.

### Stage 2: The merge

- [x] `mergeAccounts` (`lib/db/mergeAccounts.mjs`): every row in the table above, in **one
      MongoDB transaction**, the app's first. It works under the strict Stable API. Commands
      inside it run one at a time. Started by `POST /api/users/me/account-merge`
      `{ answer: 'combine' }` from either account once both said yes.
- [x] What's needed to undo it is saved on the request in the same transaction: the merged
      `users` row without its password, the kept account's old values, and the ids moved
      from each collection. Kept 30 days, then the TTL deletes the row. Deleting the kept
      account deletes it sooner. A waiting driver claim that's dropped isn't saved: it holds
      an employee ID.
- [x] `users.otherEmails`, read by sign-up, the Google sign-in check
      (`lib/db/accountLinking.js`) and `findMemberAccount` (`lib/db/bmcEvents.js`).
- [x] `accountMerge.done` in `admin_audit`, with counts and no emails.
- [x] The confirmation screen and the "combined" email.

Deleting the merged row is what signs it out everywhere, the way account deletion does.

### Stage 3: Undo

- [x] `npm run account:unmerge -- <request id>` (`scripts/unmergeAccounts.mjs`), dry run first. It puts the row back under
      its old id and moves the listed rows back. New tips and lookups stay on the kept
      account. The restored account's password is blank, which no sign-in matches, so it needs
      a reset link or Google. A value changed on the kept account since is left alone, and
      the script says so.

### Stage 4: Locked out of the other account

- [x] After their yes, the card has **I can't get into it**, with an optional note (300
      characters). `POST /api/users/me/account-merge` `{ answer: 'locked-out', note }` saves
      `help: { from, note, status, at }` on the request, once, and gives the question 30 more
      days. The card then says we're looking into it, and nothing about the other account.
- [x] The super admin (nobody else) gets a banner on `/admin`, the menu badge, and both
      accounts side by side at the top of `/admin/users` (`admin/users/LockedOutRequests.jsx`),
      with what they need to tell whether it's one person. **Talk to the driver first.** Then:
      - **Reset link**, when the other account has a password: they get in, say yes there and
        keep everything. The best answer when it's possible.
      - **Delete the other account**, its email typed to confirm. Always the other one, never
        the one that asked, and never staff.
      - **Decline.** The card says we couldn't confirm it's theirs, and nothing changed.
- [x] **Deleting waits 7 days** (`LOCKED_OUT_WAIT_DAYS`), and that address is emailed from
      `tiago@slics.app` first: sign in and tap Keep this account, or reply. It doesn't say who
      asked. If the email couldn't be sent, the request says so. "I talked to them: skip the
      7 days" deletes it now, with no email.
- [x] What stops it: any answer from inside that account (its card says when it goes, with
      **Keep this account** and **Both are mine, combine them**, and comes back on every visit),
      the driver changing their mind, **Cancel deletion**, or a lookup made with the account
      since it was scheduled. After a lookup, the request goes back to the super admin with a warning.
- [x] The daily cron deletes what's due (`runDueDeletions`, `lib/db/lockedOut.js`) through
      `deleteUserAccount`, so it can go up to a day after the 7. **It can't be undone:** the
      30-day undo is for merges only.
- [x] `POST /api/account-merges/[id]/locked-out` `{ action: decline | cancel | schedule |
      delete, confirmEmail }`, `requireSuperAdmin()`. In `admin_audit` first:
      `accountMerge.lockedOutDeclined`, `.deletionScheduled`, `.deletionCancelled`, and
      `user.deleted` when it goes.

### With each stage

- [x] The privacy page (what's kept, for how long, and the email), `DATA-MODEL.md`,
      `OPERATIONS.md`, and the indexes in `lib/db/indexSpecs.mjs`.

## Verifying (on the dev copy)

All of these passed on 2026-12-31, the app's side against a production build. In `next dev`, React's debug data in the page can hold what a
server function returned, so check "nothing about the other account" on a build.

- Two test accounts with something in every row of the table: after the merge, nothing in
  any collection still points at the merged id, and the totals add up.
- Undo it: both accounts match what they were before.
- Delete from the card: only the signed-in account goes, the request closes, and the other
  account is unchanged.
- A yes from only one side, a no, an expired request, and a yes sent twice at once.
- Another signed-in account, and a signed-out request, can't answer or see the request.
- The responses, the card and the email hold nothing about the other account.
- A failure halfway through leaves both accounts as they were.
- Both Google buttons open the kept account; the old email can't make a third one.

## What this doesn't solve

Two people with the same name who both say yes would be merged. It takes both of them, each
signed in, so it isn't a way to take an account, and the undo covers it.

## Open questions

1. **Must they sign in to both accounts?** Yes (Tiago, 2026-12-31). A one-tap yes from the email is
   easier, but it trusts whoever has the inbox, and 6 of the 11 sets have an address nobody
   has confirmed.
2. **Who picks the account that's kept?** The super admin, by the rule above (Tiago,
   2026-12-31). Letting the driver choose adds a decision most won't care about.
3. **How long can it be undone?** 30 days, since that means keeping a copy of
   the merged account's details for as long.
4. **Could a driver ask for it themselves** ("I have another account" on `/profile`)?
   Recommended: later. It's the same request started from the other end.
