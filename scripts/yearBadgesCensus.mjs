// How many drivers would get each badge on the year-end card, to set the
// cutoffs in YEAR_BADGES (constants.js) by. Reads only, and prints counts,
// never a name or an email.
//
//   npm run year:badges             # production (MONGODB_URI)
//   npm run year:badges -- --dev    # the dev copy (DEV_MONGODB_URI)
//   npm run year:badges -- --repeat=30   # as if YEAR_CARD.repeatMinutes were 30
//
// It counts the way the card does (lib/db/yearCard.js, lib/db/yearBadges.js),
// for drivers with enough lookups for a card, without the super admin.
import { MongoClient, ObjectId } from 'mongodb';

import { YEAR_BADGES, YEAR_CARD } from '../constants.js';

const DEV = process.argv.slice(2).includes('--dev');
const repeatArg = process.argv.slice(2).find((arg) => arg.startsWith('--repeat='));
const REPEAT_MINUTES = repeatArg ? Number(repeatArg.slice('--repeat='.length)) : YEAR_CARD.repeatMinutes;
if (!(REPEAT_MINUTES >= 0)) throw new Error('--repeat takes a number of minutes, like --repeat=30.');
const REPEAT_MS = REPEAT_MINUTES * 60 * 1000;
const EXPLORER_STEPS = [20, 30, 40, 50, 75, 100];

const from = new Date(YEAR_CARD.from);
const to = new Date(YEAR_CARD.to);
const inYear = { $gte: from.toISOString(), $lt: to.toISOString() };
const idAt = (date) => ObjectId.createFromTime(Math.floor(date.getTime() / 1000));

function target() {
  const uri = DEV ? process.env.DEV_MONGODB_URI : process.env.MONGODB_URI;
  if (!uri) throw new Error(`${DEV ? 'DEV_MONGODB_URI' : 'MONGODB_URI'} is not set.`);
  return uri;
}

const line = (label, value) => console.log(`  ${label.padEnd(34)} ${value}`);
const plus = (map, key, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

// Counts per driver → the ids in the first `places`, as leaders() does
// (lib/yearCard.js), and what the last of them had.
function top(counts, places, min) {
  const enough = [...counts].filter(([, count]) => count >= min).sort((a, b) => b[1] - a[1]);
  const last = enough[places - 1]?.[1] ?? enough.at(-1)?.[1] ?? 0;
  return { ids: enough.filter(([, count]) => count >= last).map(([id]) => id), first: enough[0]?.[1] ?? 0, last };
}

async function main() {
  const client = new MongoClient(target());
  await client.connect();
  const db = client.db();
  console.log(`${DEV ? 'Dev copy' : 'PRODUCTION'} (database "${db.databaseName}"), read only.\n`);

  try {
    const read = (name, query, projection) => db.collection(name).find(query, { projection }).toArray();
    const [admins, views, comments, routes, reports, places] = await Promise.all([
      read('users', { superAdmin: true }, { _id: 1 }),
      db
        .collection('slicViews')
        .find({ viewedAt: { $gte: from, $lt: to } }, { projection: { _id: 0, userId: 1, numSlic: 1, viewedAt: 1 } })
        .sort({ viewedAt: 1 })
        .toArray(),
      read('comments', { _id: { $gte: idAt(from), $lt: idAt(to) }, deleted: { $ne: true } }, { userId: 1, upVotes: 1 }),
      read('route-suggestions', { status: 'approved', decidedAt: inYear }, { userId: 1 }),
      read('slic-reports', { status: 'resolved', closed_at: inYear }, { userId: 1 }),
      read('places', { created_at: inYear }, { createdBy: 1 }),
    ]);
    const unranked = new Set(admins.map(({ _id }) => String(_id)));
    const idOf = (value) => (value && !unranked.has(String(value)) ? String(value) : null);

    const last = new Map();
    const lookups = new Map();
    const slics = new Map();
    for (const { userId, numSlic, viewedAt } of views) {
      const id = idOf(userId);
      if (!id) continue;
      const before = last.get(id);
      const at = viewedAt.getTime();
      if (before && before.numSlic === String(numSlic) && at - before.at < REPEAT_MS) continue;
      last.set(id, { numSlic: String(numSlic), at });
      plus(lookups, id);
      slics.set(id, (slics.get(id) ?? new Set()).add(String(numSlic)));
    }
    const cards = new Set([...lookups].filter(([, count]) => count >= YEAR_CARD.minLookups).map(([id]) => id));

    const tips = new Map();
    const thumbs = new Map();
    for (const { userId, upVotes } of comments) {
      const id = idOf(userId);
      if (!id) continue;
      plus(tips, id);
      plus(thumbs, id, (upVotes ?? []).filter((voter) => String(voter) !== id).length);
    }

    const has = new Map();
    const award = (ids) => {
      const own = [...new Set(ids)].filter((id) => cards.has(id));
      for (const id of own) plus(has, id);
      return own.length;
    };
    const doers = (rows, field) => award(rows.map((row) => idOf(row[field])));

    line('repeat window (minutes)', REPEAT_MINUTES);
    line('lookups counted, all drivers', [...lookups.values()].reduce((sum, count) => sum + count, 0));
    line('drivers with a lookup', lookups.size);
    line(`with a card (${YEAR_CARD.minLookups}+ lookups)`, cards.size);

    console.log('\nPlaces in the top (drivers; most, and what the last place had)');
    for (const [label, counts, count, min] of [
      [`Top ${YEAR_BADGES.topLookups} lookups`, lookups, YEAR_BADGES.topLookups, YEAR_CARD.minLookups],
      [`Top ${YEAR_BADGES.topTips} tips (${YEAR_BADGES.minTips}+)`, tips, YEAR_BADGES.topTips, YEAR_BADGES.minTips],
      [`Most helpful (top ${YEAR_BADGES.topHelpful}, ${YEAR_BADGES.minThumbsUp}+)`, thumbs, YEAR_BADGES.topHelpful, YEAR_BADGES.minThumbsUp],
    ]) {
      const { ids, first, last: end } = top(counts, count, min);
      line(label, `${String(award(ids)).padStart(3)}   ${first} to ${end}`);
    }

    console.log('\nEarned (drivers)');
    line('Pathfinder', String(doers(routes, 'userId')).padStart(3));
    line('Fixer', String(doers(reports, 'userId')).padStart(3));
    line('Scout', String(doers(places, 'createdBy')).padStart(3));
    const explorers = (min) => [...slics].filter(([, seen]) => seen.size >= min).map(([id]) => id);
    line(`Explorer (${YEAR_BADGES.explorerSlics}+ SLICs)`, String(award(explorers(YEAR_BADGES.explorerSlics))).padStart(3));
    line('  if it took', EXPLORER_STEPS.map((min) => `${min}+: ${explorers(min).length}`).join('   '));

    console.log('\nCards');
    line('with a badge', has.size);
    line(`with more than ${YEAR_BADGES.shown} (${YEAR_BADGES.shown} show)`, [...has.values()].filter((count) => count > YEAR_BADGES.shown).length);
    line('with none', cards.size - has.size);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
