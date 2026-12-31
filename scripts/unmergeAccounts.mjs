// Undoes a merge of two accounts within its 30 days (docs/ACCOUNT-MERGE.md
// stage 3, lib/db/mergeAccounts.mjs).
//
//   npm run account:unmerge                      # list the merges that can be undone
//   npm run account:unmerge -- <id> --dry-run    # do it, print the result, take it all back
//   npm run account:unmerge -- <id>              # undo it
//
// It's one transaction, so it all happens or none of it does. The restored
// account signs in with Google if it did before; a password account needs a
// new password (npm run password:reset-link -- <email>, or "Forgot your
// password?").
import { MongoClient, ObjectId } from 'mongodb';

import { isRequestId, MergeRefused, TRANSACTION, unmergeAccounts } from '../lib/db/mergeAccounts.mjs';

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const id = args.find((arg) => !arg.startsWith('--'));

class DryRun extends Error {}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set.');
  const client = new MongoClient(process.env.MONGODB_URI);
  const db = client.db();
  try {
    if (!id) {
      const rows = await db.collection('account-merges').find({ status: 'merged' }).sort({ mergedAt: -1 }).toArray();
      if (rows.length === 0) console.log('No merges to undo.');
      for (const row of rows) {
        const kept = await db.collection('users').findOne({ _id: row.keepId }, { projection: { email: 1 } });
        console.log(
          `${row._id}  ${row.undo?.user?.email} into ${kept?.email}, ${row.mergedAt.toLocaleDateString()}, until ${row.undoUntil?.toLocaleDateString()}`,
        );
      }
      return;
    }
    if (!isRequestId(id)) throw new Error('Pass the id from the list.');

    let result;
    try {
      await client.withSession((session) =>
        session.withTransaction(async () => {
          result = await unmergeAccounts(db, session, {
            requestId: new ObjectId(id),
            actorName: 'scripts/unmergeAccounts.mjs',
          });
          if (DRY_RUN) throw new DryRun();
        }, TRANSACTION),
      );
    } catch (error) {
      if (!(error instanceof DryRun)) throw error;
    }
    console.log(`${DRY_RUN ? 'Dry run, nothing changed. It would restore' : 'Restored'} ${result.email}`);
    console.log(result.counts);
    for (const note of result.notes) console.log(`Note: ${note}`);
    if (result.hadPassword) console.log(`It needs a new password: npm run password:reset-link -- ${result.email}`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof MergeRefused ? error.message : (error.message ?? error));
  process.exit(1);
});
