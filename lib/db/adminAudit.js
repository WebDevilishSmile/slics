import client from '@/lib/db/client';

// `admin_audit`: one row per consequential admin action (SECURITY.md #17 step
// 3), so "who made this person an admin, and when" has an answer. Written
// *before* the change it records: if the write fails the change doesn't
// happen, a loud failure instead of a quiet gap.
//
//   { actorId, actorName, action, targetType, targetId, targetName, from, to, at }
//
// Actions so far: `role.granted` / `role.revoked` (admin, before 2026-10-16),
// `role.changed` (`from`/`to` 'user', 'dispatch' or 'admin', lib/db/admins.js),
// `roleArea.changed` (a staff role's tool switched; `targetId` is
// '<role>.<area>', `to` 'on' or 'off', docs/archive/STAFF-ROLES.md), `membership.granted`
// / `membership.revoked` (bmcMember), `superAdmin.granted` / `.revoked`
// (scripts/setSuperAdmin.mjs, actor null), `support.linked` (an unmatched
// BMC email's support attached to the account; `to` is the email),
// `support.deleted` (a `bmc-events` row deleted, BMC's test deliveries;
// `from` is its type, amount and date, never the supporter's details),
// `report.deleted` (a `slic-reports` row deleted, test reports; `from` is its
// SLIC, kind and date, never the note or the reporter), `coverReport.deleted`
// (a `cover-reports` row deleted; `from` is its week, job, kind and date,
// never the note or the reporter), `routeSuggestion.deleted` (a
// `route-suggestions` row deleted; `from` is its SLIC, status and date, never
// the route, the note or the driver; docs/SLIC-DIRECTIONS.md),
// `driver.verified` / `driver.unverified` (users.driver, `to` / `from` the
// sheet name), `coversAccess.granted` / `coversAccess.revoked` (Covers early
// access, users.coversAccess, until it was removed on 2026-11-16), `driverClaim.rejected` (`to` the name claimed;
// lib/db/driverClaims.js), `password.resetLinkCreated` (a reset link was
// made for the target; never the link itself, docs/archive/PASSWORD-RESET.md),
// `push.composed` (a notification the super admin wrote; `to` is its title,
// /api/push/compose), `feature.changed` (a feature switch; `targetId` is
// its key, `from`/`to` the values; lib/db/appSettings.js) and
// `push.failuresCleared` / `push.failuresClearUndone` (the push failures
// warning cleared, `to` the count, or the clear undone; lib/db/pushLog.js),
// `coverBidDay.set` / `coverBidDay.reset` (a cover week's bid day moved,
// or back to the usual Thursday; `targetId` the week, `from`/`to` the dates;
// lib/db/coverBidDays.js), and `email.sent` (an email the super admin wrote
// on /admin/super/email; `targetName` the address, `to` the subject, never
// the message; `failed: true` added when Resend didn't take it), and
// `user.deleted` (the super admin deleted a driver's account,
// `POST /api/users/[id]/admin-delete`, docs/ADMIN-USER-DELETION.md; `from` is
// `{ role, joined, driver }` (the sheet name, if verified), `to` the reason or
// null, never the email; `result` added after, the counts deleteUserAccount
// returned; `failed: true` when the delete threw). A home building
// (docs/MULTI-HUB.md "Home base"): `user.homeBase` (an admin set it, `from`/
// `to` "BETPA 1809 · Bethlehem Center"), `user.homeBaseRequestApproved` /
// `.homeBaseRequestDeclined` (a verified driver's or staff's change; `to` the
// building asked for), `homeBuilding.added` / `.merged` / `.dismissed` (a
// building drivers typed in, on the super admin's table; `targetId`
// "ALPHA-NUMBER"; added: `to` its address; merged: `to` the listed one), and
// `homeBase.backfilled` / `.backfillUndone` (scripts/backfillHomeBase.mjs,
// actor null, counts only). Possible duplicate accounts
// (docs/ACCOUNT-MERGE.md): `accountMerge.asked` (both accounts asked; the
// target is the one to keep), `accountMerge.dismissed` (not the same person)
// and `accountMerge.cleared` (a question cancelled or a pair put back; `from`
// its status), `accountMerge.done` (the driver combined them; actor and target
// are the driver, `result` the counts moved) and `accountMerge.undone`
// (scripts/unmergeAccounts.mjs). A driver locked out of their other account
// (lib/db/lockedOut.js; the target is that account):
// `accountMerge.deletionScheduled` / `.deletionCancelled` /
// `.lockedOutDeclined`, and `user.deleted` when it goes. Never an email.

const COLLECTION = 'admin_audit';

// → the new row's _id.
export async function recordAdminAction({ actor, action, targetType, targetId, targetName, from, to, details }) {
  const result = await client
    .db()
    .collection(COLLECTION)
    .insertOne({
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? null,
      action,
      targetType,
      targetId: targetId ? String(targetId) : null,
      targetName: targetName ?? null,
      from: from ?? null,
      to: to ?? null,
      // Extra facts about the action, never the data itself: an email's
      // attachments by file name (POST /api/emails).
      ...(details ? { details } : {}),
      at: new Date(),
    });
  return result.insertedId;
}

// Adds what an action did to its row once it's done: the counts an account
// deletion returned (numbers only, never the data itself).
export async function recordAdminActionResult(id, result) {
  await client.db().collection(COLLECTION).updateOne({ _id: id }, { $set: { result } });
}

// Marks a row recorded before an action that then didn't happen (an email
// Resend turned down), so the log doesn't claim it did.
export async function markAdminActionFailed(id) {
  await client.db().collection(COLLECTION).updateOne({ _id: id }, { $set: { failed: true } });
}

// The emails written on /admin/super/email, newest first, for its Sent list:
// the address (or "12 people (Admins)"), subject, its files' names, who sent
// it, when, and for a send to several, how many didn't go.
// → [{ _id, to, subject, attachments, by, at, failed, notSent }]
export async function getSentEmails({ limit = 25 } = {}) {
  const rows = await client
    .db()
    .collection(COLLECTION)
    .find({ action: 'email.sent' }, { projection: { targetName: 1, to: 1, 'details.attachments': 1, 'result.failed': 1, actorName: 1, at: 1, failed: 1 } })
    .sort({ at: -1 })
    .limit(limit)
    .toArray();
  return rows.map((row) => ({
    _id: String(row._id),
    to: row.targetName ?? '',
    subject: row.to ?? '',
    attachments: Array.isArray(row.details?.attachments) ? row.details.attachments.map(String) : [],
    by: row.actorName ?? null,
    at: row.at instanceof Date ? row.at.toISOString() : null,
    failed: row.failed === true,
    notSent: Number.isInteger(row.result?.failed) ? row.result.failed : 0,
  }));
}

export async function getAdminActions(actorId, { limit = 20 } = {}) {
  const collection = client.db().collection(COLLECTION);
  const [rows, count] = await Promise.all([
    collection.find({ actorId }).sort({ at: -1 }).limit(limit).toArray(),
    collection.countDocuments({ actorId }),
  ]);
  return { rows, count };
}
