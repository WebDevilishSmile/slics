import { ObjectId } from 'mongodb';
import { unstable_cache } from 'next/cache';

import { YEAR_BADGES, YEAR_CARD } from '@/constants';
import client from '@/lib/db/client';
import { leaders, withoutRepeats } from '@/lib/yearCard';

// Who's in the top for the year-end card's ranked badges (YEAR_BADGES in
// constants.js): the most lookups, the most tips, the most thumbs-ups on them.
// Read-only, and one read for the whole app. The lists stay on the server: a
// driver's card says only that they're on one (lib/driverYearCard.js), never
// who else is, or anyone's numbers. The super admin isn't ranked.

const from = new Date(YEAR_CARD.from);
const to = new Date(YEAR_CARD.to);
const idAt = (date) => ObjectId.createFromTime(Math.floor(date.getTime() / 1000));
const BATCH = 25;
// Each read comes back in one reply. Vercel can pause the function in the middle
// of a background cache refresh, and Mongo drops a half-read cursor after 10
// minutes: the refresh then died with "cursor id … not found" and the old list
// stayed (2026-12-31). The driver retries a whole read by itself, never the
// rest of one. 25 drivers' rows for a year were 9,264.
const ONE_REPLY = { batchSize: 50_000 };

// Counted as each driver's own card counts them, without repeats, which takes
// their rows. Raw counts, which can only be higher, say whose rows are worth
// reading: most first, until nobody left could still make the top.
async function mostLookups(db, unranked) {
  const views = db.collection('slicViews');
  const raw = (
    await views
      .aggregate(
        [
          { $match: { viewedAt: { $gte: from, $lt: to } } },
          { $group: { _id: '$userId', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ],
        ONE_REPLY,
      )
      .toArray()
  ).filter(({ _id }) => _id && !unranked.has(String(_id)));

  const counts = [];
  for (let i = 0; i < raw.length; i += BATCH) {
    const lastPlace = counts.map(([, count]) => count).sort((a, b) => b - a)[YEAR_BADGES.topLookups - 1] ?? 0;
    if (raw[i].count < lastPlace) break;
    const rows = await views
      .find(
        { userId: { $in: raw.slice(i, i + BATCH).map(({ _id }) => _id) }, viewedAt: { $gte: from, $lt: to } },
        { projection: { _id: 0, userId: 1, numSlic: 1, viewedAt: 1 }, ...ONE_REPLY },
      )
      .sort({ viewedAt: 1 })
      .toArray();
    const byDriver = new Map();
    for (const row of rows) {
      const userId = String(row.userId);
      if (!byDriver.has(userId)) byDriver.set(userId, []);
      byDriver.get(userId).push(row);
    }
    for (const [userId, own] of byDriver) {
      counts.push([userId, withoutRepeats(own, YEAR_CARD.repeatMinutes * 60 * 1000).length]);
    }
  }
  return leaders(counts, { places: YEAR_BADGES.topLookups, min: YEAR_CARD.minLookups });
}

// Tips and replies, dated by `_id`, as on the card. Your own thumbs-up on your
// own tip doesn't count.
async function mostTips(db, unranked) {
  const comments = await db
    .collection('comments')
    .find(
      { _id: { $gte: idAt(from), $lt: idAt(to) }, deleted: { $ne: true } },
      { projection: { _id: 0, userId: 1, upVotes: 1 }, ...ONE_REPLY },
    )
    .toArray();

  const tips = new Map();
  const thumbs = new Map();
  for (const { userId, upVotes } of comments) {
    const author = String(userId ?? '');
    if (!author || unranked.has(author)) continue;
    tips.set(author, (tips.get(author) ?? 0) + 1);
    const others = (upVotes ?? []).filter((voter) => String(voter) !== author).length;
    thumbs.set(author, (thumbs.get(author) ?? 0) + others);
  }
  return {
    topTips: leaders([...tips], { places: YEAR_BADGES.topTips, min: YEAR_BADGES.minTips }),
    topHelpful: leaders([...thumbs], { places: YEAR_BADGES.topHelpful, min: YEAR_BADGES.minThumbsUp }),
  };
}

async function readYearLeaders() {
  const db = client.db();
  const admins = await db.collection('users').find({ superAdmin: true }, { projection: { _id: 1 } }).toArray();
  const unranked = new Set(admins.map(({ _id }) => String(_id)));
  const [topLookups, tips] = await Promise.all([mostLookups(db, unranked), mostTips(db, unranked)]);
  return { topLookups, ...tips };
}

// → { topLookups, topTips, topHelpful }, each a list of user ids. Cached for an
// hour for everyone, like the cards.
export const getYearLeaders = unstable_cache(
  readYearLeaders,
  ['year-leaders', String(YEAR_CARD.year), `repeat-${YEAR_CARD.repeatMinutes}`],
  { revalidate: 3600 },
);
