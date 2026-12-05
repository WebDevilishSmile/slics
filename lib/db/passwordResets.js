import { createHash, randomBytes } from 'node:crypto';
import { ObjectId } from 'mongodb';

import client from '@/lib/db/client';
import { endUserPushSubscriptions } from '@/lib/db/pushSubscriptions';
import { hashPassword, verifyPassword } from '@/lib/password';
import { displayFirstName, displayName } from '@/lib/names';

// Password reset links (docs/archive/PASSWORD-RESET.md), one live row per account in
// `password-resets`:
// `{ userId: ObjectId, tokenHash, via: 'admin' | 'script' | 'email', createdAt,
//    expiresAt: Date, createdBy: { id, name } | null }`.
// `via: 'email'` rows come from "Forgot your password?"
// (app/api/auth/forgot-password).
// The token itself is never stored: only its SHA-256, so a database read
// can't reset anyone's password. The link carries it in the URL fragment
// (`/reset-password#<token>`), which browsers never send to the server.
// A TTL index on `expiresAt` deletes the expired ones.

const resets = () => client.db().collection('password-resets');

// 32 random bytes as base64url: 43 characters.
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export const isResetToken = (token) => typeof token === 'string' && TOKEN_PATTERN.test(token);

export const resetUrl = (origin, token) => `${origin}/reset-password#${token}`;

/**
 * Makes a reset link for `userId`, valid for `ttlMs`, and returns its raw
 * token, which isn't kept anywhere. Any older link for the account stops
 * working. `actor` is the admin's session user, or null.
 */
export async function createPasswordReset(userId, { via, ttlMs, actor = null }) {
  const owner = new ObjectId(userId);
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);

  await resets().deleteMany({ userId: owner });
  await resets().insertOne({
    userId: owner,
    tokenHash: hashToken(token),
    via,
    createdAt: now.toISOString(),
    expiresAt,
    createdBy: actor ? { id: actor.id, name: actor.name ?? null } : null,
  });
  return { token, expiresAt };
}

/**
 * The account "Forgot your password?" was asked about, or null:
 * `{ id, firstName, hasPassword }`. The email is matched ignoring case, like
 * the BMC webhook's. Whether there's a password is worked out in the
 * database, so the hash itself is never read here.
 */
export async function findResetAccount(email) {
  const user = await client
    .db()
    .collection('users')
    .findOne(
      { email },
      {
        projection: {
          firstName: 1,
          name: 1,
          hasPassword: { $eq: [{ $type: '$password' }, 'string'] },
        },
        collation: { locale: 'en', strength: 2 },
      },
    );
  if (!user) return null;
  const firstName =
    (typeof user.firstName === 'string' && displayName(user.firstName.trim())) ||
    displayFirstName(user.name) ||
    null;
  return { id: String(user._id), firstName, hasPassword: user.hasPassword === true };
}

/**
 * Sets a new password from a reset link. The link is used up first, so it
 * works once even if two tabs submit it. The password is changed, and the
 * session version bumped so every device signed in to the account is signed
 * out on its next request (auth.js), and its push devices are deleted
 * (endUserPushSubscriptions). A link that came by email also proves
 * the driver reads that inbox, so it marks the email verified
 * (docs/SECURITY.md #8). Returns `{ ok: true }` or `{ error }` with one
 * message for a wrong, used or expired link: it never says whether the
 * account exists. `password` has already passed `passwordProblem`.
 */
export async function redeemPasswordReset(token, password) {
  const reset = await resets().findOneAndDelete({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  });
  if (!reset) return { error: 'This link has expired or was already used.' };

  const now = new Date();
  const set = { password: await hashPassword(password), passwordChangedAt: now.toISOString() };
  // A Date, as Auth.js's adapter writes it.
  if (reset.via === 'email') set.emailVerified = now;
  const { matchedCount } = await client
    .db()
    .collection('users')
    .updateOne({ _id: reset.userId }, { $set: set, $inc: { sessionVersion: 1 } });
  if (matchedCount === 0) return { error: 'This link has expired or was already used.' };
  await endUserPushSubscriptions(reset.userId);
  return { ok: true };
}

/**
 * Changes a signed-in driver's password on /profile (stage 2). The current
 * password has to match, and the new one has to differ. Then the same update
 * as a reset: every device is signed out, this one included, its push devices
 * are deleted, and any reset
 * link still out for the account stops working. Returns `{ ok: true }` or
 * `{ error }`. `newPassword` has already passed `passwordProblem`.
 */
export async function changePassword(userId, currentPassword, newPassword) {
  const _id = new ObjectId(userId);
  const users = client.db().collection('users');
  const user = await users.findOne({ _id }, { projection: { password: 1 } });
  if (typeof user?.password !== 'string') {
    return { error: 'Your account signs in with Google, so it has no SLICs password.' };
  }
  if (!(await verifyPassword(currentPassword, user.password))) {
    return { error: 'Your current password isn’t right.' };
  }
  if (await verifyPassword(newPassword, user.password)) {
    return { error: 'Choose a password different from your current one.' };
  }

  // Matched on the old hash too, so two changes at once can't both win.
  const { matchedCount } = await users.updateOne(
    { _id, password: user.password },
    {
      $set: { password: await hashPassword(newPassword), passwordChangedAt: new Date().toISOString() },
      $inc: { sessionVersion: 1 },
    },
  );
  if (matchedCount === 0) return { error: 'Your password just changed. Sign in again and retry.' };
  await resets().deleteMany({ userId: _id });
  await endUserPushSubscriptions(_id);
  return { ok: true };
}

// Account deletion: the account's link goes too.
export async function deleteUserPasswordResets(userId) {
  const { deletedCount } = await resets().deleteMany({ userId: new ObjectId(userId) });
  return { deletedPasswordResets: deletedCount };
}
