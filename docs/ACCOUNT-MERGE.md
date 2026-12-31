# Merging two accounts of one person

The super admin picks two accounts that look like the same person and asks. Each account
is told, on `/home` and by email. When both have said yes, signed in, they become one
account that keeps the tips, history and sign-ins of both.

## Status

- **Stage 1 built 2026-12-31:** ask, answer and delete, plus dismissing a pair. Nothing is
  combined yet: two yeses wait as `agreed` until stage 2.
- Stages 2 (the merge) and 3 (undo) aren't built. Questions 1 and 2 at the bottom are
  answered; 3 and 4 can wait for stage 2.
- Before the first question on production: `npm run db:indexes` (the unique index on
  `openIds` is what holds an account to one open question).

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
  merge two accounts without both answers.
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
  other account is never touched.
- **One no ends it,** and the pair isn't suggested again. The other account is told only
  that nothing changed.
- **The kept account needs a confirmed email or Google.** Otherwise a mistyped address's
  owner could reset the password of an account that now holds both histories. Stage 1 refuses
  to keep an unconfirmed account when the other one is confirmed. When neither is, the
  question still goes out, because deleting the spare one is a good answer too; **stage 2
  must check again before it combines anything**.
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
6. **After.** The merged account is signed out everywhere. The kept one shows a
   confirmation, and both addresses get a "Your accounts were combined" email with how to
   undo it (reply to `tiago@slics.app`).

## What moves

Ids are strings in some collections and `ObjectId`s in others (`deleteUserAccount` in
`lib/db/users.js` has the full list and is the checklist to keep in step with).

| Data | What happens |
|---|---|
| Google sign-in (`accounts`) | Moves, so either Google button opens the kept account |
| Password | The kept account's stays. The merged one's is dropped, never copied |
| Tips, place comments, places, gym comments | Move, with their replies and dates |
| Votes on tips and place comments | Move. Voted from both: the kept account's vote stays |
| Lookups (`slicViews`), with notes and hidden rows | Move. The count becomes the total |
| Verified driver (`users.driver`) and claims | The kept account's, or the merged one's when it has none. The key is unique, so it's taken off one before it's put on the other |
| Cover lists (one per week) | Move for weeks the kept account has none |
| Open disputes, route suggestions | Move. Where both have one open, the kept account's stays open and the other is closed |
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

- [ ] `mergeAccounts(keepId, mergeId)`: every row in the table above, in **one MongoDB
      transaction**, with the merged `users` row deleted last. The app has no transaction
      yet, so first check it works under the strict Stable API on the dev copy.
- [ ] Before anything moves, save what's needed to undo it on the request: the merged
      `users` row without its password, the kept account's old values, and the ids moved
      from each collection. Kept 30 days, then removed by a TTL.
- [ ] `users.otherEmails`, read by sign-up, the Google sign-in check
      (`lib/db/accountLinking.js`) and `findMemberAccount` (`lib/db/bmcEvents.js`).
- [ ] `accountMerge.done` in `admin_audit`, with counts and no emails.
- [ ] The confirmation screen and the "combined" email.

Deleting the merged row is what signs it out everywhere, the way account deletion does.

### Stage 3: Undo

- [ ] `npm run account:unmerge -- <request id>`, dry run first. It puts the row back under
      its old id and moves the listed rows back. New tips and lookups stay on the kept
      account. The restored account has no password, so it needs a reset link or Google.

Build it with stage 2, and don't turn stage 2 on until an undo has been run on the dev copy.

### With each stage

- [ ] The privacy page (what's kept, for how long, and the email), `DATA-MODEL.md`,
      `OPERATIONS.md`, and the indexes in `lib/db/indexSpecs.mjs`.

## Verifying (on the dev copy)

Stage 1's checks (the delete, answer, refusal and privacy ones below) passed against a
production build on 2026-12-31. In `next dev`, React's debug data in the page can hold what a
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
3. **How long can it be undone?** Recommended: 30 days, since that means keeping a copy of
   the merged account's details for as long.
4. **Could a driver ask for it themselves** ("I have another account" on `/profile`)?
   Recommended: later. It's the same request started from the other end.
