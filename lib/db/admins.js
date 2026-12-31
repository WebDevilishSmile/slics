import { ObjectId } from 'mongodb';

import { STAFF_ROLES } from '@/constants';
import client from '@/lib/db/client';
import { getAdminActions, recordAdminAction } from '@/lib/db/adminAudit';
import { fillBetpaHomeBase } from '@/lib/db/homeBase';
import { formatBidDay } from '@/lib/bidDay';
import { formatWeekEnding } from '@/lib/onCallSheet';
import { displayName } from '@/lib/names';

// The super admin's Admins page: who the staff are (admins and dispatch,
// docs/archive/STAFF-ROLES.md), what they've done, and changing anyone's role. A super
// admin's own row is never changed from the app (scripts/setSuperAdmin.mjs is
// the only way), and nobody changes their own role, so the last super admin
// can't lock themselves out.

const ROLES = ['user', ...STAFF_ROLES];
// Which way a change goes: up from user to dispatch to admin is a promotion.
const RANK = { user: 0, dispatch: 1, admin: 2 };

const iso = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

// Sets an account's role: 'user', 'dispatch' or 'admin'. → { user } with the
// updated row (no password), or { error, status }. A promotion (to dispatch
// from user, to admin from either) leaves a welcome note for them on /home
// (`roleNotice`, staff/WelcomeCard.jsx); any other change takes a waiting one
// away.
export async function setUserRole(targetId, role, actor) {
  if (!ROLES.includes(role)) return { error: 'Unknown role', status: 400 };
  if (!ObjectId.isValid(targetId)) return { error: 'Invalid user id', status: 400 };
  if (String(targetId) === String(actor?.id)) {
    return { error: "You can't change your own role", status: 403 };
  }

  const users = client.db().collection('users');
  const _id = new ObjectId(targetId);
  const target = await users.findOne({ _id }, { projection: { password: 0 } });
  if (!target) return { error: 'User not found', status: 404 };
  if (target.superAdmin === true) {
    return { error: "A super admin's role can't be changed here", status: 403 };
  }

  const from = target.role || 'user';
  const to = role;
  if (from === to) return { user: target };

  await recordAdminAction({
    actor,
    action: 'role.changed',
    targetType: 'user',
    targetId,
    targetName: target.name,
    from,
    to,
  });
  const promoted = RANK[to] > (RANK[from] ?? 0);
  const user = await users.findOneAndUpdate(
    { _id },
    promoted
      ? { $set: { role: to, roleNotice: { role: to, at: new Date() } } }
      : { $set: { role: to }, $unset: { roleNotice: '' } },
    { returnDocument: 'after', projection: { password: 0 } },
  );
  if (!user) return { error: 'User not found', status: 404 };
  // Staff are BETPA's (MULTI-HUB.md "Home base"); a demotion leaves it.
  if (STAFF_ROLES.includes(to)) await fillBetpaHomeBase(_id, 'staff');
  return { user };
}

const slicHistoryText = (row) => {
  if (row.action === 'created') return `Added SLIC ${row.numSlic}`;
  if (row.action === 'deleted') return `Deleted SLIC ${row.numSlic}`;
  return `Edited SLIC ${row.numSlic}${row.changes?.length ? ` (${row.changes.map((c) => c.field).join(', ')})` : ''}`;
};

// Everything a staff member has done that the app records, newest first. Only some
// of it has an author: SLIC history, cover jobs, gyms, cover-week refreshes and
// (since the Admins page) `admin_audit`. Comment deletions and driver-roster
// edits still record nobody (SECURITY.md #17).
async function adminActivity(db, id) {
  const [history, historyCount, weeks, jobEdits, gyms, picks, audit] = await Promise.all([
    db
      .collection('slic_history')
      .find({ 'user.id': id }, { projection: { action: 1, numSlic: 1, changes: 1, timestamp: 1 } })
      .sort({ timestamp: -1 })
      .limit(20)
      .toArray(),
    db.collection('slic_history').countDocuments({ 'user.id': id }),
    // Cover jobs come in a week at a time, so one line per week.
    db
      .collection('cover-bid-jobs')
      .aggregate([
        { $match: { 'createdBy.id': id } },
        { $group: { _id: '$weekEnding', count: { $sum: 1 }, at: { $max: '$created_at' } } },
        { $sort: { at: -1 } },
      ])
      .toArray(),
    db
      .collection('cover-bid-jobs')
      .find({ 'updatedBy.id': id }, { projection: { jobNumber: 1, weekEnding: 1, updated_at: 1 } })
      .sort({ updated_at: -1 })
      .limit(20)
      .toArray(),
    db
      .collection('gyms')
      .find(
        { $or: [{ 'createdBy.id': id }, { 'updatedBy.id': id }] },
        { projection: { name: 1, createdBy: 1, created_at: 1, updatedBy: 1, updated_at: 1 } },
      )
      .toArray(),
    db
      .collection('cover-bid-picks')
      .find({ 'refreshedBy.id': id }, { projection: { weekEnding: 1, refreshed_at: 1 } })
      .toArray(),
    getAdminActions(id),
  ]);

  const items = [
    ...history.map((row) => ({ at: iso(row.timestamp), text: slicHistoryText(row) })),
    ...weeks.map((week) => ({
      at: iso(week.at),
      text: `Saved ${week.count} cover job${week.count === 1 ? '' : 's'} for the week ending ${week._id}`,
    })),
    ...jobEdits.map((job) => ({
      at: iso(job.updated_at),
      text: `Edited cover job${job.jobNumber ? ` ${job.jobNumber}` : ''} (week ending ${job.weekEnding})`,
    })),
    ...gyms.flatMap((gym) => [
      ...(gym.createdBy?.id === id ? [{ at: iso(gym.created_at), text: `Added gym ${gym.name}` }] : []),
      ...(gym.updatedBy?.id === id ? [{ at: iso(gym.updated_at), text: `Edited gym ${gym.name}` }] : []),
    ]),
    ...picks.map((week) => ({
      at: iso(week.refreshed_at),
      text: `Last refreshed the cover week ending ${week.weekEnding}`,
    })),
    ...audit.rows.map((row) => ({ at: iso(row.at), text: auditText(row) })),
  ]
    .filter((item) => item.at)
    .sort((a, b) => b.at.localeCompare(a.at));

  const gymCount = gyms.reduce(
    (sum, gym) => sum + (gym.createdBy?.id === id) + (gym.updatedBy?.id === id),
    0,
  );

  return {
    counts: {
      slicEdits: historyCount,
      coverJobs: weeks.reduce((sum, week) => sum + week.count, 0) + jobEdits.length,
      gyms: gymCount,
      coverRefreshes: picks.length,
      adminActions: audit.count,
    },
    lastActiveAt: items[0]?.at ?? null,
    recent: items.slice(0, 15),
  };
}

// One `admin_audit` row as a sentence, for an admin's recent activity here and
// the super admin's activity feed (lib/db/activity.js).
export function auditText(row) {
  const who = row.targetName || 'a user';
  switch (row.action) {
    // Before dispatch (2026-10-16) a role change was one of these two.
    case 'role.granted':
      return `Made ${who} an admin`;
    case 'role.revoked':
      return `Removed ${who} as an admin`;
    case 'role.changed': {
      const as = { admin: 'an admin', dispatch: 'a dispatcher' };
      if (row.to === 'user') return `Removed ${who} as ${as[row.from] ?? row.from}`;
      return `Made ${who} ${as[row.to] ?? row.to}`;
    }
    case 'roleArea.changed':
      return `Turned ${row.to} ${row.targetName || row.targetId}`;
    case 'membership.granted':
      return `Turned membership on for ${who}`;
    case 'membership.revoked':
      return `Turned membership off for ${who}`;
    case 'support.linked':
      return `Linked Buy Me a Coffee support to ${who}`;
    case 'driver.verified':
      return row.from
        ? `Changed ${who}'s driver name to ${row.to}`
        : `Verified ${who} as driver ${row.to}`;
    case 'driver.unverified':
      return `Removed ${who}'s driver verification`;
    case 'driverClaim.rejected':
      return `Turned down ${who}'s driver claim`;
    case 'password.resetLinkCreated':
      return `Made a password reset link for ${who}`;
    case 'push.composed':
      return `Sent a notification to ${row.targetName || 'admins'}: "${row.to}"`;
    case 'email.sent':
      return `${row.failed ? 'Tried to email' : 'Emailed'} ${row.targetName || 'someone'}: "${row.to}"`;
    case 'push.failuresCleared':
      return `Cleared ${row.to ?? 'the'} push failure${row.to === '1' ? '' : 's'}`;
    case 'push.failuresClearUndone':
      return 'Undid clearing push failures';
    case 'report.deleted':
      return `Deleted a SLIC report (${row.from})`;
    case 'feature.changed':
      return `Changed ${row.targetName || row.targetId}: ${row.from} → ${row.to}`;
    case 'coverBidDay.set':
      return `Moved W/E ${formatWeekEnding(row.targetId)}'s bid day to ${formatBidDay(row.to)}`;
    case 'coverBidDay.reset':
      return `Moved W/E ${formatWeekEnding(row.targetId)}'s bid day back to ${formatBidDay(row.to)}`;
    // A home building (docs/MULTI-HUB.md "Home base", step 4).
    case 'user.homeBase':
      return `Set ${who}'s home building to ${row.to}`;
    case 'user.homeBaseRequestApproved':
      return `Approved ${who}'s home building change to ${row.to}`;
    case 'user.homeBaseRequestDeclined':
      return `Declined ${who}'s home building change to ${row.to}`;
    case 'homeBuilding.added':
      return `Added ${row.targetName} to All Hubs`;
    case 'homeBuilding.merged':
      return `Pointed ${row.from} at ${row.to}`;
    case 'homeBuilding.dismissed':
      return `Cleared ${row.targetName}: not a hub`;
    case 'homeBase.backfilled':
      return 'Filled in BETPA as the home building of staff and verified drivers';
    case 'homeBase.backfillUndone':
      return 'Took back the BETPA home buildings a run filled in';
    // Possible duplicate accounts (docs/ACCOUNT-MERGE.md).
    case 'accountMerge.asked':
      return `Asked whether ${who} has two accounts`;
    case 'accountMerge.done':
      return 'Combined their two accounts';
    case 'accountMerge.lockedOutDeclined':
      return `Declined a locked-out driver's request about ${who}`;
    case 'accountMerge.deletionScheduled':
      return `Scheduled ${who}'s account for deletion (locked out)`;
    case 'accountMerge.deletionCancelled':
      return `Cancelled deleting ${who}'s account`;
    case 'accountMerge.undone':
      return `Undid combining ${who}'s two accounts`;
    case 'accountMerge.dismissed':
      return `Marked ${who} and a similar name as two people`;
    case 'accountMerge.cleared':
      return row.from === 'asked' || row.from === 'agreed'
        ? `Cancelled the question about ${who}'s two accounts`
        : `Put ${who} back in Possible duplicates`;
    default:
      return `${row.action} (${who})`;
  }
}

// → { admins, candidates }: every staff member (admins and dispatch) with
// their role and activity, and everyone else (name and email) for the "add"
// picker. Super-admin-only data.
export async function getAdminOverview() {
  const db = client.db();
  const users = db.collection('users');

  const [admins, candidates] = await Promise.all([
    users
      .find(
        { role: { $in: STAFF_ROLES } },
        { projection: { name: 1, email: 1, image: 1, role: 1, superAdmin: 1, created_at: 1 } },
      )
      .sort({ name: 1 })
      .toArray(),
    users
      .find({ role: { $nin: STAFF_ROLES } }, { projection: { name: 1, email: 1 } })
      .sort({ name: 1 })
      .toArray(),
  ]);

  const rows = await Promise.all(
    admins.map(async (admin) => {
      const id = String(admin._id);
      const [activity, lookups, lastLookup] = await Promise.all([
        adminActivity(db, id),
        db.collection('slicViews').countDocuments({ userId: admin._id }),
        db
          .collection('slicViews')
          .find({ userId: admin._id }, { projection: { viewedAt: 1 } })
          .sort({ viewedAt: -1 })
          .limit(1)
          .next(),
      ]);
      return {
        _id: id,
        name: displayName(admin.name ?? ''),
        email: admin.email ?? '',
        image: admin.image ?? null,
        role: admin.role,
        superAdmin: admin.superAdmin === true,
        joinedAt: iso(admin.created_at),
        lookups,
        lastLookupAt: iso(lastLookup?.viewedAt),
        ...activity,
      };
    }),
  );

  // Super admins first, then admins, then dispatch, each by name.
  const rank = (row) => (row.superAdmin ? 0 : row.role === 'admin' ? 1 : 2);
  rows.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));

  return {
    admins: rows,
    candidates: candidates.map((user) => ({
      _id: String(user._id),
      name: displayName(user.name ?? ''),
      email: user.email ?? '',
    })),
  };
}
