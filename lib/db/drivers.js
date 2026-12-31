import client from '@/lib/db/client';
import { matchRoster, pickWeeksSince } from '@/lib/driverRoster';

// The building roster (`drivers`, admin-only): `{ name, employeeId,
// seniorityDate: 'YYYY-MM-DD-A', phone, sheetKey?, notSheetKeys? }`. The
// letter after the date is the order within a hire date. Nothing in the app
// writes it since /admin/drivers was removed (2026-12-31): it's only the hint
// beside a claim on /admin/driver-claims (rosterHints, lib/db/driverClaims.js),
// and a correction or removal is made in Atlas (docs/OPERATIONS.md).

// Each roster row's id → its driver on the on-call sheet, `{ name, rank }`
// (matchRoster). Plain data, ready for the client.
export async function getRosterOnSheet() {
  const db = client.db();
  const [jobs, coverWeeks, roster] = await Promise.all([
    db
      .collection('sheet-jobs')
      .find({ removedAt: { $exists: false } }, { projection: { driver: 1, seniority: 1 } })
      .sort({ sheetOrder: 1 })
      .toArray(),
    db
      .collection('cover-bid-picks')
      .find({ weekEnding: { $gte: pickWeeksSince() } }, { projection: { weekEnding: 1, rows: 1 } })
      .toArray(),
    db
      .collection('drivers')
      .find({}, { projection: { name: 1, sheetKey: 1, notSheetKeys: 1 } })
      .toArray(),
  ]);
  return matchRoster({ jobs, coverWeeks, roster });
}
