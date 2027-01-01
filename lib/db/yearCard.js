import { ObjectId } from 'mongodb';
import { unstable_cache } from 'next/cache';

import { YEAR_CARD } from '@/constants';
import client from '@/lib/db/client';
import { DEFAULT_HUB } from '@/lib/hubScope';
import { countCoffees, summarizeLookups } from '@/lib/yearCard';

// The numbers on a driver's year-end card (home/Banner.jsx): their own rows
// only, read-only, for the year in YEAR_CARD (constants.js). `null` for a
// driver with too few lookups to make a card of.
//   → { lookups, topSlic: { numSlic, times } | null, slics, states,
//       busiestDay, tips, coffees, routes, fixes, places }
// The last three are what the earned badges go by (pickBadges, lib/yearCard.js):
// suggested directions that were approved, reports that ended in a fix, and
// spots added to Places.

const from = new Date(YEAR_CARD.from);
const to = new Date(YEAR_CARD.to);
const idAt = (date) => ObjectId.createFromTime(Math.floor(date.getTime() / 1000));
// Each read in one reply, for the reason in lib/db/yearBadges.js.
const ONE_REPLY = { batchSize: 10_000 };
// For the dates those three collections keep as ISO strings.
const inYear = { $gte: from.toISOString(), $lt: to.toISOString() };

async function readYearCard(userId) {
  const db = client.db();
  const user = new ObjectId(userId);

  // Backed by the { userId, viewedAt } index.
  const views = await db
    .collection('slicViews')
    .find(
      { userId: user, viewedAt: { $gte: from, $lt: to } },
      { projection: { _id: 0, numSlic: 1, viewedAt: 1, hidden: 1 }, ...ONE_REPLY },
    )
    .sort({ viewedAt: 1 })
    .toArray();
  if (views.length < YEAR_CARD.minLookups) return null;

  const [slics, tips, support, routes, fixes, places] = await Promise.all([
    db
      .collection('slics')
      .find({ numSlic: { $in: [...new Set(views.map((view) => String(view.numSlic)))] } }, ONE_REPLY)
      .project({ _id: 0, numSlic: 1, 'address.state': 1 })
      .toArray(),
    // Tips and replies, by the time in `_id` (lib/db/comments.js,
    // countCommentsSince). `comments` keeps the user's id as a string.
    db.collection('comments').countDocuments({
      userId: String(userId),
      _id: { $gte: idAt(from), $lt: idAt(to) },
      deleted: { $ne: true },
    }),
    // One-time coffees only, without BMC's test deliveries.
    db
      .collection('bmc-events')
      .find(
        {
          userId: user,
          type: { $in: ['donation.created', 'donation.refunded'] },
          liveMode: { $ne: false },
          receivedAt: { $gte: from, $lt: to },
        },
        { projection: { _id: 0, type: 1, coffees: 1, amount: 1 } },
      )
      .toArray(),
    db.collection('route-suggestions').countDocuments({ userId: user, status: 'approved', decidedAt: inYear }),
    db.collection('slic-reports').countDocuments({ userId: user, status: 'resolved', closed_at: inYear }),
    // `places` keeps the user's id as a string, like `comments`.
    db.collection('places').countDocuments({ createdBy: String(userId), created_at: inYear }),
  ]);

  const stateOf = new Map(
    slics.map((slic) => [String(slic.numSlic), String(slic.address?.state ?? '').trim().toUpperCase()]),
  );
  const lookups = summarizeLookups(views, {
    stateOf,
    repeatWindowMs: YEAR_CARD.repeatMinutes * 60 * 1000,
    timeZone: DEFAULT_HUB.timeZone,
  });
  return lookups && { ...lookups, tips, coffees: countCoffees(support), routes, fixes, places };
}

// Cached per driver for an hour: /home is the most-opened page, and once the
// year is over its numbers don't change. Change the key with what's returned,
// or a card cached before a deploy comes back in its old shape. `repeatMinutes`
// is in it so changing that shows at once.
export const getYearCard = unstable_cache(
  readYearCard,
  ['year-card', 'badges', String(YEAR_CARD.year), `repeat-${YEAR_CARD.repeatMinutes}`],
  { revalidate: 3600 },
);
