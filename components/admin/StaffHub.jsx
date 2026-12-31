import { Box } from '@mui/material';

import ToolTiles from '@/components/admin/ToolTiles';
import CoverJobChangesNotice from '@/components/admin/coverBidJobs/CoverJobChangesNotice';
import CoverReportsNotice from '@/components/admin/coverReports/CoverReportsNotice';
import DriverClaimsNotice from '@/components/admin/driverClaims/DriverClaimsNotice';
import JobChangesNotice from '@/components/admin/sheetJobs/JobChangesNotice';
import SlicReportsNotice from '@/components/admin/slicReports/SlicReportsNotice';
import RouteSuggestionsNotice from '@/components/admin/routeSuggestions/RouteSuggestionsNotice';
import HomeBaseRequestsNotice from '@/components/admin/users/HomeBaseRequestsNotice';
import LockedOutNotice from '@/components/admin/users/LockedOutNotice';
import { countLockedOut } from '@/lib/db/lockedOut';
import { countHomeBaseRequests } from '@/lib/db/homeBase';
import { getOpenRouteSuggestionSummary } from '@/lib/db/routeSuggestions';
import { getOpenDisputeCount } from '@/lib/db/coverDisputes';
import { getOpenCoverReportSummary } from '@/lib/db/coverReports';
import { getUnseenCoverJobChanges } from '@/lib/db/coverJobChanges';
import { getPendingClaimCount } from '@/lib/db/driverClaims';
import { getUnseenJobChanges } from '@/lib/db/sheetJobs';
import { getOpenReportSummary } from '@/lib/db/slicReports';
import { getCoverChangesSeenAt, getJobChangesSeenAt } from '@/lib/db/users';
import { TOOL_GROUPS } from '@/constants';
import { areaEntries } from '@/lib/staffAreas';

// Jobs-tab changes this account hasn't seen, for the banner. A failure only
// hides the banner: a hub must always load.
async function unseenJobChanges(userId) {
  try {
    return await getUnseenJobChanges(await getJobChangesSeenAt(userId));
  } catch (error) {
    console.error('Error loading unseen job changes for a staff hub:', error);
    return { count: 0, jobs: [], latest: [] };
  }
}

// Cover-tab changes this account hasn't seen, for theirs. Same rule: a failure
// only hides it.
async function unseenCoverJobChanges(userId) {
  try {
    return await getUnseenCoverJobChanges(await getCoverChangesSeenAt(userId));
  } catch (error) {
    console.error('Error loading unseen cover job changes for a staff hub:', error);
    return { count: 0, latest: [], week: null };
  }
}

// Open driver reports on SLICs, for their banner. Same rule.
async function openReports() {
  try {
    return await getOpenReportSummary();
  } catch (error) {
    console.error('Error loading open SLIC reports for a staff hub:', error);
    return { count: 0, slics: [] };
  }
}

// Drivers' open route suggestions (docs/SLIC-DIRECTIONS.md), for their
// banner. Same rule.
async function openRouteSuggestions() {
  try {
    return await getOpenRouteSuggestionSummary();
  } catch (error) {
    console.error('Error loading open route suggestions for a staff hub:', error);
    return { count: 0, slics: [] };
  }
}

// Open driver reports on Covers, for their banner. Same rule.
async function openCoverReports() {
  try {
    return await getOpenCoverReportSummary();
  } catch (error) {
    console.error('Error loading open cover reports for a staff hub:', error);
    return { count: 0, weeks: [] };
  }
}

// Driver claims waiting for a decision, for their banner. Same rule.
async function pendingClaims() {
  try {
    return await getPendingClaimCount();
  } catch (error) {
    console.error('Error counting driver claims for a staff hub:', error);
    return 0;
  }
}

// Open cover list disputes, which share the claims banner. Same rule.
async function openDisputes() {
  try {
    return await getOpenDisputeCount();
  } catch (error) {
    console.error('Error counting cover disputes for a staff hub:', error);
    return 0;
  }
}

// Home building changes drivers asked for (docs/MULTI-HUB.md "Home base"),
// for their banner. Same rule.
async function homeBaseRequests() {
  try {
    return await countHomeBaseRequests();
  } catch (error) {
    console.error('Error counting home building requests for a staff hub:', error);
    return 0;
  }
}

// Drivers who can't get into their other account (docs/ACCOUNT-MERGE.md
// stage 4), for the super admin's banner. Same rule.
async function lockedOutDrivers() {
  try {
    return await countLockedOut();
  } catch (error) {
    console.error('Error counting locked-out drivers for a staff hub:', error);
    return 0;
  }
}

// The banners and tools of a staff hub, /admin or /dispatch
// (docs/archive/STAFF-ROLES.md), for the areas (keys) given: each area's links
// as tiles under its group (TOOL_GROUPS), with how many are waiting on the
// tile, and each banner read only when its area is there. `extraLinks` are the
// last group (the super admin's hub and Email). `superAdmin` adds the banner
// only they can act on.
export default async function StaffHub({ areas, userId, extraLinks = [], label, superAdmin = false }) {
  const has = (key) => areas.includes(key);
  const [jobChanges, coverJobChanges, reports, claims, disputes, coverReports, routeSuggestions, buildingChanges, lockedOut] = await Promise.all([
    has('jobs') ? unseenJobChanges(userId) : null,
    has('covers') ? unseenCoverJobChanges(userId) : null,
    has('reports') ? openReports() : null,
    has('driverClaims') ? pendingClaims() : 0,
    has('driverClaims') ? openDisputes() : 0,
    has('covers') ? openCoverReports() : null,
    has('slics') ? openRouteSuggestions() : null,
    has('users') ? homeBaseRequests() : 0,
    superAdmin ? lockedOutDrivers() : 0,
  ]);
  const entries = areaEntries(areas);
  const groups = TOOL_GROUPS.map((group) => ({
    ...group,
    links:
      group.key === 'site'
        ? extraLinks
        : entries.filter((area) => area.group === group.key).flatMap((area) => area.links),
  })).filter((group) => group.links.length > 0);
  // What the banners above say, short, on the tile that opens it.
  const open = (count) => (count ? `${count} open` : null);
  const status = {
    '/admin/routes': open(routeSuggestions?.count),
    '/admin/reports': open(reports?.count),
    '/admin/driver-claims': open(claims + disputes),
    '/admin/users':
      [lockedOut && `${lockedOut} locked out`, buildingChanges && `${buildingChanges} asked to change building`]
        .filter(Boolean)
        .join(' · ') || null,
    '/admin/jobs': jobChanges?.count ? `${jobChanges.count} new` : null,
    '/admin/cover':
      [
        coverReports?.count && `${coverReports.count} reported`,
        coverJobChanges?.count && `${coverJobChanges.count} new`,
      ]
        .filter(Boolean)
        .join(' · ') || null,
  };

  return (
    <>
      {/* Side by side when wide; nothing at all when no banner has anything
          to say (each renders null then). */}
      <Box
        sx={{
          width: '100%',
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
          gap: { xs: 2, sm: 2.5 },
          alignItems: 'start',
          '&:empty': { display: 'none' },
          '& > *': { maxWidth: 'none' },
        }}
      >
        {reports && <SlicReportsNotice {...reports} />}
        {routeSuggestions && <RouteSuggestionsNotice {...routeSuggestions} />}
        {coverReports && <CoverReportsNotice {...coverReports} />}
        {has('driverClaims') && <DriverClaimsNotice count={claims} disputes={disputes} />}
        {superAdmin && <LockedOutNotice count={lockedOut} />}
        {has('users') && <HomeBaseRequestsNotice count={buildingChanges} />}
        {jobChanges && <JobChangesNotice {...jobChanges} />}
        {coverJobChanges && <CoverJobChangesNotice {...coverJobChanges} />}
      </Box>
      {groups.length > 0 && <ToolTiles groups={groups} status={status} label={label} />}
    </>
  );
}
