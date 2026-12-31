import { Box, Paper, Typography } from '@mui/material';

import NoAccess from '@/components/admin/NoAccess';
import { getAreaSession } from '@/lib/authz';
import HydrationGuard from '@/components/utility/HydrationGuard';
import JobsRefreshButton from '@/components/admin/sheetJobs/JobsRefreshButton';
import SheetJobsView from '@/components/admin/sheetJobs/SheetJobsView';
import SheetSyncHealth from '@/components/admin/sheetJobs/SheetSyncHealth';
import {
  getJobChanges,
  getJobsSyncState,
  getSheetJobs,
  getUnseenJobChanges,
  serializeJobChanges,
  serializeSheetJobs,
} from '@/lib/db/sheetJobs';
import { getSheetSyncHealth } from '@/lib/db/syncState';
import { getJobChangesSeenAt } from '@/lib/db/users';
import { todayInNewYork } from '@/lib/onCallSheet';
import theme from '@/theme';

const CHANGES_PAGE = 100;

// Every job on the on-call sheet's Jobs tab and what changed between
// refreshes (docs/ON-CALL-SHEET-SYNC.md, stage 2). Reads MongoDB only; the
// Refresh button reads the sheet. Under it, whether the sheet's notifier and
// the automatic reads are working (stage 3).
async function Jobs({ searchParams }) {
  const session = await getAreaSession('jobs');
  if (!session) return <NoAccess />;

  const { view } = await searchParams;
  const seenAt = await getJobChangesSeenAt(session.user.id);
  const [jobs, changes, syncState, health, unseen] = await Promise.all([
    getSheetJobs(),
    getJobChanges({ limit: CHANGES_PAGE }),
    getJobsSyncState(),
    getSheetSyncHealth({ today: todayInNewYork() }),
    getUnseenJobChanges(seenAt),
  ]);

  return (
    <>
      <Typography variant='sectionHeading'>Jobs</Typography>

      <Paper
        variant='panel'
        sx={{
          maxWidth: theme.layout.width.page,
          minHeight: 0,
          alignItems: 'stretch',
          gap: 4,
          my: 2,
          px: { xs: 1, md: 3 },
          py: 3,
        }}
      >
        {/* Times show in the browser's time zone, so this renders client-side
            only (the server runs in UTC). */}
        <HydrationGuard>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <JobsRefreshButton
              lastSyncedAt={syncState?.lastSyncedAt ?? null}
              lastSource={syncState?.lastSource ?? null}
            />
            <SheetSyncHealth lastPingAt={health.lastPingAt} errors={health.errors} />
          </Box>
          <SheetJobsView
            jobs={serializeSheetJobs(jobs)}
            changes={serializeJobChanges(changes)}
            moreChanges={changes.length === CHANGES_PAGE}
            seenAt={seenAt}
            newCount={unseen.count}
            initialView={view === 'changes' ? 'changes' : 'jobs'}
          />
        </HydrationGuard>
      </Paper>
    </>
  );
}

export default Jobs;
