import { ObjectId } from 'mongodb';

import client from '@/lib/db/client';
import { recordAdminAction } from '@/lib/db/adminAudit';
import { MergeRefused, mergeAccounts, TRANSACTION } from '@/lib/db/mergeAccounts.mjs';
import { HttpError } from '@/lib/httpError';
import { displayName } from '@/lib/names';

// Two accounts that may be one person (docs/ACCOUNT-MERGE.md), one doc per
// pair the super admin acted on from Possible duplicates on /admin/users:
//
//   { pair: '<id>:<id>' (sorted), ids: [ObjectId, ObjectId],
//     status: 'asked' | 'agreed' | 'declined' | 'dismissed' | 'merged' | 'undone'
//       | 'deleting' (lib/db/lockedOut.js, which also adds `help` and `deletion`),
//     keepId, mergeId, answers: { keep, merge } ('yes' or null),
//     openIds (= ids while asked or agreed, absent otherwise),
//     askedBy: { id, name }, createdAt, updatedAt, remindedAt, expiresAt (Dates) }
//
// `dismissed` is the super admin's "Not the same person", `declined` a
// driver's. Both keep the pair out of Possible duplicates. `openIds` has a
// unique index, so an account is in one open question at a time.
//
// A driver only ever learns that some account has a name like theirs, never
// whose, and answers for the account they're signed in to. Once both said yes
// both are proven theirs: then the card names the two, and either one can
// combine them (lib/db/mergeAccounts.mjs). A `merged` row also holds `undo`
// (never read here), `counts`, `mergedAt` and `undoUntil`, whose TTL deletes
// it after 30 days.

const MERGES = 'account-merges';
export const MERGE_ASK_DAYS = 30;
export const MERGE_REMIND_AFTER_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const DUPLICATE_KEY = 11000;

const merges = () => client.db().collection(MERGES);
const users = () => client.db().collection('users');

export const pairKey = (a, b) => [String(a), String(b)].sort().join(':');

const toId = (value) => (typeof value === 'string' && ObjectId.isValid(value) ? new ObjectId(value) : null);

function readPair(a, b) {
  const first = toId(a);
  const second = toId(b);
  if (!first || !second || first.equals(second)) throw new HttpError(400, 'Choose two accounts.');
  return [first, second];
}

const PROJECTION = { name: 1, email: 1, role: 1, superAdmin: 1, emailVerified: 1, 'driver.key': 1 };

async function readUsers(ids) {
  const found = await users().find({ _id: { $in: ids } }, { projection: PROJECTION }).toArray();
  const ordered = ids.map((id) => found.find((user) => user._id.equals(id)));
  if (ordered.some((user) => !user)) throw new HttpError(404, 'One of these accounts is gone. Reload the page.');
  return ordered;
}

// The ids (strings) of the accounts whose email is proven: a link used, or a
// Google sign-in (which doesn't always set `emailVerified`).
export async function getConfirmedUserIds(ids = null) {
  const only = ids ? { $in: ids } : null;
  const [confirmed, google] = await Promise.all([
    users()
      .find({ emailVerified: { $type: 'date' }, ...(only ? { _id: only } : {}) }, { projection: { _id: 1 } })
      .toArray(),
    client
      .db()
      .collection('accounts')
      .find({ provider: 'google', ...(only ? { userId: only } : {}) }, { projection: { userId: 1 } })
      .toArray(),
  ]);
  return new Set([...confirmed.map((user) => String(user._id)), ...google.map((row) => String(row.userId))]);
}

const isExpired = (doc) => doc.status === 'asked' && doc.expiresAt <= new Date();
const iso = (value) => (value instanceof Date ? value.toISOString() : null);

// Every pair acted on, for /admin/users (the Users area).
// → [{ id, pair, ids, status (plus 'expired'), keepId, yes (0–2), createdAt, canRemind }]
export async function getAccountMerges() {
  const docs = await merges().find({}, { projection: { undo: 0 } }).sort({ updatedAt: -1 }).toArray();
  const remindBefore = Date.now() - MERGE_REMIND_AFTER_DAYS * DAY_MS;
  return docs.map((doc) => ({
    id: String(doc._id),
    pair: doc.pair,
    ids: doc.ids.map(String),
    status: isExpired(doc) ? 'expired' : doc.status,
    keepId: doc.keepId ? String(doc.keepId) : null,
    yes: Object.values(doc.answers ?? {}).filter((answer) => answer === 'yes').length,
    createdAt: iso(doc.createdAt),
    canRemind:
      doc.status === 'asked' && !isExpired(doc) && !doc.remindedAt && doc.createdAt.getTime() <= remindBefore,
  }));
}

/**
 * Asks both accounts whether they're one person. `keepId` is the one that
 * would be kept. Everything is read from the database, not the page.
 * → the two accounts' emails, to write to.
 */
export async function askAccountMerge({ keepId, mergeId, actor }) {
  const ids = readPair(keepId, mergeId);
  const [keep, merge] = await readUsers(ids);

  if ([keep, merge].some((user) => user.superAdmin === true || (user.role || 'user') !== 'user')) {
    throw new HttpError(409, 'Staff accounts can’t be combined. Change their role to Driver first.');
  }
  // One account per name on the sheet, so two linked accounts are two drivers.
  if (keep.driver?.key && merge.driver?.key) {
    throw new HttpError(409, 'These are verified as two different drivers.');
  }
  // Whoever really has a mistyped address could reset the kept account's
  // password. With neither confirmed the question can still go out, since
  // deleting the spare one is an answer too; combining will need one confirmed.
  const confirmed = await getConfirmedUserIds(ids);
  if (!confirmed.has(String(keep._id)) && confirmed.has(String(merge._id))) {
    throw new HttpError(409, 'Keep the other one: this account’s email was never confirmed.');
  }

  const now = new Date();
  // A question that ran out no longer holds its accounts.
  await merges().updateMany(
    { openIds: { $in: ids }, status: 'asked', expiresAt: { $lte: now } },
    { $unset: { openIds: '' } },
  );
  if (await merges().findOne({ openIds: { $in: ids } }, { projection: { _id: 1 } })) {
    throw new HttpError(409, 'One of these accounts already has a question waiting.');
  }

  await recordAdminAction({
    actor,
    action: 'accountMerge.asked',
    targetType: 'user',
    targetId: keep._id,
    targetName: displayName(keep.name ?? ''),
  });

  const pair = pairKey(...ids);
  try {
    await merges().updateOne(
      { pair, openIds: { $exists: false } },
      {
        $set: {
          ids,
          openIds: ids,
          status: 'asked',
          keepId: keep._id,
          mergeId: merge._id,
          answers: { keep: null, merge: null },
          askedBy: { id: actor.id, name: actor.name ?? null },
          createdAt: now,
          updatedAt: now,
          expiresAt: new Date(now.getTime() + MERGE_ASK_DAYS * DAY_MS),
        },
        $unset: { remindedAt: '', mergedAt: '', undoneAt: '', counts: '', help: '', deletion: '' },
      },
      { upsert: true },
    );
  } catch (error) {
    if (error?.code === DUPLICATE_KEY) {
      throw new HttpError(409, 'One of these accounts already has a question waiting.');
    }
    throw error;
  }
  return [keep, merge].map((user) => user.email).filter(Boolean);
}

// "Not the same person": the pair leaves Possible duplicates. A third account
// with the name still shows, since it's the pair that's dismissed.
export async function dismissDuplicatePair({ ids: [a, b] = [], actor }) {
  const ids = readPair(a, b);
  const [first] = await readUsers(ids);
  const pair = pairKey(...ids);
  const existing = await merges().findOne({ pair });
  if (existing?.openIds && !isExpired(existing)) {
    throw new HttpError(409, 'These accounts were asked already. Cancel the question first.');
  }
  await recordAdminAction({
    actor,
    action: 'accountMerge.dismissed',
    targetType: 'user',
    targetId: first._id,
    targetName: displayName(first.name ?? ''),
  });
  const now = new Date();
  await merges().replaceOne(
    { pair },
    { pair, ids, status: 'dismissed', askedBy: { id: actor.id, name: actor.name ?? null }, createdAt: now, updatedAt: now },
    { upsert: true },
  );
}

// Cancels a question, or puts a dismissed or declined pair back in the list.
export async function clearAccountMerge({ id, actor }) {
  const _id = toId(id);
  const doc = _id && (await merges().findOne({ _id }));
  if (!doc) throw new HttpError(404, 'That’s gone already. Reload the page.');
  const targetId = doc.keepId ?? doc.ids[0];
  const target = await users().findOne({ _id: targetId }, { projection: { name: 1 } });
  await recordAdminAction({
    actor,
    action: 'accountMerge.cleared',
    targetType: 'user',
    targetId,
    targetName: displayName(target?.name ?? ''),
    from: doc.status,
  });
  await merges().deleteOne({ _id });
}

// One reminder, for the accounts that haven't answered. → their emails.
export async function remindAccountMerge({ id }) {
  const _id = toId(id);
  const now = new Date();
  const doc =
    _id &&
    (await merges().findOneAndUpdate(
      {
        _id,
        status: 'asked',
        expiresAt: { $gt: now },
        remindedAt: { $exists: false },
        createdAt: { $lte: new Date(now.getTime() - MERGE_REMIND_AFTER_DAYS * DAY_MS) },
      },
      { $set: { remindedAt: now, updatedAt: now } },
    ));
  if (!doc) throw new HttpError(409, 'There’s no reminder to send for this one.');
  const waiting = [!doc.answers.keep && doc.keepId, !doc.answers.merge && doc.mergeId].filter(Boolean);
  return (await readUsers(waiting)).map((user) => user.email).filter(Boolean);
}

const openFor = (userId) => ({
  openIds: userId,
  $or: [{ status: 'agreed' }, { status: 'asked', expiresAt: { $gt: new Date() } }],
});
const sideOf = (doc, userId) => (doc.keepId.equals(userId) ? 'keep' : 'merge');

// What an account would lose, or bring along.
async function usage(id) {
  const db = client.db();
  const [lookups, tips] = await Promise.all([
    db.collection('slicViews').countDocuments({ userId: id }),
    db.collection('comments').countDocuments({ userId: String(id), deleted: { $ne: true } }),
  ]);
  return { lookups, tips };
}

// The question waiting for this account, for the card on /home: 'asked',
// 'waiting' (they said yes, the other hasn't answered) or 'agreed', with what
// they'd lose by deleting this account. Nothing about the other account until
// 'agreed', which adds `combine`: the two emails, which one this is, what
// moves, and whether the kept email still has to be confirmed.
export async function getMyAccountMerge(userId) {
  const me = toId(userId);
  const doc = me && (await merges().findOne(openFor(me)));
  if (!doc) return null;
  const mine = await usage(me);
  if (doc.status !== 'agreed') {
    // "I can't get into my other account" (lib/db/lockedOut.js): the one who
    // asked sees where that stands, the other when it would be deleted.
    const asked = doc.help?.from.equals(me);
    return {
      state: doc.answers[sideOf(doc, me)] === 'yes' ? 'waiting' : 'asked',
      ...mine,
      ...(asked ? { help: doc.help.status } : {}),
      ...(doc.deletion && !asked ? { deleteAt: iso(doc.deletion.at) } : {}),
    };
  }

  const [[keep, merge], moves, confirmed] = await Promise.all([
    readUsers([doc.keepId, doc.mergeId]),
    usage(doc.mergeId),
    getConfirmedUserIds([doc.keepId]),
  ]);
  return {
    state: 'agreed',
    ...mine,
    combine: {
      keepEmail: keep.email,
      otherEmail: merge.email,
      signedInTo: sideOf(doc, me),
      ...moves,
      needsConfirming: !confirmed.has(String(doc.keepId)),
    },
  };
}

/**
 * This account's answer, 'yes' or 'no'. `userId` is the session's. A no ends
 * it for both, even after a yes. → { state: 'waiting' | 'declined' }, or the
 * whole 'agreed' question once both said yes.
 */
export async function answerAccountMerge({ userId, answer }) {
  const me = toId(userId);
  const doc = me && (await merges().findOne(openFor(me)));
  if (!doc) throw new HttpError(404, 'This question isn’t open anymore.');
  const updatedAt = new Date();

  if (answer === 'no') {
    // Only while it's open: a deletion that just began can't be answered.
    const { matchedCount: ended } = await merges().updateOne(
      { _id: doc._id, status: { $in: ['asked', 'agreed'] } },
      { $set: { status: 'declined', updatedAt }, $unset: { openIds: '', help: '', deletion: '' } },
    );
    if (ended === 0) throw new HttpError(404, 'This question isn’t open anymore.');
    return { state: 'declined' };
  }

  const { matchedCount } = await merges().updateOne(
    { _id: doc._id, status: { $in: ['asked', 'agreed'] } },
    { $set: { [`answers.${sideOf(doc, me)}`]: 'yes', updatedAt } },
  );
  if (matchedCount === 0) throw new HttpError(404, 'This question isn’t open anymore.');
  // Its own step, so two answers at the same moment still end up agreed.
  await merges().updateOne(
    { _id: doc._id, status: 'asked', 'answers.keep': 'yes', 'answers.merge': 'yes' },
    // Both got in, so nothing is locked out or waiting to be deleted.
    { $set: { status: 'agreed', updatedAt }, $unset: { help: '', deletion: '' } },
  );
  const after = await merges().findOne({ _id: doc._id }, { projection: { status: 1 } });
  if (!after || after.status === 'declined') throw new HttpError(404, 'This question isn’t open anymore.');
  return after.status === 'agreed' ? getMyAccountMerge(userId) : { state: 'waiting' };
}

/**
 * Combines the two accounts once both said yes, from either one. `actor` is
 * the session's user. All of it happens or none of it.
 * → { keepEmail, mergedEmail, mergedConfirmed, google }
 */
export async function combineMyAccounts(actor) {
  const me = toId(actor.id);
  const doc = me && (await merges().findOne({ openIds: me, status: 'agreed' }, { projection: { _id: 1 } }));
  if (!doc) throw new HttpError(404, 'This question isn’t open anymore.');
  let result;
  try {
    await client.withSession((session) =>
      session.withTransaction(async () => {
        result = await mergeAccounts(client.db(), session, {
          requestId: doc._id,
          actor: { id: actor.id, name: actor.name ?? null },
        });
      }, TRANSACTION),
    );
  } catch (error) {
    if (error instanceof MergeRefused) throw new HttpError(409, error.message);
    throw error;
  }
  console.log(`Accounts combined (request ${doc._id}):`, result.counts);
  return result;
}

// Account deletion (lib/db/users.js deleteUserAccount): the other account's
// card goes with it, and so does a merge's saved copy for the undo.
export async function deleteUserAccountMerges(userId) {
  const { deletedCount } = await merges().deleteMany({ ids: new ObjectId(userId) });
  return deletedCount;
}
