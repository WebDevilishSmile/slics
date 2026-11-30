// Parses one week's cover tab of the "ON CALL SHEET" (docs/ON-CALL-SHEET-SYNC.md):
//
//   JOBS AVAILABLE FOR W/E 10.17.2026
//   Job #, NAME, Assigned Driver, Cover Reason, Sun … Sat, Description   ← job section
//   …rows…
//   (blank row)
//   , NAME, , , PICK #1 … PICK #7                                       ← pick section
//   7:30, "LAST, FIRST", 3, LV57, LV57, BEU3, …
//
// Headers are found by their text, never by row or column number, so an
// inserted row or column doesn't break it. Pure; the relative import keeps it
// loadable by the dry-run script in plain Node.
import { DAY_FIELDS, normalizeDayTime } from './dayFormat.js';
import { isNameNote } from './nameNote.js';
import { SheetFormatError, isoDate } from './onCallSheet.js';

const TITLE = /JOBS AVAILABLE FOR W\/E\s*(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/i;
const PICK_HEADER = /^PICK\s*#?\s*(\d+)$/i;

const cell = (row, index) => (index < 0 ? '' : String(row?.[index] ?? '').trim());
const blank = (row) => !row || row.every((value) => String(value ?? '').trim() === '');
const label = (value) => String(value ?? '').trim().toLowerCase();

// The sheet's day headers are Sun, Mon, Tues, Wed, Thurs, Fri, Sat.
function dayField(header) {
  const prefix = label(header).slice(0, 3);
  return DAY_FIELDS.includes(prefix) ? prefix : null;
}

function findTitleWeek(values) {
  for (const row of values.slice(0, 5)) {
    for (const value of row ?? []) {
      const match = TITLE.exec(String(value ?? ''));
      if (match) {
        return isoDate(Number(match[1]), Number(match[2]), Number(match[3]));
      }
    }
  }
  return null;
}

// A section heading in the job list (since 2026-11-30, docs/print/
// SHEET-IDEAS-FOR-DISPATCH.pdf ideas 1 and 4): the Job # cell says
// "SLEEPER TEAMS" or "SHIFTER JOBS (NOT FOR BID)", optionally after the
// asterisk dispatch uses for notes, and the row's other job cells are empty.
// A row with a time, a name or a route in it is a job, whatever its Job # says.
const SECTION_HEADINGS = [
  { section: 'sleeper', pattern: /^SLEEPER\s+TEAMS?\b/ },
  { section: 'shifter', pattern: /^SHIFTER\s+JOBS?\b/ },
];

function sectionHeading(row, columns, fields) {
  const words = cell(row, columns.jobNumber).replace(/^[*#\s]+/, '').replace(/\s+/g, ' ').toUpperCase();
  const heading = SECTION_HEADINGS.find(({ pattern }) => pattern.test(words));
  if (!heading) return null;
  const others = fields.filter((column) => column !== columns.jobNumber);
  return others.every((column) => cell(row, column) === '') ? heading.section : null;
}

// `endIndex` is the pick header's row when the tab has one: the job section
// runs up to it, and a blank row inside it is skipped. Dispatch adds a job by
// inserting a row, which is blank until they type in it; when a blank row
// ended the section, every job under it left the week for a few seconds and
// came back (17 jobs "removed" and "added" on W/E 11/21/2026, and drivers
// told a job on their list was removed). With no pick header the section
// still ends at the first blank row, as it always has.
function parseJobs(values, headerIndex, hiddenRows, endIndex = -1) {
  const header = values[headerIndex];
  const columns = {
    jobNumber: header.findIndex((h) => label(h) === 'job #'),
    name: header.findIndex((h) => label(h) === 'name'),
    assignedDriver: header.findIndex((h) => label(h) === 'assigned driver'),
    coverReason: header.findIndex((h) => label(h) === 'cover reason'),
    description: header.findIndex((h) => label(h) === 'description'),
  };
  header.forEach((h, index) => {
    const day = dayField(h);
    if (day && columns[day] === undefined) columns[day] = index;
  });
  const missing = ['jobNumber', ...DAY_FIELDS].filter((field) => !(columns[field] >= 0));
  if (missing.length) {
    throw new SheetFormatError(`The job header is missing ${missing.join(', ')}`);
  }

  const jobs = [];
  const end = endIndex > headerIndex ? endIndex : values.length;
  const fields = [...Object.values(columns)].filter((column) => column >= 0);
  // The section the rows are in: null for the bid jobs, then whatever the
  // last heading named. Its heading row isn't a job. Under SHIFTER JOBS every
  // row is kept from drivers like a row hidden in the sheet (`sheetHidden`),
  // so a shifter job reads the same whether dispatch hides its row or lists
  // it there, and moving one from the top into the section changes nothing.
  // The section runs to the next heading or the end of the job list.
  let section = null;
  for (let index = headerIndex + 1; index < end; index += 1) {
    const row = values[index];
    if (blank(row)) {
      if (endIndex > headerIndex) continue;
      break;
    }
    // Text only outside the job's own columns (a note off to the side) isn't
    // a job.
    if (endIndex > headerIndex && fields.every((column) => cell(row, column) === '')) continue;
    const heading = sectionHeading(row, columns, fields);
    if (heading) {
      section = heading;
      continue;
    }
    const job = {
      jobNumber: cell(row, columns.jobNumber),
      name: cell(row, columns.name),
      assignedDriver: cell(row, columns.assignedDriver),
      coverReason: cell(row, columns.coverReason),
      description: cell(row, columns.description),
      sheetHidden: hiddenRows.has(index) || section === 'shifter',
    };
    for (const day of DAY_FIELDS) job[day] = normalizeDayTime(cell(row, columns[day]));
    jobs.push(job);
  }
  return jobs;
}

function parsePicks(values, headerIndex) {
  const header = values[headerIndex];
  const pickColumns = header
    .map((h, index) => ({ number: Number(PICK_HEADER.exec(String(h ?? '').trim())?.[1]), index }))
    .filter(({ number }) => number > 0)
    .sort((a, b) => a.number - b.number)
    .map(({ index }) => index);
  const nameColumn = header.findIndex((h) => label(h) === 'name');
  if (nameColumn < 0) throw new SheetFormatError('The pick header has no NAME column');

  // Unlabeled columns, by position: the pick time slot before NAME, the pick
  // order right after it, and the driver's own job (or a status like
  // VACATION or "on call") just before PICK #1.
  const slotColumn = nameColumn > 0 ? 0 : -1;
  const orderColumn = nameColumn + 1 < pickColumns[0] ? nameColumn + 1 : -1;
  const jobColumn = pickColumns[0] - 1 > orderColumn ? pickColumns[0] - 1 : -1;

  const picks = [];
  for (const row of values.slice(headerIndex + 1)) {
    const name = cell(row, nameColumn);
    // A row dispatch marked as a note ("*VACANT", lib/nameNote.js) isn't a
    // driver: it has no place on the list.
    if (!name || isNameNote(name)) continue;
    picks.push({
      slot: cell(row, slotColumn),
      name,
      order: cell(row, orderColumn),
      job: cell(row, jobColumn),
      picks: pickColumns.map((column) => cell(row, column)),
    });
  }
  return picks;
}

// A row repeated with every field the same (10/24/2026 lists SH13 in the
// shifter block and again in time order) is one job: keep the first. Rows
// that share a number but differ anywhere stay, for the review dialog to flag.
const JOB_FIELDS = ['jobNumber', 'name', 'assignedDriver', 'coverReason', ...DAY_FIELDS, 'description'];

export function dedupeJobs(jobs) {
  const firstBySignature = new Map();
  const kept = [];
  for (const job of jobs) {
    const signature = JSON.stringify(JOB_FIELDS.map((field) => job[field]));
    const first = firstBySignature.get(signature);
    if (first) {
      // Hidden only if every copy is: one the sheet shows is meant to be seen.
      first.sheetHidden = first.sheetHidden && job.sheetHidden;
      continue;
    }
    firstBySignature.set(signature, job);
    kept.push(job);
  }
  return kept;
}

// → { weekEnding, jobs, picks }. `weekEnding` is the date in the title row,
// for the caller to check against the tab's name. `hiddenRows` is the tab's
// rows hidden in the sheet (getHiddenRows, lib/googleSheets.js): each job says
// whether it's one (`sheetHidden`), and drivers don't see those
// (docs/archive/COVER-JOB-HIDING.md, "Automatic hides").
export function parseCoverTab(values, { hiddenRows = new Set() } = {}) {
  const weekEnding = findTitleWeek(values);
  if (!weekEnding) {
    throw new SheetFormatError('No "JOBS AVAILABLE FOR W/E" title in the first rows');
  }

  const jobHeader = values.findIndex((row) => (row ?? []).some((h) => label(h) === 'job #'));
  if (jobHeader < 0) throw new SheetFormatError('No "Job #" header row');
  const pickHeader = values.findIndex(
    (row, index) => index > jobHeader && (row ?? []).some((h) => PICK_HEADER.test(String(h ?? '').trim()))
  );
  const jobs = dedupeJobs(parseJobs(values, jobHeader, hiddenRows, pickHeader));
  const picks = pickHeader < 0 ? [] : parsePicks(values, pickHeader);

  return { weekEnding, jobs, picks };
}

// One flat field per value, for sheetDiff. Picks are pick1…pick7.
export function flattenPick(row) {
  const flat = { slot: row.slot, order: row.order, job: row.job };
  row.picks.forEach((pick, index) => {
    flat[`pick${index + 1}`] = pick;
  });
  return flat;
}
