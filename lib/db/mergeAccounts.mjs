import { ObjectId } from 'mongodb';

// Combining two accounts and undoing it (docs/ACCOUNT-MERGE.md stages 2 and
// 3). The app merges through lib/db/accountMerges.js and the undo runs from
// scripts/unmergeAccounts.mjs, so this imports nothing of the app's. Both run
// inside the caller's transaction, one command at a time (a transaction can't
// run two at once), and may be called again if it retries: nothing here
// outlives a call.
//
// Keep MOVES in step with deleteUserAccount (lib/db/users.js): a new
// collection that holds a user's id belongs in both.

export const UNDO_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// What moves from one account to the other: collection, field, and whether
// the id is stored as an ObjectId or a string.
const MOVES = [
  ['accounts', 'userId', 'oid'],
  ['comments', 'userId', 'string'],
  ['placeComments', 'userId', 'string'],
  ['gymComments', 'userId', 'string'],
  ['places', 'createdBy', 'string'],
  ['places', 'updatedBy', 'string'],
  ['slicViews', 'userId', 'oid'],
  ['bmc-events', 'userId', 'oid'],
  ['slic-reports', 'userId', 'oid'],
  ['route-suggestions', 'userId', 'oid'],
  ['cover-reports', 'userId', 'oid'],
  ['driver-claims', 'userId', 'oid'],
  ['cover-disputes', 'userId', 'oid'],
  ['cover-preferences', 'userId', 'oid'],
];
const VOTED = ['comments', 'placeComments'];
// Per device or per sign-in: gone with the account, and not worth restoring.
const DROPPED = ['push-subscriptions', 'password-resets', 'email-confirmations', 'cover-notices', 'sessions'];
// Taken from the merged account only where the kept one has none.
const FILL_IN = ['phone', 'image', 'homeBase', 'driver'];

/** A merge or an undo that must not happen, with a message to show. */
export class MergeRefused extends Error {}

const typed = (id, type) => (type === 'oid' ? id : String(id));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const lower = (email) => String(email ?? '').trim().toLowerCase();

async function isConfirmed(db, session, user) {
  if (user.emailVerified) return true;
  return Boolean(
    await db.collection('accounts').findOne({ userId: user._id, provider: 'google' }, { session, projection: { _id: 1 } }),
  );
}

/**
 * Combines the two accounts of an `agreed` request: everything of `mergeId`
 * moves to `keepId` and its row is deleted, which signs it out everywhere.
 * What's needed to undo it is saved on the request for UNDO_DAYS (a TTL).
 * `actor` is the signed-in driver, `{ id, name }`.
 * → { keepEmail, mergedEmail, mergedConfirmed, google, counts }
 */
export async function mergeAccounts(db, session, { requestId, actor }) {
  const requests = db.collection('account-merges');
  const users = db.collection('users');
  const now = new Date();

  // Taken first, so two taps can't both go on: the second conflicts here.
  const request = await requests.findOneAndUpdate(
    { _id: requestId, status: 'agreed', 'answers.keep': 'yes', 'answers.merge': 'yes' },
    { $set: { status: 'merged', mergedAt: now, updatedAt: now }, $unset: { openIds: '' } },
    { session, returnDocument: 'before' },
  );
  if (!request) throw new MergeRefused('This question isn’t open anymore.');
  const { keepId, mergeId } = request;

  const keep = await users.findOne({ _id: keepId }, { session });
  const merged = await users.findOne({ _id: mergeId }, { session });
  if (!keep || !merged) throw new MergeRefused('One of these accounts is gone.');
  if ([keep, merged].some((user) => user.superAdmin === true || (user.role || 'user') !== 'user')) {
    throw new MergeRefused('An admin’s or dispatcher’s account can’t be combined.');
  }
  if (keep.driver?.key && merged.driver?.key) {
    throw new MergeRefused('These accounts are verified as two different drivers.');
  }
  if (!(await isConfirmed(db, session, keep))) {
    throw new MergeRefused(`Confirm ${keep.email} first.`);
  }
  const mergedConfirmed = await isConfirmed(db, session, merged);

  const undo = { moved: [], removed: [], votes: [] };
  const counts = {};
  const remove = async (name, filter) => {
    const docs = await db.collection(name).find(filter, { session }).toArray();
    if (docs.length === 0) return;
    await db.collection(name).deleteMany({ _id: { $in: docs.map((doc) => doc._id) } }, { session });
    undo.removed.push({ collection: name, docs });
  };

  // Where an account can only have one, the kept account's stays.
  const keptWeeks = await db
    .collection('cover-preferences')
    .find({ userId: keepId }, { session, projection: { weekEnding: 1 } })
    .toArray();
  await remove('cover-preferences', { userId: mergeId, weekEnding: { $in: keptWeeks.map((list) => list.weekEnding) } });
  if (await db.collection('cover-disputes').findOne({ userId: keepId, status: 'open' }, { session })) {
    await remove('cover-disputes', { userId: mergeId, status: 'open' });
  }
  // A waiting claim holds an employee ID, so one that's dropped isn't saved
  // for the undo: the driver asks again. A verified account needs none.
  const claims = db.collection('driver-claims');
  if (keep.driver?.key || merged.driver?.key) {
    await claims.deleteMany({ userId: { $in: [keepId, mergeId] }, status: 'pending' }, { session });
  } else if (await claims.findOne({ userId: keepId, status: 'pending' }, { session, projection: { _id: 1 } })) {
    await claims.deleteMany({ userId: mergeId, status: 'pending' }, { session });
  }

  for (const [name, field, type] of MOVES) {
    const rows = await db
      .collection(name)
      .find({ [field]: typed(mergeId, type) }, { session, projection: { _id: 1 } })
      .toArray();
    if (rows.length === 0) continue;
    const ids = rows.map((row) => row._id);
    await db.collection(name).updateMany({ _id: { $in: ids } }, { $set: { [field]: typed(keepId, type) } }, { session });
    undo.moved.push({ collection: name, field, ids });
    counts[`${name}.${field}`] = ids.length;
  }

  // One vote per person: where both voted, the kept account's stays.
  const [keepVoter, mergedVoter] = [String(keepId), String(mergeId)];
  for (const name of VOTED) {
    const rows = await db
      .collection(name)
      .find({ $or: [{ upVotes: mergedVoter }, { downVotes: mergedVoter }] }, { session, projection: { upVotes: 1, downVotes: 1 } })
      .toArray();
    for (const row of rows) {
      const up = row.upVotes ?? [];
      const down = row.downVotes ?? [];
      const moves = !up.includes(keepVoter) && !down.includes(keepVoter);
      const change = (votes) =>
        moves ? votes.map((id) => (id === mergedVoter ? keepVoter : id)) : votes.filter((id) => id !== mergedVoter);
      await db
        .collection(name)
        .updateOne({ _id: row._id }, { $set: { upVotes: change(up), downVotes: change(down) } }, { session });
      undo.votes.push({ collection: name, id: row._id, field: up.includes(mergedVoter) ? 'upVotes' : 'downVotes', moved: moves });
    }
    if (rows.length > 0) counts[`${name}.votes`] = rows.length;
  }

  for (const name of DROPPED) await db.collection(name).deleteMany({ userId: mergeId }, { session });
  // Any other question or dismissal about the account that's going.
  await requests.deleteMany({ ids: mergeId, _id: { $ne: requestId } }, { session });

  // The row goes before the kept one takes its driver: `driver.key` is unique.
  await users.deleteOne({ _id: mergeId }, { session });
  const set = {};
  for (const field of FILL_IN) if (!keep[field] && merged[field]) set[field] = merged[field];
  if (merged.bmcMember === true && keep.bmcMember !== true) set.bmcMember = true;
  // The old address, so it can't start a third account. Only one that was
  // confirmed: nobody has shown another is theirs.
  const known = new Set([lower(keep.email), ...(keep.otherEmails ?? [])]);
  const otherEmails = [...(mergedConfirmed ? [lower(merged.email)] : []), ...(merged.otherEmails ?? [])].filter(
    (email) => email && !known.has(email),
  );
  if (otherEmails.length > 0) set.otherEmails = [...(keep.otherEmails ?? []), ...otherEmails];
  if (Object.keys(set).length > 0) await users.updateOne({ _id: keepId }, { $set: set }, { session });

  // Never the password, not even its hash: only that there was one.
  const { password, ...user } = merged;
  undo.user = user;
  undo.hadPassword = typeof password === 'string';
  undo.kept = Object.entries(set).map(([field, after]) => ({ field, after, before: keep[field] ?? null, had: field in keep }));
  undo.otherEmails = otherEmails;
  await requests.updateOne(
    { _id: requestId },
    { $set: { undo, counts, undoUntil: new Date(now.getTime() + UNDO_DAYS * DAY_MS) } },
    { session },
  );
  await db.collection('admin_audit').insertOne(
    {
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? null,
      action: 'accountMerge.done',
      targetType: 'user',
      targetId: String(keepId),
      targetName: actor?.name ?? null,
      from: null,
      to: null,
      result: counts,
      at: now,
    },
    { session },
  );

  const google = await db
    .collection('accounts')
    .findOne({ userId: keepId, provider: 'google' }, { session, projection: { _id: 1 } });
  return { keepEmail: keep.email, mergedEmail: merged.email, mergedConfirmed, google: Boolean(google), counts };
}

/**
 * Takes a merge apart: the merged account comes back under its old id with
 * what it had, and the kept one gets its old values back where they haven't
 * changed since. Tips and lookups added after the merge stay on the kept one.
 * The restored account has no usable password (`''`, which no sign-in
 * matches), so it needs a reset link or Google.
 * → { email, hadPassword, counts, notes: [string] }
 */
export async function unmergeAccounts(db, session, { requestId, actorName }) {
  const requests = db.collection('account-merges');
  const users = db.collection('users');
  const now = new Date();
  const request = await requests.findOne({ _id: requestId, status: 'merged' }, { session });
  if (!request?.undo) throw new MergeRefused('No merge with that id, or its 30 days are up.');
  const { keepId, mergeId, undo } = request;
  const notes = [];
  const counts = {};

  const keep = await users.findOne({ _id: keepId }, { session });
  if (!keep) throw new MergeRefused('The kept account is gone.');
  if (await users.findOne({ _id: { $ne: keepId }, email: undo.user.email }, { session, projection: { _id: 1 } })) {
    throw new MergeRefused('Another account uses the old address now.');
  }

  // The kept account first, so it lets go of the driver link.
  const set = {};
  const unset = {};
  for (const { field, after, before, had } of undo.kept) {
    if (field === 'otherEmails') continue;
    if (!same(keep[field], after)) {
      notes.push(`${field} changed on the kept account since, so it was left as it is.`);
    } else if (had) set[field] = before;
    else unset[field] = '';
  }
  if (undo.otherEmails.length > 0) {
    const left = (keep.otherEmails ?? []).filter((email) => !undo.otherEmails.includes(email));
    if (left.length > 0) set.otherEmails = left;
    else unset.otherEmails = '';
  }
  if (Object.keys(set).length > 0 || Object.keys(unset).length > 0) {
    await users.updateOne(
      { _id: keepId },
      { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) },
      { session },
    );
  }

  const user = { ...undo.user };
  if (user.driver?.key && (await users.findOne({ 'driver.key': user.driver.key }, { session, projection: { _id: 1 } }))) {
    delete user.driver;
    notes.push('Its driver name is linked to another account now, so it came back unverified.');
  }
  await users.insertOne(
    {
      ...user,
      // A session from before the merge must not come back to life.
      sessionVersion: (user.sessionVersion ?? 0) + 1,
      ...(undo.hadPassword ? { password: '' } : {}),
    },
    { session },
  );

  for (const { collection, field, ids } of undo.moved) {
    const type = MOVES.find(([name, moved]) => name === collection && moved === field)[2];
    // Only rows still the kept account's: one deleted or changed since stays so.
    const { modifiedCount } = await db
      .collection(collection)
      .updateMany({ _id: { $in: ids }, [field]: typed(keepId, type) }, { $set: { [field]: typed(mergeId, type) } }, { session });
    counts[`${collection}.${field}`] = modifiedCount;
  }
  // The old address's Google sign-in, first used after the merge.
  await db
    .collection('accounts')
    .updateMany({ userId: keepId, viaOtherEmail: { $in: undo.otherEmails } }, { $set: { userId: mergeId } }, { session });
  for (const { collection, docs } of undo.removed) {
    await db.collection(collection).insertMany(docs, { session });
    counts[`${collection}.restored`] = docs.length;
  }

  const [keepVoter, mergedVoter] = [String(keepId), String(mergeId)];
  for (const { collection, id, field, moved } of undo.votes) {
    const row = await db.collection(collection).findOne({ _id: id }, { session, projection: { upVotes: 1, downVotes: 1 } });
    // Gone, or the driver took the moved vote back or switched it since.
    if (!row || (moved && !(row[field] ?? []).includes(keepVoter))) continue;
    const votes = row[field] ?? [];
    await db
      .collection(collection)
      .updateOne(
        { _id: id },
        { $set: { [field]: moved ? votes.map((voter) => (voter === keepVoter ? mergedVoter : voter)) : [...votes, mergedVoter] } },
        { session },
      );
  }

  await requests.updateOne(
    { _id: requestId },
    { $set: { status: 'undone', undoneAt: now, updatedAt: now }, $unset: { undo: '', undoUntil: '' } },
    { session },
  );
  await db.collection('admin_audit').insertOne(
    {
      actorId: null,
      actorName,
      action: 'accountMerge.undone',
      targetType: 'user',
      targetId: String(keepId),
      targetName: keep.name ?? null,
      from: null,
      to: null,
      result: counts,
      at: now,
    },
    { session },
  );
  return { email: user.email, hadPassword: undo.hadPassword, counts, notes };
}

export const TRANSACTION = { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } };
export const isRequestId = (value) => typeof value === 'string' && ObjectId.isValid(value);
