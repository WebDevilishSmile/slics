import dayjs from 'dayjs';
import { Alert, Box, Typography } from '@mui/material';

import NoAccess from '@/components/admin/NoAccess';
import CoversPrototype from '@/components/coversPrototype/CoversPrototype';
import { COVER_BID_MONTHS_BACK } from '@/constants';
import { getAreaSession } from '@/lib/authz';
import { bidDateFor, currentBidWeek } from '@/lib/bidDay';
import { isJobHidden, jobKey } from '@/lib/coverBidJobRow';
import { getBidDayOverrides } from '@/lib/db/coverBidDays';
import { getHiddenJobKeys } from '@/lib/db/coverBidJobHides';
import { getCoverBidJobsSince } from '@/lib/db/coverBidJobs';
import { getHubConfig } from '@/lib/db/hubConfigs';
import { getSheetJobWeekHours } from '@/lib/db/sheetJobs';
import { getSlicByNumSlic, getSlicsByAlpha } from '@/lib/db/slics';
import { getWeekReadTimes } from '@/lib/db/syncState';
import { stopKeysOf } from '@/lib/driverWeek';
import { getUpcomingSaturday } from '@/lib/format';
import { todayInNewYork } from '@/lib/onCallSheet';
import { toDriverCoverJob } from '@/lib/serializers';

// A read that only adds something: logged, and its stand-in used, if it fails.
const optional = (name, load, fallback) =>
  load().catch((error) => {
    console.error(`Error reading the ${name} for the Covers prototype:`, error);
    return fallback;
  });

// The phone-first /covers to try before any of it ships
// (docs/COVER-BIDDING.md, "Mobile-first prototype"): real jobs, exactly as
// /covers sends them to drivers (toDriverCoverJob, hidden jobs left out here),
// with a made-up place and call-in time. It only reads; the list stays in the
// page. `?now=rows,paging` names the changes shown as they are today and
// `?day=bid` pretends it's bid day. For the admins to try and give feedback
// on, so it's in the Covers area, checked before reading anything.
export const metadata = {
  title: 'Covers Prototype · SLICs',
};

export default async function CoversPrototypePage({ searchParams }) {
  const session = await getAreaSession('covers');
  if (!session) return <NoAccess />;

  const params = (await searchParams) ?? {};
  const cutoffWeek = getUpcomingSaturday(dayjs().subtract(COVER_BID_MONTHS_BACK, 'month')).format('YYYY-MM-DD');
  const today = todayInNewYork();
  const thisWeek = getUpcomingSaturday(dayjs(today)).format('YYYY-MM-DD');
  const bidWeek = currentBidWeek(today);

  let board = null;
  try {
    const [jobs, hiddenKeys, hub, overrides, weekHours] = await Promise.all([
      getCoverBidJobsSince(cutoffWeek),
      getHiddenJobKeys(cutoffWeek),
      getHubConfig(),
      optional('bid days', () => getBidDayOverrides(thisWeek), {}),
      optional('week hours', () => getSheetJobWeekHours(), new Map()),
    ]);
    const shown = jobs.filter((job) => !isJobHidden(job, hiddenKeys));
    const weeks = [...new Set(shown.map((job) => job.weekEnding))];
    const [slicsByStop, readTimes, phone] = await Promise.all([
      optional('route stops', () => getSlicsByAlpha(stopKeysOf(shown.map((job) => job.description))), new Map()),
      optional('sheet read times', () => getWeekReadTimes(weeks), {}),
      hub.dispatchNumSlic
        ? optional('dispatch phone', () => getSlicByNumSlic(hub.dispatchNumSlic).then((slic) => slic.phone || null), null)
        : null,
    ]);
    // As on /covers: the Jobs tab is as it is today, so its hours go only on
    // this week's jobs and the week being bid on.
    const hoursWeeks = new Set([thisWeek, bidWeek]);
    board = {
      jobs: shown.map((job) =>
        toDriverCoverJob(job, {
          weekHours: hoursWeeks.has(job.weekEnding) ? weekHours.get(jobKey(job.jobNumber)) : '',
        }),
      ),
      stops: [...slicsByStop],
      readTimes,
      dispatch: phone ? { name: hub.alphaSlic, phone } : null,
      bidDates: Object.fromEntries([...new Set([bidWeek, ...weeks])].map((week) => [week, bidDateFor(week, overrides)])),
      minWeekEnding: cutoffWeek,
    };
  } catch (error) {
    console.error('Error loading the Covers prototype:', error);
  }

  return (
    <>
      <Typography variant='sectionHeading'>Covers prototype</Typography>
      {board ? (
        <CoversPrototype
          {...board}
          name={session.user.name ?? ''}
          today={today}
          thisWeek={thisWeek}
          bidWeek={bidWeek}
          initialNow={typeof params.now === 'string' ? params.now.split(',') : []}
          initialBidDay={params.day === 'bid'}
          profileHref={`/profile/${session.user.id}`}
        />
      ) : (
        <Box sx={{ mt: 3 }}>
          <Alert severity='error'>Couldn&apos;t load the cover jobs. Try again in a moment.</Alert>
        </Box>
      )}
    </>
  );
}
