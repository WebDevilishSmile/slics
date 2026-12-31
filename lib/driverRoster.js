import { driverNameKey, sameDriverName } from '@/lib/driverNames';

// Which driver on the on-call sheet each row of the `drivers` roster is, for
// the hint beside a claim on /admin/driver-claims (docs/COVER-BIDDING.md).
// Pure, so it can be checked on made-up rows. It was the merge behind
// /admin/drivers, which listed the sheet with the roster's details, until that
// page was removed on 2026-12-31.
//
// - Sheet drivers are everyone with a job on the Jobs tab (name, seniority
//   rank) and everyone on a cover tab from the last few weeks who has no job.
// - A roster row is linked to a sheet driver by an admin (`sheetKey`, set on
//   the old page), or automatically when the names have the same words, unless
//   an admin said they aren't the same driver (`notSheetKeys`). One roster row
//   per driver, either way.

// How far back cover tabs count as current, here and for the sheet names an
// admin picks from on /admin/driver-claims.
export const PICK_WEEKS_BACK = 8;

// The oldest week ending that counts, as 'YYYY-MM-DD'.
export function pickWeeksSince(now = Date.now()) {
  return new Date(now - PICK_WEEKS_BACK * 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const cleanName = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const rankOf = (value) => {
  const text = String(value ?? '').trim();
  return /^\d+$/.test(text) ? Number(text) : null;
};

function sheetDrivers(jobs, coverWeeks) {
  const byKey = new Map();
  const add = (value, rank) => {
    const name = cleanName(value);
    const key = driverNameKey(name);
    if (key && !byKey.has(key)) byKey.set(key, { key, name, rank });
  };
  for (const job of jobs) add(job.driver, rankOf(job.seniority));
  // Newest week first, so a name is spelled as it is now.
  const weeks = [...coverWeeks].sort((a, b) => b.weekEnding.localeCompare(a.weekEnding));
  for (const week of weeks) {
    for (const row of week.rows ?? []) add(row.name, null);
  }
  return [...byKey.values()];
}

// → `{ [roster row id]: { name, rank } }`: the sheet driver each roster row
// is, for the rows that are one.
export function matchRoster({ jobs = [], coverWeeks = [], roster = [] }) {
  const people = sheetDrivers(jobs, coverWeeks);
  const matches = new Map(); // sheet key → roster row
  const taken = new Set(); // roster rows

  // 1. An admin's link. A row linked to a name keeps it, even while that name
  //    is off the sheet.
  const onSheet = new Set(people.map((person) => person.key));
  for (const row of roster) {
    if (row.sheetKey && onSheet.has(row.sheetKey) && !matches.has(row.sheetKey)) {
      matches.set(row.sheetKey, row);
      taken.add(row);
    }
  }

  // 2. The same words in any order.
  for (const person of people) {
    if (matches.has(person.key)) continue;
    const row = roster.find(
      (candidate) =>
        !taken.has(candidate) &&
        !candidate.sheetKey &&
        !candidate.notSheetKeys?.includes(person.key) &&
        sameDriverName(candidate.name, person.name),
    );
    if (row) {
      matches.set(person.key, row);
      taken.add(row);
    }
  }

  return Object.fromEntries(
    people
      .filter((person) => matches.has(person.key))
      .map(({ key, name, rank }) => [String(matches.get(key)._id), { name, rank }]),
  );
}
