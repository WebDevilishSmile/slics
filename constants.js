// The app's address since 2026-10-12 (slics.app redirects here, and
// slics.vercel.app still answers). Links the app sends out use it in
// production: lib/siteOrigin.js.
export const SITE_URL = 'https://www.slics.app';

// Where drivers write in: the footer, /privacy, /terms, /help and /about. It
// forwards to the admin's inbox (docs/OPERATIONS.md, "Email for the domain").
export const CONTACT_EMAIL = 'tiago@slics.app';

// The app's Instagram, where the how-to videos are (docs/guides/VIDEO-SCRIPTS.md):
// the footer, the "Still stuck?" card on /help and the landing page's steps.
// Linked, never embedded: an embed would load Instagram's tracking, which the
// privacy page says the app doesn't have, and the CSP's frame-src is 'none'.
export const INSTAGRAM_HANDLE = 'slics_app';
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;

// The line under the SLIC card's Open map button (home/SlicActions.jsx, and
// the copies on /help and the landing page): a maps app routes like a car,
// so the driver checks with dispatch when unsure (since 2026-11-11).
export const MAP_ROUTE_NOTE =
  'Map routes may not be truck-friendly. If unsure, ask dispatch for directions.';

// Rows per page in the admin SLICs table (admin/slics/SlicsTable.jsx).
export const SLICS_PER_PAGE = 25;

// The supporter page (layout/BmcButton.jsx, the menu, the lookup screen).
export const BMC_URL = 'https://buymeacoffee.com/tiagodavila';

// What one coffee costs there. The webhook saves what was paid, not how many
// coffees it was, so the year-end card divides (lib/yearCard.js).
export const BMC_COFFEE_PRICE = 5;

// The year-end card on /home (home/Banner.jsx, lib/yearCard.js): each driver's
// own lookups, tips and coffees for the year, on a card they can share.
// `from`/`to` are the year, midnight to midnight in New York, and `since` is
// when lookups started being logged (2026-03-13), named on the card; null once
// a card covers a whole year. Drivers see the banner from `showFrom` until
// `showUntil`, once YEAR_CARD_OPEN's switch is on; the super admin sees it any
// time before `showUntil`. A driver with fewer than `minLookups` has no card.
// `repeatMinutes`: the same SLIC again within this long counts once on the card
// and for the Top lookups badge. It's wider than the 30 minutes lookups are
// logged by, because a reopened app logged its last SLIC again until 2026-12-31
// (lib/pageLoad.js). It only changes how the card counts, never a stored lookup:
// set it to 30 to undo it. `npm run year:badges -- --repeat=30` compares.
export const YEAR_CARD = {
  year: 2026,
  from: '2026-01-01T05:00:00.000Z',
  to: '2027-01-01T05:00:00.000Z',
  since: 'March',
  showFrom: '2026-12-31T05:00:00.000Z',
  showUntil: '2027-01-18T05:00:00.000Z',
  minLookups: 10,
  repeatMinutes: 120,
};
// The badges on the year-end card, and what each one takes (lib/yearCard.js
// lists them in the order they're picked, lib/db/yearBadges.js ranks). At most
// `shown` go on a card. `npm run year:badges` counts who'd get each.
export const YEAR_BADGES = {
  shown: 2,
  // Places, among every driver but the super admin; a tie shares its place.
  topLookups: 10,
  topTips: 10,
  topHelpful: 3,
  // A place in the top counts only from this many: tips and replies left, and
  // thumbs-ups on them.
  minTips: 3,
  minThumbsUp: 3,
  explorerSlics: 50, // different SLICs looked up
};
// The year-end card is only the super admin's while it's tested. Only the
// default: the "Year-end card for every driver" switch on
// /admin/super/features wins, and turning it off is the rollback.
export const YEAR_CARD_OPEN = false;

// How far back the cover bid jobs page loads weeks. A display window only —
// older weeks stay in the database and remain reachable from /admin/cover/jobs.
export const COVER_BID_MONTHS_BACK = 12;

// DOM id on the comments section (comments/CommentsContainer.jsx). The comment
// count chip in home/TitleAddress.jsx scrolls to it; the two live in sibling
// client trees under the page, so a shared id beats threading a ref through.
export const COMMENTS_SECTION_ID = 'comments';

// The directions PDF link for a slic (Vercel Blob), or null when it has none
// (the PDF button in home/SlicActions.jsx is hidden then). Until 2026-12-05 a
// slic with only the legacy `pdf: true` flag fell back to the old Supabase
// bucket; every slic with a PDF had `pdfUrl` by 2026-11-13, so the fallback
// went. The flag is still on those 65 rows and nothing reads it.
export function slicPdfHref(slic) {
  return slic.pdfUrl || null;
}

// Upload cap for slic PDFs, checked in both slicForm/PdfUpload.jsx and the
// upload route. Vercel serverless functions reject request bodies over
// 4.5 MB, so this sits a little under that; directions PDFs are one-pagers.
export const SLIC_PDF_MAX_BYTES = 4 * 1024 * 1024;

export const SLIC_CENTER_EXAMPLE = {
  id: 'SLIC_ID',
  created_at: '05/26/2025',
  type: 'center',
  numSlic: '1809',
  alphaSlic: 'BETPA',
  name: 'Bethlehem Center',
  phone: '(484) 291-5900',
  address: {
    street: '1620 Van Buren Road',
    city: 'Easton',
    zip: '18045',
  },
  directions: 'url', // Can be null
};
export const SLIC_CUSTOMER_EXAMPLE = {
  id: 'SLIC_ID',
  created_at: '05/26/2025',
  type: 'customer',
  numSlic: '1813',
  alphaSlic: 'ULNPA',
  name: 'Uline',
  phone: null, // Can be null for customers
  address: {
    street: '1620 Van Buren Road',
    city: 'Easton',
    zip: '18045',
  },
  directions: null, // Can be null for customers
  comments: ['comment_id'],
};

export const SLIC_COMMENT_EXAMPLE = {
  _id: 'comment_id',
  created_at: '2025-05-26T14:03:00.000Z', // ISO string (older docs may be MM/DD/YY)
  content: 'This is a comment',
  userId: 'user_id', // ID of the user who made the comment
  numSlic: 'SLIC_ID', // numSlic of the SLIC this comment belongs to
  upVotes: ['user_id1', 'user_id2'], // Array of user IDs who upvoted the comment
  downVotes: [], // Array of user IDs who downvoted the comment
  pin: { lat: 40.2732, lng: -76.8867 }, // optional spot the tip points at
};

// Statuses for a gym on the Planet Fitness page (/admin/planet-fitness). The
// form, the card's chip and the server-side check in lib/db/gyms.js all read
// this list, so a new status only needs adding here. `color` is a Chip color.
export const GYM_STATUSES = [
  { value: 'confirmed', label: 'Confirmed', color: 'success' },
  { value: 'to-check', label: 'To check', color: 'warning' },
  { value: 'no-go', label: 'No-go', color: 'error' },
];

// Gym comments are plain text; enforced in the form and in lib/db/gyms.js.
export const GYM_COMMENT_MAX_LENGTH = 2000;

export const GYM_EXAMPLE = {
  _id: 'gym_id',
  name: 'Carlisle – Noble Blvd',
  address: {
    street: '1 Noble Blvd',
    city: 'Carlisle',
    state: 'PA',
    zip: '17013',
  },
  phone: '(717) 555-0100', // '' when unknown
  status: 'confirmed', // one of GYM_STATUSES
  open24h: false,
  hours: 'Mon–Thu 5am–11pm', // '' when open24h
  parking: { lat: 40.2012, lng: -77.1601 }, // truck-parking pin, or null
  slics: ['1809'], // numSlics this gym is on the way to/from
  lastVisited: '2026-10-02T15:30:00.000Z', // ISO string, or null
  created_at: '2026-10-01T12:00:00.000Z',
  createdBy: { id: 'user_id', name: 'Name', email: 'email' },
  updated_at: null,
  updatedBy: null,
};

export const GYM_COMMENT_EXAMPLE = {
  _id: 'comment_id',
  gymId: 'gym_id', // ObjectId of the gym
  userId: 'user_id', // string, like SLIC comments
  userName: 'Name',
  content: 'Exit 52, second light. Park along the back fence.', // plain text
  created_at: '2026-10-01T12:00:00.000Z',
  updated_at: null,
};

// Places opened to every driver on 2026-10-12. Its header-menu row says "New"
// until this moment (header/UserMenu.jsx; ISO strings compare in time order).
// Remove it, and the check, once it has passed.
export const PLACES_NEW_UNTIL = '2026-11-12T00:00:00.000Z';

// Categories a place on /places can have; a place picks one or more. Adding a
// category is a one-line change here; give it an icon in
// places/PlaceCategoryIcon.jsx (it falls back to a map pin).
export const PLACE_CATEGORIES = [
  { value: 'fuel', label: 'Fuel' },
  { value: 'food', label: 'Food' },
  { value: 'restroom', label: 'Restroom' },
  { value: 'rest-area', label: 'Rest area' },
  { value: 'truck-parking', label: 'Truck parking' },
  { value: 'showers', label: 'Showers' },
  { value: 'other', label: 'Other' },
];

// Whether a tractor-trailer gets in and out — set by whoever added the place;
// other drivers weigh in through comments. `color` is a Chip color.
export const TRAILER_ACCESS = [
  { value: 'yes', label: 'Trailer fits', color: 'success' },
  { value: 'tight', label: 'Tight for a trailer', color: 'warning' },
  { value: 'no', label: 'No trailers', color: 'error' },
  { value: 'unknown', label: 'Trailer access unknown', color: 'default' },
];

// Place comments are plain text; enforced in the form and in lib/db/places.js.
export const PLACE_COMMENT_MAX_LENGTH = 2000;

export const PLACE_EXAMPLE = {
  _id: 'place_id',
  name: 'Pilot #312',
  categories: ['fuel', 'food', 'restroom'], // values from PLACE_CATEGORIES
  trailerAccess: 'yes', // one of TRAILER_ACCESS
  address: {
    street: '1501 Harrisburg Pike', // '' allowed when there's a pin (rest areas)
    city: 'Carlisle',
    state: 'PA',
    zip: '17015',
  },
  phone: '(717) 555-0100', // '' when unknown
  open24h: true,
  hours: '', // free text when !open24h
  parking: { lat: 40.1912, lng: -77.2401 }, // where to pull in, or null
  slics: ['1809'], // numSlics it's on the way to/from
  createdBy: 'user_id', // string; null once that driver deletes their account
  created_at: '2026-10-07T12:00:00.000Z',
  updated_at: null,
  updatedBy: null, // user id string of the last editor
};

export const PLACE_COMMENT_EXAMPLE = {
  _id: 'comment_id',
  placeId: 'place_id', // ObjectId of the place
  parentId: null, // ObjectId of the top-level comment for a reply; null = top-level
  userId: 'user_id', // string; null on a soft-deleted comment
  content: 'Diesel lanes are around back. Lot fills up after 6pm.', // plain text
  upVotes: ['user_id1'], // string user ids, like SLIC comments
  downVotes: [],
  deleted: false, // true = "Comment deleted" placeholder kept for its replies
  created_at: '2026-10-07T12:00:00.000Z',
  updated_at: null,
};

// SLIC comments (driver tips) are plain text since 2026-10-07; enforced in
// the composer and in lib/db/comments.js (validateSlicComment).
export const SLIC_COMMENT_MAX_LENGTH = 2000;

// "Something wrong?" reports on a SLIC (RECOMMENDATIONS.md #5): what a driver
// can say is wrong, in the order the form shows them. `needsNote`: "other"
// says nothing on its own.
export const SLIC_REPORT_KINDS = [
  { value: 'phone', label: 'Wrong phone number' },
  { value: 'address', label: 'Wrong address' },
  { value: 'closed', label: 'Closed or moved' },
  { value: 'other', label: 'Something else', needsNote: true },
];
export const SLIC_REPORT_NOTE_MAX_LENGTH = 500;

// A new password's length, at sign-up and on a reset (lib/password.js).
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
// How long a reset link from "Forgot your password?" works
// (app/api/auth/forgot-password, signIn/ForgotPassword.jsx).
export const RESET_EMAIL_LINK_MINUTES = 30;
// A first or last name at sign-up (lib/registration.js).
export const ACCOUNT_NAME_MAX_LENGTH = 60;
// How long the link that confirms a password account's email works
// (lib/db/emailConfirmations.js, docs/SECURITY.md #8).
export const EMAIL_CONFIRM_LINK_HOURS = 24;

// Covers and driver verification (docs/COVER-BIDDING.md) are admin-only until
// they roll out to every driver: `canUseCovers` in lib/authz.js and the menu
// read this. Only the default: the switch on /admin/super/features wins. Flip it with the rollout checklist in that doc.
export const COVERS_OPEN = false;
// Once the switch opens Covers, its header-menu row says "New" for this many
// days from the moment it was turned on (`coversOpenedAt`, lib/db/appSettings.js
// getSessionFeatures; header/UserMenu.jsx).
export const COVERS_NEW_DAYS = 21;
// The drivers' Jobs page (/jobs, docs/JOBS-PAGE.md) is for staff with the Jobs
// tool until it rolls out to verified drivers: `canUseJobs` in lib/authz.js
// and the menu read this. Only the default: the "Jobs for verified drivers"
// switch on /admin/super/features wins, and turning it off is the rollback.
export const JOBS_OPEN = false;
// Once the switch opens Jobs, its header-menu row says "New" for this many
// days (`jobsOpenedAt`, lib/db/appSettings.js getSessionFeatures).
export const JOBS_NEW_DAYS = 21;
// A verified driver's cover list (docs/COVER-BIDDING.md, stage 2): the jobs
// they want for a week, in order. At most this many per week, and a week's
// lists are deleted this many days after the week ends (a TTL index).
export const COVER_LIST_MAX = 30;
export const COVER_LIST_KEEP_DAYS = 28;
// A driver's name as they claim it, or as the on-call sheet spells it.
export const DRIVER_NAME_MAX_LENGTH = 60;
// The reason an admin gives for turning a claim down, shown to the driver.
export const DRIVER_CLAIM_NOTE_MAX_LENGTH = 300;
// A verified driver's note saying they should be on the week's cover list
// (lib/db/coverDisputes.js), and the admin's answer, which the driver sees.
export const COVER_DISPUTE_NOTE_MAX_LENGTH = 300;

// "I can't get into my other account" (lib/db/lockedOut.js): the driver's
// note, and how long the other account waits before it's deleted.
export const LOCKED_OUT_NOTE_MAX_LENGTH = 300;
export const LOCKED_OUT_WAIT_DAYS = 7;

// "Report a problem" on /covers (lib/db/coverReports.js): what a driver can
// say is off about a week's covers, in the order the form shows them.
// `needsNote`: "other" says nothing on its own.
export const COVER_REPORT_KINDS = [
  { value: 'job', label: 'A job is wrong or missing' },
  { value: 'times', label: 'Wrong start times' },
  { value: 'taken', label: 'Shows taken or open wrongly' },
  { value: 'myPlace', label: 'My place or call-in time is wrong' },
  { value: 'other', label: 'Something else', needsNote: true },
];
export const COVER_REPORT_NOTE_MAX_LENGTH = 500;

// The hours on the "What it takes" card (/about, support/WhatItTakes.jsx), a
// floor estimated 2026-10-10: git shows about 60 work sessions since May 2025
// at roughly 2.5 hours each (about 150 hours; most 2025 sessions left only one
// to three commits, so commit times alone undercount), plus entering and
// checking 357 SLICs (about 30 hours) and 65 directions PDFs (about 11 hours).
// Answering drivers and admin work aren't counted. Raise it as you go.
export const SUPPORT_HOURS_ESTIMATE = 200;

// When the app icon last changed (the Waypoint icon, public/slics-icon.svg).
// An iPhone keeps the icon a driver installed with, so /home asks drivers in
// the installed iPhone app to add it again (install/NewIconNotice.jsx) until
// they dismiss that notice after this moment (`users.iconNoticeDismissedAt`).
// Move it forward with the next icon change.
export const ICON_CHANGED_AT = '2026-10-11T00:00:00.000Z';

// Push notifications are for admins and verified cover drivers until stage 2
// rolls out to every driver (docs/PUSH-NOTIFICATIONS.md): `canUsePush` in
// lib/authz.js reads this. Only the default: the switch on
// /admin/super/features wins. Turning it off again is the rollback, and it
// stops sends to the other drivers too.
export const PUSH_OPEN = false;
// How long before their call-in time a verified driver can be reminded on bid
// day (docs/PUSH-NOTIFICATIONS.md, stage 3), in minutes, as chips under "Call-in
// reminder" on /profile (users.coverReminderLeads). Until they choose, the default.
export const COVER_REMINDER_LEADS = [15, 30, 60, 120];
export const COVER_REMINDER_DEFAULT_LEADS = [15];
// The admins' on-call sheet notifications (Job changes, Cover jobs, Cover
// picks) are digests since 2026-11-11 (lib/sheetNotices.js,
// docs/PUSH-NOTIFICATIONS.md "Sheet digests"): dispatch types a job in cell by
// cell, and each cell was a notification (88 "Cover jobs changed" on
// 2026-11-10). One goes out once the sheet has been quiet this long, or, while
// the edits keep coming, once the oldest untold change has waited the second
// number. `false` is the rollback: every sheet read that changed something
// notifies at once again, as before.
export const SHEET_PUSH_DIGEST = true;
export const SHEET_NOTICE_QUIET_MINUTES = 15;
export const SHEET_NOTICE_MAX_WAIT_MINUTES = 60;
// "Your turn" (docs/PUSH-NOTIFICATIONS.md, "Up next", since 2026-11-15): on
// bid day, a verified cover driver is told when the driver before them has
// picked (runUpNextNotices in lib/coverNotices.js; the rule is lib/upNext.js).
// `false` is the rollback: nothing more is sent, and the call-in reminders go
// on as before.
export const COVER_UP_NEXT = true;

// The kinds of push notification a driver can choose on /profile
// (docs/PUSH-NOTIFICATIONS.md, stages 1b and 2), in the order the switches
// show. Choices are per account (`users.pushPrefs[key]`); a key the account
// never set means `defaultOn`. `audience` says who's offered and sent a kind:
// 'driver' everyone `canUsePush` lets in (lib/authz.js), 'coverDriver' verified
// drivers who can use Covers (isVerifiedDriver), 'admin' admins,
// 'superAdmin' super admins. An admin kind's `area` is the tool it's about
// (STAFF_AREAS below, docs/archive/STAFF-ROLES.md): it's offered and sent only to
// admins whose role has that tool, and always to super admins. The wording of
// each notification is in lib/pushEvents.js.
export const PUSH_TYPES = [
  // A driver has opted in by turning the device on, so these start on: with
  // them off, a device that's on would get nothing.
  {
    key: 'tipReplies',
    group: 'Your tips',
    label: 'Replies',
    description: 'Someone replies to your tip, or after you in a thread.',
    audience: 'driver',
    defaultOn: true,
  },
  {
    key: 'placeComments',
    group: 'Places',
    label: 'Comments',
    description: 'A comment on a place you added, or a reply after you in a thread.',
    audience: 'driver',
    defaultOn: true,
  },
  // Verified cover drivers (docs/PUSH-NOTIFICATIONS.md, stage 3): on by
  // default for the same reason. Each is about the driver's own place, time
  // and list, never another driver.
  {
    key: 'coverReminder',
    group: 'Covers',
    label: 'Call-in reminder',
    description: 'Before your call-in time on bid day.',
    audience: 'coverDriver',
    defaultOn: true,
  },
  {
    key: 'coverUpNext',
    group: 'Covers',
    label: 'Your turn',
    description: 'On bid day, when the driver before you has picked.',
    audience: 'coverDriver',
    defaultOn: true,
  },
  {
    key: 'coverListTaken',
    group: 'Covers',
    label: 'Your list',
    description: 'A job on your cover list is taken.',
    audience: 'coverDriver',
    defaultOn: true,
  },
  {
    key: 'coverCallIn',
    group: 'Covers',
    label: 'Your call-in time',
    description: "A week's pick list names you, or your time, place or bid day changes.",
    audience: 'coverDriver',
    defaultOn: true,
  },
  {
    key: 'coverWeekJobs',
    group: 'Covers',
    label: 'Cover jobs',
    description: "A week's jobs are posted, or a job is added, removed or its times change.",
    audience: 'coverDriver',
    defaultOn: true,
  },
  {
    key: 'jobChanges',
    area: 'jobs',
    group: 'On-call sheet',
    label: 'Job changes',
    description: 'Jobs added, removed or changed on the Jobs tab.',
    audience: 'admin',
    defaultOn: true,
  },
  {
    key: 'coverJobs',
    area: 'covers',
    group: 'On-call sheet',
    label: 'Cover jobs',
    description: "Cover jobs added, removed or changed on a week's tab, and new weeks posted. Not who picked them.",
    audience: 'admin',
    defaultOn: true,
  },
  {
    key: 'coverPicks',
    area: 'covers',
    group: 'On-call sheet',
    label: 'Cover picks',
    description: "Jobs picked or released, and drivers' places, call-in times or picks changed on a cover week.",
    audience: 'admin',
    defaultOn: false,
  },
  {
    key: 'slicReports',
    area: 'reports',
    group: 'Drivers',
    label: 'SLIC reports',
    description: 'A driver reports something wrong with a SLIC.',
    audience: 'admin',
    defaultOn: true,
  },
  {
    // docs/SLIC-DIRECTIONS.md, stage 2: approving one is editing a SLIC's
    // route, so it's the SLICs area's.
    key: 'routeSuggestions',
    area: 'slics',
    group: 'Drivers',
    label: 'Route suggestions',
    description: 'A driver suggests directions for a SLIC, or a change to them.',
    audience: 'admin',
    defaultOn: true,
  },
  {
    key: 'tips',
    area: 'comments',
    group: 'Drivers',
    label: 'Tips',
    description: 'New tips and replies on any SLIC.',
    audience: 'admin',
    defaultOn: false,
  },
  {
    key: 'driverClaims',
    area: 'driverClaims',
    group: 'Drivers',
    label: 'Driver claims',
    description: 'A driver asks to be verified for Covers.',
    audience: 'admin',
    defaultOn: false,
  },
  {
    key: 'coverReports',
    area: 'covers',
    group: 'Drivers',
    label: 'Cover reports',
    description: 'A driver reports something wrong on Covers.',
    audience: 'admin',
    defaultOn: true,
  },
  {
    key: 'coverDisputes',
    area: 'driverClaims',
    group: 'Drivers',
    label: 'Cover list disputes',
    description: "A verified driver says they should be on the week's cover list.",
    audience: 'admin',
    defaultOn: true,
  },
  {
    key: 'signUps',
    area: 'users',
    group: 'Drivers',
    label: 'Sign-ups',
    description: 'Someone makes a SLICs account.',
    audience: 'admin',
    defaultOn: false,
  },
  {
    key: 'places',
    area: 'comments',
    group: 'Drivers',
    label: 'Places',
    description: 'A new place, or a comment on one.',
    audience: 'admin',
    defaultOn: false,
  },
  {
    key: 'slicEdits',
    area: 'slics',
    group: 'Admins',
    label: 'SLIC edits',
    description: 'Another admin or a dispatcher adds, edits or deletes a SLIC.',
    audience: 'admin',
    defaultOn: false,
  },
  {
    key: 'support',
    group: 'Supporters',
    label: 'Buy Me a Coffee',
    description: 'Coffees, memberships, renewals and cancellations.',
    audience: 'superAdmin',
    defaultOn: false,
  },
];
// A notification the super admin writes on /admin/super/notifications: what
// fits on a lock screen.
export const PUSH_COMPOSE_TITLE_MAX = 60;
export const PUSH_COMPOSE_BODY_MAX = 180;

// An email the super admin writes on /admin/super/email (lib/composedEmail.js):
// sent through Resend from CONTACT_EMAIL, so a reply comes back to the same
// inbox. The name is what the recipient's mail app shows as the sender.
export const COMPOSE_EMAIL_FROM_NAME = 'Tiago from SLICs';
// The most people one written email goes to, each getting their own copy.
// Resend's free plan sends 100 emails a day, password resets and sign-up
// links included (checked 2026-11-15: 100 a day, 3,000 a month, 10 requests a
// second), so a send leaves room for those. Raise it with the plan.
export const COMPOSE_EMAIL_MAX_RECIPIENTS = 90;
// Files go out once per person, so a send with files may move at most this
// much in all (the files' size times the people).
export const COMPOSE_EMAIL_MAX_FILE_TRAFFIC = 100 * 1024 * 1024;
export const COMPOSE_EMAIL_LIMITS = {
  subject: 150,
  heading: 120,
  message: 5000,
  buttonLabel: 40,
  buttonUrl: 500,
  note: 600,
  signOff: 200,
};
// Default sign-off for a new email; the field can change it.
export const COMPOSE_EMAIL_SIGN_OFF = 'Tiago';

// The kinds of row in the super admin's activity feed (/admin/super/activity,
// lib/db/activity.js), in the order the filter chips show.
export const ACTIVITY_KINDS = [
  { key: 'signUps', label: 'Sign-ups' },
  { key: 'tips', label: 'Tips' },
  { key: 'reports', label: 'Reports' },
  { key: 'claims', label: 'Claims' },
  { key: 'slics', label: 'SLIC edits' },
  { key: 'jobs', label: 'Jobs tab' },
  { key: 'coverJobs', label: 'Cover jobs' },
  { key: 'picks', label: 'Cover picks' },
  { key: 'places', label: 'Places' },
  { key: 'support', label: 'Support' },
  { key: 'admin', label: 'Admin actions' },
  { key: 'push', label: 'Notifications' },
];

// Staff roles and the admin tools ("areas") each may use (docs/archive/STAFF-ROLES.md).
// A role is `users.role`: 'user' (every driver), 'dispatch' or 'admin'. Which
// areas a staff role has is the super admin's choice on /admin/super/admins
// (lib/db/appSettings.js); these are only the defaults. A super admin has
// every area whatever is saved. Every admin page and route checks its area
// (`getAreaSession` / `requireArea`, lib/authz.js), so a new admin page or
// route belongs to one of these, or to a new one added here.
export const STAFF_ROLES = ['admin', 'dispatch'];
export const ROLE_LABELS = { user: 'User', dispatch: 'Dispatch', admin: 'Admin' };

// The headings the /admin and /dispatch hubs put their tools under, in order.
// An area names its `group`; the super admin's own links are in 'site'.
export const TOOL_GROUPS = [
  { key: 'work', label: 'Jobs and covers' },
  { key: 'people', label: 'People' },
  { key: 'locations', label: 'Locations' },
  { key: 'site', label: 'Super admin' },
];

// In the order the hubs list their tiles under each group. A link's `blurb`
// is the line on its tile, short enough for half a phone's width; its icon is
// in components/admin/ToolTiles.jsx.
export const STAFF_AREAS = [
  {
    key: 'slics',
    group: 'locations',
    label: 'SLICs',
    description: "Add, edit and delete SLICs, their directions and PDFs, and decide drivers' route suggestions.",
    links: [
      { href: '/admin/slics', label: 'SLICs', blurb: 'Addresses, phones and directions' },
      { href: '/admin/routes', label: 'Route Suggestions', blurb: 'Directions drivers sent in' },
    ],
  },
  {
    key: 'reports',
    group: 'locations',
    label: 'SLIC reports',
    description: 'Fix or close what drivers report wrong with a SLIC.',
    links: [{ href: '/admin/reports', label: 'SLIC Reports', blurb: 'What drivers say is wrong' }],
  },
  {
    key: 'driverClaims',
    group: 'people',
    label: 'Driver claims',
    description: 'Verify drivers for Covers and answer cover list disputes.',
    links: [{ href: '/admin/driver-claims', label: 'Driver Claims', blurb: 'Verify drivers for Covers' }],
  },
  {
    key: 'comments',
    group: 'people',
    label: 'Comments',
    description: 'Every tip on one page. Edit or delete any tip, place or place comment.',
    links: [{ href: '/admin/comments', label: 'Comments', blurb: 'Every tip in one place' }],
  },
  {
    key: 'users',
    group: 'people',
    label: 'Users',
    description: 'Every account: membership, phone and password reset links.',
    links: [{ href: '/admin/users', label: 'Users', blurb: 'Accounts, roles and passwords' }],
  },
  {
    key: 'jobs',
    group: 'work',
    label: 'Jobs',
    description: 'The Jobs tab of the on-call sheet and its changes.',
    links: [{ href: '/admin/jobs', label: 'Jobs', blurb: 'Every job and what changed' }],
  },
  {
    key: 'covers',
    group: 'work',
    label: 'Covers',
    description: 'Cover jobs, drivers, lists and history, and Covers before it opens to every driver.',
    // One tile to the Covers hub, which lists its tools (COVER_TOOLS below).
    links: [
      { href: '/admin/cover', label: 'Covers', blurb: 'Jobs, drivers, lists, history' },
      // While its changes are being decided (docs/COVER-BIDDING.md,
      // "Mobile-first prototype").
      { href: '/admin/cover/prototype', label: 'Covers Prototype', blurb: 'Try the new phone layout' },
    ],
  },
  {
    key: 'gyms',
    group: 'locations',
    label: 'Planet Fitness',
    description: 'The list of truck-accessible gyms.',
    links: [{ href: '/admin/planet-fitness', label: 'Planet Fitness', blurb: 'Gyms a truck can get to' }],
  },
];
// The Covers hub's tools (/admin/cover, docs/COVER-BIDDING.md "Covers hub and
// History"), in order. A new cover page is one entry here; its status line is
// keyed by `key` in lib/db/coverHub.js, and a tool without one shows only its
// description. Every page under /admin/cover checks the Covers area itself.
export const COVER_TOOLS = [
  {
    key: 'jobs',
    href: '/admin/cover/jobs',
    label: 'Cover Jobs',
    description: "A week's cover jobs from the sheet: refresh, hide, bid day and changes.",
  },
  {
    key: 'drivers',
    href: '/admin/cover/drivers',
    label: 'Cover Drivers',
    description: "A week's cover and on-call drivers, in pick order.",
  },
  {
    key: 'lists',
    href: '/admin/cover/lists',
    label: 'Cover Lists',
    description: "Every verified driver's cover list for a week, and the most wanted jobs.",
  },
  {
    key: 'history',
    href: '/admin/cover/history',
    label: 'Cover History',
    description: 'Past weeks side by side: jobs, demand, drivers and what stands out.',
  },
  {
    key: 'reports',
    href: '/admin/cover/reports',
    label: 'Cover Reports',
    description: 'What drivers report wrong on Covers: check it, then mark it fixed or dismiss it.',
  },
];

export const STAFF_AREA_KEYS = STAFF_AREAS.map((area) => area.key);
// Admins start with every area, Dispatch with SLICs only.
export const ROLE_AREA_DEFAULTS = {
  admin: STAFF_AREA_KEYS,
  dispatch: ['slics'],
};
