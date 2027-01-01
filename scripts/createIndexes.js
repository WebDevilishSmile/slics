// Creates the indexes in lib/db/indexSpecs.mjs. Safe to re-run: one that exists
// already is left alone.
//
//   npm run db:indexes -- --dry-run   reports only: what's missing, and any
//                                     duplicates that would stop a unique one
//   npm run db:indexes
//   npm run db:indexes -- --undo      puts the plain indexes back in place of
//                                     the unique ones that replaced them
//   add --dev for the dev copy (DEV_MONGODB_URI, docs/DEV-DATABASE.md)
//
// A unique index that replaces a plain one on the same field (it has a `name`
// in the list) is built first, and the plain one is dropped only then. So a
// duplicate stops the build with nothing changed, and there's never a moment
// without an index (docs/SECURITY.md #15).
const { MongoClient } = require('mongodb');

const DRY_RUN = process.argv.includes('--dry-run');
const UNDO = process.argv.includes('--undo');
const DEV = process.argv.includes('--dev');

const sameKey = (a, b) => JSON.stringify(Object.entries(a)) === JSON.stringify(Object.entries(b));
const fields = (spec) => Object.keys(spec).join(', ');
const isPlain = (index) =>
  !index.unique && !index.sparse && !index.partialFilterExpression && index.expireAfterSeconds === undefined;
// A unique index with a name of its own took over from a plain one.
const replacesPlain = ({ options }) => Boolean(options?.unique && options?.name);

async function liveIndexes(db, collection) {
  try {
    return await db.collection(collection).indexes();
  } catch (error) {
    // A collection that doesn't exist yet has no indexes.
    if (error?.codeName === 'NamespaceNotFound') return [];
    throw error;
  }
}

// How many values are on more than one row. A count only: a value can be an
// email address.
async function countDuplicates(db, { collection, spec, options }) {
  const _id = Object.fromEntries(Object.keys(spec).map((field, i) => [`f${i}`, { $ifNull: [`$${field}`, null] }]));
  const [found] = await db
    .collection(collection)
    .aggregate([
      { $match: options.partialFilterExpression ?? {} },
      { $group: { _id, rows: { $sum: 1 } } },
      { $match: { rows: { $gt: 1 } } },
      { $count: 'values' },
    ])
    .toArray();
  return found?.values ?? 0;
}

async function create(db, index) {
  const { collection, spec, options } = index;
  const live = await liveIndexes(db, collection);
  const exists = live.some(
    (one) => sameKey(one.key, spec) && Boolean(one.unique) === Boolean(options?.unique),
  );
  const replaced = replacesPlain(index) ? live.find((one) => sameKey(one.key, spec) && isPlain(one)) : null;
  const label = `${collection} (${fields(spec)})${options?.unique ? ' unique' : ''}`;

  if (DRY_RUN) {
    if (exists && !replaced) return 'there';
    const duplicates = !exists && options?.unique ? await countDuplicates(db, index) : 0;
    if (duplicates > 0) console.log(`BLOCKED  ${label}: ${duplicates} duplicated value${duplicates === 1 ? '' : 's'}`);
    else if (!exists) console.log(`Would create  ${label}`);
    if (replaced && duplicates === 0) console.log(`Would drop    ${collection} "${replaced.name}", which it replaces`);
    return duplicates > 0 ? 'blocked' : 'missing';
  }

  // Run even when it exists: a no-op then, and an error if its options differ.
  const name = await db.collection(collection).createIndex(spec, options);
  if (!exists) console.log(`Created  ${label} "${name}"`);
  if (replaced) {
    await db.collection(collection).dropIndex(replaced.name);
    console.log(`Dropped  ${collection} "${replaced.name}", which it replaces`);
  }
  return exists ? 'there' : 'created';
}

async function undo(db, { collection, spec, options }) {
  const live = await liveIndexes(db, collection);
  if (!live.some((one) => one.name === options.name)) return 'there';
  if (DRY_RUN) {
    console.log(`Would put back a plain index on ${collection} (${fields(spec)}) and drop "${options.name}"`);
    return 'missing';
  }
  const name = await db.collection(collection).createIndex(spec);
  await db.collection(collection).dropIndex(options.name);
  console.log(`Put back ${collection} "${name}" and dropped "${options.name}"`);
  return 'created';
}

async function main() {
  const variable = DEV ? 'DEV_MONGODB_URI' : 'MONGODB_URI';
  if (!process.env[variable]) {
    throw new Error(`Invalid/Missing environment variable: "${variable}"`);
  }

  const client = new MongoClient(process.env[variable]);

  try {
    await client.connect();
    const db = client.db();
    if (DEV && !db.databaseName.includes('dev')) {
      throw new Error(`DEV_MONGODB_URI names "${db.databaseName}", which isn't a dev database.`);
    }
    console.log(`${DRY_RUN ? 'Dry run on' : 'On'} "${db.databaseName}"${UNDO ? ', undoing' : ''}`);

    // The list lives in lib/db/indexSpecs.mjs, shared with the health page.
    const { INDEXES } = await import('../lib/db/indexSpecs.mjs');
    const indexes = UNDO ? INDEXES.filter(replacesPlain) : INDEXES;

    const counts = {};
    for (const index of indexes) {
      const outcome = UNDO ? await undo(db, index) : await create(db, index);
      counts[outcome] = (counts[outcome] ?? 0) + 1;
    }
    console.log(
      `${indexes.length} listed: ${Object.entries(counts).map(([outcome, count]) => `${count} ${outcome}`).join(', ')}`,
    );
    if (counts.blocked) process.exitCode = 1;
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  // A duplicate-key error quotes the value, which can be an email.
  console.error(
    'Error creating indexes:',
    error?.code === 11000 ? `a duplicate stops ${error.message.match(/index: (\S+)/)?.[1] ?? 'a unique index'}; nothing after it was built. Run with --dry-run.` : error,
  );
  process.exit(1);
});
