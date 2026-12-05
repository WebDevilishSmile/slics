import { DAY_FIELDS } from '@/lib/dayFormat';
import { displayName } from '@/lib/names';

// Mongo documents carry ObjectIds and Dates, which can't cross from a server
// component into a client component. These turn them into strings.
export function serializeSlic(slicData) {
  return {
    ...slicData,
    _id: slicData._id.toString(),
  };
}

export function serializeSlics(slics) {
  return slics.map(serializeSlic);
}

// The only way a SLIC reaches a driver's browser (/home, /hubs, /home/[slic]):
// the fields the lookup card and the search read, named one by one. Spreading
// the document sent every SLIC's createdBy/updatedBy stamps (an admin's id,
// name and email) to every driver, with the whole list again on every lookup.
// Admin pages, which show the stamps, keep serializeSlic.
// `hasRoute`: the SLIC has directions as text (lib/db/slicRoutes.js), read
// once per page with getRouteNumSlics so the card needs no call to know.
// `documents`: its photos and PDFs as the card shows them, `{ count, first }`
// or null (documentSummary in lib/db/slicDocuments.js), read the same way;
// `hasDocuments` follows from it.
export function toDriverSlic(slic, { hasRoute = false, documents = null } = {}) {
  if (!slic) return null;
  const address = slic.address ?? {};
  return {
    _id: slic._id.toString(),
    numSlic: slic.numSlic,
    alphaSlic: slic.alphaSlic ?? null,
    name: slic.name ?? null,
    type: slic.type ?? null,
    address: {
      street: address.street ?? '',
      city: address.city ?? '',
      state: address.state ?? '',
      zip: address.zip ?? '',
    },
    phone: slic.phone ?? null,
    pdf: slic.pdf === true,
    pdfUrl: slic.pdfUrl ?? null,
    // How to get in once there (gates, doors, check-in), shared by every hub.
    arrival: slic.arrival ?? null,
    hasRoute: Boolean(hasRoute),
    hasDocuments: Boolean(documents),
    documentSummary: documents
      ? {
          count: documents.count,
          first: {
            title: documents.first.title,
            kind: documents.first.kind,
            url: documents.first.url,
            width: documents.first.width ?? null,
            height: documents.first.height ?? null,
          },
        }
      : null,
  };
}

// `routeNumSlics`: a Set of the numSlics with a route (getRouteNumSlics).
// `documentSummaries`: a Map of numSlic → { count, first } (getDocumentSummaries).
export function toDriverSlics(slics, routeNumSlics = new Set(), documentSummaries = new Map()) {
  return slics.map((slic) =>
    toDriverSlic(slic, {
      hasRoute: routeNumSlics.has(String(slic.numSlic)),
      documents: documentSummaries.get(String(slic.numSlic)) ?? null,
    }),
  );
}

// A SLIC's photo or PDF for anyone signed in: what it is and where, never who
// uploaded it (docs/SLIC-DIRECTIONS.md, stage 3).
export function toDriverDocument(doc) {
  return {
    _id: doc._id.toString(),
    title: doc.title,
    kind: doc.kind,
    url: doc.url,
    width: doc.width ?? null,
    height: doc.height ?? null,
  };
}

// For the edit page: who added it, by name only (it's open to dispatch).
export function toAdminDocument(doc) {
  return {
    ...toDriverDocument(doc),
    bytes: doc.bytes ?? null,
    uploadedByName: doc.uploadedBy?.name ?? null,
    created_at: doc.created_at ?? null,
  };
}

// A route for a driver: the steps and when they were approved, never who
// approved them. `source` says whether an admin has gone over it yet
// ('pdf-import' is the old PDF's text as it was).
export function toDriverRoute(route) {
  if (!route) return null;
  return {
    numSlic: String(route.numSlic),
    text: route.text,
    source: route.source ?? null,
    approvedAt: route.approvedAt ?? null,
  };
}

// A route for the SLIC edit page: its earlier versions too, and who approved
// each one by name only (the edit page is open to dispatch).
export function toAdminRoute(route) {
  if (!route) return null;
  const version = (entry) => ({
    text: entry.text,
    source: entry.source ?? null,
    approvedAt: entry.approvedAt ?? null,
    approvedByName: entry.approvedBy?.name ?? null,
  });
  return {
    ...version(route),
    numSlic: String(route.numSlic),
    importedFrom: route.importedFrom ?? null,
    previous: (route.previous ?? []).map(version),
  };
}

export function serializeSlicHistoryEntry(entry) {
  return {
    ...entry,
    _id: entry._id.toString(),
    slicId: entry.slicId ? entry.slicId.toString() : null,
    timestamp:
      entry.timestamp instanceof Date
        ? entry.timestamp.toISOString()
        : entry.timestamp,
  };
}

export function serializeSlicHistory(history) {
  return history.map(serializeSlicHistoryEntry);
}

// The SLIC pages a dispatcher can open (docs/archive/STAFF-ROLES.md) say who made each
// change by name only: an editor's email and account id reach an admin's
// browser and nobody else's. Apply after serializeSlic / serializeSlicHistory.
const namedStamp = (stamp) => (stamp ? { name: stamp.name ?? null } : null);
export const withNamedStamps = (slic) => ({
  ...slic,
  createdBy: namedStamp(slic.createdBy),
  updatedBy: namedStamp(slic.updatedBy),
});
export const withNamedUser = (entry) => ({ ...entry, user: namedStamp(entry.user) });

// Users pick their fields instead of spreading the document, so a field added
// to `users` later (or the password hash) never reaches the browser by
// default (docs/SECURITY.md #6). Add a field here only when a page shows it.
const isoDate = (value) => (value instanceof Date ? value.toISOString() : (value ?? null));

// A name and an avatar: comment authors on /admin/comments. Names are shown
// capitalized (lib/names.js), however they were typed.
export function toPublicUser(user) {
  return { _id: user._id.toString(), name: displayName(user.name ?? ''), image: user.image ?? null };
}

// The building an account works out of (users.homeBase, lib/homeBase.js),
// without when it was set or the backfill's marker. null when not known.
export function toHomeBase(homeBase) {
  if (!homeBase?.numSlic) return null;
  return {
    numSlic: homeBase.numSlic,
    alphaSlic: homeBase.alphaSlic ?? '',
    name: homeBase.name ?? '',
    source: homeBase.source ?? null,
    listed: homeBase.listed !== false,
  };
}

// The signed-in driver's own profile (/profile/[id]).
export function toSelfUser(user) {
  return {
    ...toPublicUser(user),
    firstName: displayName(user.firstName ?? null),
    lastName: displayName(user.lastName ?? null),
    email: user.email ?? null,
    // A password account's emailed link was used, or Google vouched for it
    // (docs/SECURITY.md #8). /profile offers the link while it's false.
    emailConfirmed: Boolean(user.emailVerified),
    phone: user.phone ?? null,
    role: user.role ?? 'user',
    bmcMember: user.bmcMember === true,
    // Verified driver (lib/db/driverClaims.js): the name as the sheet spells it.
    driverVerified: Boolean(user.driver?.verifiedAt),
    driverName: displayName(user.driver?.name ?? null),
    // Where they work out of (docs/MULTI-HUB.md "Home base").
    homeBase: toHomeBase(user.homeBase),
    // A change a verified driver or staff member asked an admin for.
    homeBaseRequest: toHomeBase(user.homeBaseRequest),
    created_at: isoDate(user.created_at),
  };
}

// A row on /admin/users.
export function toAdminUser(user) {
  return {
    ...toSelfUser(user),
    superAdmin: user.superAdmin === true,
  };
}

// Updated Serialization for Comments
export function serializeComment(commentData) {
  return {
    ...commentData,
    _id: commentData._id.toString(),
    // Replies carry their thread's ObjectId, which can't cross into a client component.
    parentId: commentData.parentId ? commentData.parentId.toString() : null,
    // Convert Dates to ISO strings explicitly to prevent hydration drift
    created_at:
      commentData.created_at instanceof Date
        ? commentData.created_at.toISOString()
        : commentData.created_at,
    updated_at:
      commentData.updated_at instanceof Date
        ? commentData.updated_at.toISOString()
        : commentData.updated_at,
  };
}

export function serializeComments(commentsData) {
  return commentsData.map(serializeComment);
}

export function serializeSlicView(viewData) {
  return {
    ...viewData,
    _id: viewData._id.toString(),
    userId: viewData.userId ? viewData.userId.toString() : null,
    viewedAt:
      viewData.viewedAt instanceof Date
        ? viewData.viewedAt.toISOString()
        : viewData.viewedAt,
  };
}

export function serializeSlicViews(viewsData) {
  return viewsData.map(serializeSlicView);
}

// A cover job as a driver sees it on /covers (docs/COVER-BIDDING.md): whether
// it's picked, never by whom. `name`, `assignedDriver`, `coverReason` and the
// admin stamps stay on the server; only admins see who took a job.
// `weekHours` is the Jobs tab's "Hours for week" for the job with the same
// code (getSheetJobWeekHours, lib/db/sheetJobs.js), or '' when it isn't there.
export function toDriverCoverJob(job, { weekHours = '' } = {}) {
  return {
    _id: job._id.toString(),
    weekEnding: job.weekEnding,
    jobNumber: job.jobNumber ?? '',
    description: job.description ?? '',
    sun: job.sun ?? '',
    mon: job.mon ?? '',
    tue: job.tue ?? '',
    wed: job.wed ?? '',
    thu: job.thu ?? '',
    fri: job.fri ?? '',
    sat: job.sat ?? '',
    sortOrder: job.sortOrder ?? null,
    weekHours: String(weekHours ?? '').trim(),
    picked: Boolean(job.name?.trim()),
  };
}

// A verified driver's This week card (getDriverWeeks, lib/db/driverWeeks.js)
// as their profile gets it. Every field is named here, so nothing else rides
// along: job codes, start times, hours, miles, routes and stop links. Never a
// cover job's `name`, `assignedDriver` or `coverReason`, nor another job's
// driver or seniority (CLAUDE.md, the Covers anonymity rule).
export const toSchedule = (schedule) =>
  schedule
    ? {
        description: schedule.description ?? null,
        days: schedule.days.map((day) => ({
          day: day.day,
          start: day.start ?? null,
          hours: day.hours ?? null,
          miles: day.miles ?? null,
          route: day.route ?? null,
          works: Boolean(day.works),
          stops: day.stops.map((stop) => ({
            code: String(stop.code),
            numSlic: stop.numSlic ?? null,
            alpha: stop.alpha ?? null,
          })),
        })),
      }
    : null;

export const ASSIGNMENT_FIELDS = ['kind', 'jobName', 'jobNumber', 'callIn', 'status', 'position', 'text'];

export function toDriverWeek(data) {
  if (!data) return null;
  return {
    today: data.today,
    ownJob: data.ownJob ? { jobName: data.ownJob.jobName, schedule: toSchedule(data.ownJob.schedule) } : null,
    weeks: data.weeks.map((week) => ({
      weekEnding: week.weekEnding,
      which: week.which,
      posted: Boolean(week.posted),
      assignment: Object.fromEntries(
        ASSIGNMENT_FIELDS.filter((key) => week.assignment[key] != null).map((key) => [key, week.assignment[key]]),
      ),
      schedule: toSchedule(week.schedule),
    })),
  };
}

// A job on the Jobs tab (`sheet-jobs`) as the drivers' Jobs page gets it
// (app/jobs/page.jsx, docs/JOBS-PAGE.md). Every field is named here, so
// nothing else rides along: the job's code, its times, hours and miles, its
// route, its week hours and the seniority number of the driver who holds it.
// Never the `driver` cell: drivers see a number there, not a name. The number
// is sent only when the cell is a whole number, so a name or a note typed in
// that column stays on the server. `mine` marks the reader's own job, which
// the page works out from their own linked name.
export function toDriverSheetJob(job, { mine = false } = {}) {
  const text = (value) => String(value ?? '').trim();
  const seniority = text(job.seniority);
  return {
    jobName: text(job.jobName),
    days: Object.fromEntries(
      DAY_FIELDS.map((day) => [
        day,
        {
          start: text(job.days?.[day]?.start),
          hours: text(job.days?.[day]?.hours),
          miles: text(job.days?.[day]?.miles),
        },
      ]),
    ),
    description: text(job.description),
    weekHours: text(job.weekHours),
    seniority: /^\d+$/.test(seniority) ? seniority : '',
    mine: Boolean(mine),
  };
}

// Gyms come from getAllGyms() with their comments joined in; both carry
// ObjectIds that can't cross the server/client boundary as-is. Timestamps are
// already ISO strings.
export function serializeGym(gymData) {
  return {
    ...gymData,
    _id: gymData._id.toString(),
    comments: (gymData.comments || []).map((comment) => ({
      ...comment,
      _id: comment._id.toString(),
      gymId: comment.gymId.toString(),
    })),
  };
}

export function serializeGyms(gymsData) {
  return gymsData.map(serializeGym);
}
