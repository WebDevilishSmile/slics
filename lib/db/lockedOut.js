import { ObjectId } from 'mongodb';

import client from '@/lib/db/client';
import { LOCKED_OUT_NOTE_MAX_LENGTH, LOCKED_OUT_WAIT_DAYS } from '@/constants';
import { getConfirmedUserIds, getMyAccountMerge, MERGE_ASK_DAYS } from '@/lib/db/accountMerges';
import { markAdminActionFailed, recordAdminAction, recordAdminActionResult } from '@/lib/db/adminAudit';
import { normalizeEmail } from '@/lib/db/bmcEvents';
import { deleteUserAccount } from '@/lib/db/users';
import { HttpError } from '@/lib/httpError';
import { displayName } from '@/lib/names';

// "I can't get into my other account" (docs/ACCOUNT-MERGE.md stage 4), on the
// `account-merges` row of a question one account said yes to:
//
//   help: { from (who asked, ObjectId), note, status: 'open' | 'declined', at,
//           usedAt? (a scheduled deletion that stopped: the account was used) }
//   deletion: { at (when it's due), scheduledAt, by: { id, name }, emailed }
//
// The app can't tell a locked-out driver from someone with the same name, so
// asking deletes nothing: the super admin talks to them and decides. A
// deletion waits LOCKED_OUT_WAIT_DAYS, with an email to that address, unless
// the super admin skips it. It stops if anyone answers the question from
// inside that account (answerAccountMerge clears both fields), or the account
// was used since. The one who asked is told only that it's being looked into.

const DAY_MS = 24 * 60 * 60 * 1000;
const merges = () => client.db().collection('account-merges');
const users = () => client.db().collection('users');
const toId = (value) => (typeof value === 'string' && ObjectId.isValid(value) ? new ObjectId(value) : null);
const iso = (value) => (value instanceof Date ? value.toISOString() : (value ?? null));
const lockedId = (doc) => (doc.keepId.equals(doc.help.from) ? doc.mergeId : doc.keepId);

const live = () => ({ status: 'asked', expiresAt: { $gt: new Date() } });

// Open requests with nothing scheduled: what's waiting on the super admin.
export function countLockedOut() {
  return merges().countDocuments({ ...live(), 'help.status': 'open', deletion: { $exists: false } });
}

/**
 * The signed-in account can't get into the other one. Only after its own yes.
 * → getMyAccountMerge's question.
 */
export async function askLockedOut({ userId, note }) {
  const me = toId(userId);
  if (note != null && typeof note !== 'string') throw new HttpError(400, 'Invalid note.');
  const text = (note ?? '').replace(/\s+/g, ' ').trim();
  if (text.length > LOCKED_OUT_NOTE_MAX_LENGTH) {
    throw new HttpError(400, `Keep the note to ${LOCKED_OUT_NOTE_MAX_LENGTH} characters.`);
  }
  const now = new Date();
  const { matchedCount } = await merges().updateOne(
    {
      ...live(),
      help: { $exists: false },
      $or: [
        { keepId: me, 'answers.keep': 'yes' },
        { mergeId: me, 'answers.merge': 'yes' },
      ],
    },
    {
      $set: {
        help: { from: me, note: text, status: 'open', at: now },
        updatedAt: now,
        // Time for the super admin to reach them.
        expiresAt: new Date(now.getTime() + MERGE_ASK_DAYS * DAY_MS),
      },
    },
  );
  if (matchedCount === 0) throw new HttpError(404, 'This question isn’t open anymore.');
  return getMyAccountMerge(userId);
}

async function describe(id) {
  const db = client.db();
  const [user, last, lookups, tips, google, confirmed] = await Promise.all([
    users().findOne(
      { _id: id },
      {
        projection: {
          name: 1,
          email: 1,
          phone: 1,
          created_at: 1,
          bmcMember: 1,
          'driver.name': 1,
          hasPassword: { $eq: [{ $type: '$password' }, 'string'] },
        },
      },
    ),
    db.collection('slicViews').findOne({ userId: id }, { sort: { viewedAt: -1 }, projection: { viewedAt: 1 } }),
    db.collection('slicViews').countDocuments({ userId: id }),
    db.collection('comments').countDocuments({ userId: String(id), deleted: { $ne: true } }),
    db.collection('accounts').findOne({ userId: id, provider: 'google' }, { projection: { _id: 1 } }),
    getConfirmedUserIds([id]),
  ]);
  if (!user) return null;
  return {
    _id: String(id),
    name: displayName(user.name ?? ''),
    email: user.email ?? '',
    phone: user.phone ?? null,
    joined: iso(user.created_at),
    lastLookup: iso(last?.viewedAt),
    lookups,
    tips,
    driverName: displayName(user.driver?.name ?? null),
    member: user.bmcMember === true,
    hasPassword: user.hasPassword === true,
    google: Boolean(google),
    confirmed: confirmed.has(String(id)),
  };
}

// For /admin/users, super admin only, oldest first.
// → [{ id, note, askedAt, usedAt, deleteAt, emailed, from, locked }]
export async function getLockedOutRequests() {
  const docs = await merges()
    .find({ ...live(), 'help.status': 'open' })
    .sort({ 'help.at': 1 })
    .toArray();
  const rows = await Promise.all(
    docs.map(async (doc) => {
      const [from, locked] = await Promise.all([describe(doc.help.from), describe(lockedId(doc))]);
      return {
        id: String(doc._id),
        note: doc.help.note,
        askedAt: iso(doc.help.at),
        usedAt: iso(doc.help.usedAt),
        deleteAt: iso(doc.deletion?.at),
        emailed: doc.deletion?.emailed !== false,
        from,
        locked,
      };
    }),
  );
  return rows.filter((row) => row.from && row.locked);
}

async function readOpen(id) {
  const _id = toId(id);
  const doc = _id && (await merges().findOne({ _id, ...live(), 'help.status': 'open' }));
  if (!doc) throw new HttpError(404, 'This request isn’t open anymore. Reload the page.');
  return doc;
}

// Drivers only, read fresh. Throws, or returns the account's row.
async function readDeletable(id, actorId) {
  const user = await users().findOne({ _id: id }, { projection: { password: 0 } });
  if (!user) throw new HttpError(404, 'That account is gone already.');
  if (user.superAdmin === true || String(id) === String(actorId)) {
    throw new HttpError(403, 'This account can’t be deleted here.');
  }
  if ((user.role || 'user') !== 'user') throw new HttpError(409, 'Change their role to Driver first.');
  return user;
}

async function deleteLocked(user, actor, reason) {
  const auditId = await recordAdminAction({
    actor,
    action: 'user.deleted',
    targetType: 'user',
    targetId: user._id,
    targetName: displayName(user.name ?? ''),
    from: { role: 'user', joined: user.created_at ?? null, driver: user.driver?.name ?? null },
    to: reason,
  });
  try {
    const result = await deleteUserAccount(String(user._id));
    await recordAdminActionResult(auditId, result).catch((error) =>
      console.error('Locked-out delete: saving the counts failed:', error),
    );
  } catch (error) {
    await markAdminActionFailed(auditId).catch(() => {});
    throw error;
  }
}

/**
 * The super admin decides: `action` is 'decline', 'cancel' (a scheduled
 * deletion), 'schedule' or 'delete' (without the wait). The last two need
 * `confirmEmail`, the locked account's email typed out.
 * → `{ warn: { requestId, email, deleteAt } }` when that address is to be told.
 */
export async function decideLockedOut({ id, action, confirmEmail, actor }) {
  const doc = await readOpen(id);
  const target = lockedId(doc);
  const now = new Date();
  const audit = async (name) => {
    const user = await users().findOne({ _id: target }, { projection: { name: 1 } });
    await recordAdminAction({
      actor,
      action: name,
      targetType: 'user',
      targetId: target,
      targetName: displayName(user?.name ?? ''),
    });
  };
  const change = async (update) => {
    const { matchedCount } = await merges().updateOne({ _id: doc._id, ...live(), 'help.status': 'open' }, update);
    if (matchedCount === 0) throw new HttpError(409, 'They just answered from inside that account. Reload the page.');
  };

  if (action === 'decline') {
    await audit('accountMerge.lockedOutDeclined');
    await change({ $set: { 'help.status': 'declined', updatedAt: now }, $unset: { deletion: '' } });
    return {};
  }
  if (action === 'cancel') {
    await audit('accountMerge.deletionCancelled');
    await change({ $set: { updatedAt: now }, $unset: { deletion: '' } });
    return {};
  }

  const user = await readDeletable(target, actor.id);
  const typed = normalizeEmail(confirmEmail);
  if (!typed || typed !== normalizeEmail(user.email)) {
    throw new HttpError(400, 'The email doesn’t match this account.');
  }
  if (action === 'delete') {
    await deleteLocked(user, actor, 'Locked out, asked from their other account');
    return {};
  }

  if (doc.deletion) throw new HttpError(409, 'It’s already scheduled.');
  await audit('accountMerge.deletionScheduled');
  const at = new Date(now.getTime() + LOCKED_OUT_WAIT_DAYS * DAY_MS);
  await change({
    $set: { deletion: { at, scheduledAt: now, by: { id: actor.id, name: actor.name ?? null } }, updatedAt: now },
    $unset: { 'help.usedAt': '' },
    // The question must outlast the wait and a missed cron day.
    $max: { expiresAt: new Date(at.getTime() + LOCKED_OUT_WAIT_DAYS * DAY_MS) },
  });
  return { warn: { requestId: doc._id, email: user.email, deleteAt: at } };
}

// Whether the warning reached Resend, so the super admin knows if it didn't.
export async function markDeletionEmailed(requestId, emailed) {
  await merges().updateOne(
    { _id: requestId, deletion: { $exists: true } },
    { $set: { 'deletion.emailed': emailed } },
  );
}

/**
 * The daily cron: deletes the accounts whose wait is over. One used since it
 * was scheduled is left alone and goes back to the super admin.
 * → { deleted, stopped, failed }
 */
export async function runDueDeletions() {
  const counts = { deleted: 0, stopped: 0, failed: 0 };
  const now = new Date();
  // 'deleting' too, once it's old: a run that was cut off is finished by the
  // next, but one still running is left to finish.
  const isDue = {
    $or: [{ status: 'asked' }, { status: 'deleting', updatedAt: { $lt: new Date(now.getTime() - 10 * 60 * 1000) } }],
    'help.status': 'open',
    'deletion.at': { $lte: now },
  };
  const due = await merges().find(isDue).toArray();
  for (const { _id } of due) {
    // Claimed, so an answer at the same moment either stops it or comes late.
    const doc = await merges().findOneAndUpdate(
      { _id, ...isDue },
      { $set: { status: 'deleting', updatedAt: now } },
      { returnDocument: 'after' },
    );
    if (!doc) continue;
    const target = lockedId(doc);
    const giveBack = (set = {}) =>
      merges().updateOne(
        { _id },
        {
          $set: { status: 'asked', updatedAt: now, expiresAt: new Date(now.getTime() + MERGE_ASK_DAYS * DAY_MS), ...set },
          $unset: { deletion: '' },
        },
      );
    try {
      const since = doc.deletion.scheduledAt;
      const used = await client
        .db()
        .collection('slicViews')
        .findOne({ userId: target, viewedAt: { $gt: since } }, { sort: { viewedAt: -1 }, projection: { viewedAt: 1 } });
      if (used) {
        await giveBack({ 'help.usedAt': used.viewedAt });
        counts.stopped += 1;
        continue;
      }
      const user = await readDeletable(target, null);
      await deleteLocked(user, doc.deletion.by, `Locked out, after ${LOCKED_OUT_WAIT_DAYS} days`);
      counts.deleted += 1;
    } catch (error) {
      console.error(`Scheduled deletion for request ${_id} failed:`, error);
      counts.failed += 1;
      // Already gone: nothing left to ask about.
      if (error.status === 404) await merges().deleteOne({ _id }).catch(() => {});
      else await giveBack().catch(() => {});
    }
  }
  return counts;
}
