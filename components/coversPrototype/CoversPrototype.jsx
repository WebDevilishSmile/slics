'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Box, Button, IconButton, Skeleton, Snackbar, Stack, TablePagination, TextField, Typography } from '@mui/material';
import { Tune } from '@mui/icons-material';
import { visuallyHidden } from '@mui/utils';

import { bidDateFor } from '@/lib/bidDay';
import { isPicked, jobKey } from '@/lib/coverBidJobRow';
import { visibleCoverJobs } from '@/lib/coverJobSort';
import { getUpcomingSaturday } from '@/lib/format';
import { formatWeekEnding } from '@/lib/onCallSheet';
import CoverBidJobCard from '@/components/coverBidJobs/CoverBidJobCard';
import CoverBidJobDetailDialog from '@/components/coverBidJobs/CoverBidJobDetailDialog';
import { filterBarSx } from '@/components/coverBidJobs/jobGrid';
import JobFilters from '@/components/coverBidJobs/JobFilters';
import CoverCalendar from '@/components/covers/Calendar';
import CoverList from '@/components/covers/CoverList';
import CoversDisclaimer from '@/components/covers/CoversDisclaimer';
import MyCoverWeeks from '@/components/covers/MyCoverWeeks';
import HydrationGuard from '@/components/utility/HydrationGuard';
import SoftNotice from '@/components/utility/SoftNotice';
import { softInputSx, softPressSx, softRaised, softRaisedSmall } from '@/components/utility/soft';
import { CHANGES } from './changes';
import FilterSheet from './FilterSheet';
import JobDetails from './JobDetails';
import JobRow from './JobRow';
import JobsPager from './JobsPager';
import { PlaceCard, ReferenceNote } from './PlaceCard';
import PrototypeControls from './PrototypeControls';
import Segmented from './Segmented';
import StickyBar, { BAR_HEIGHT } from './StickyBar';
import { usePrototypeList } from './usePrototypeList';
import WeekRow from './WeekRow';

dayjs.extend(relativeTime);

// A phone's width, whatever the screen. Not the layout.width scale: this is a
// picture of a phone.
const PHONE_WIDTH = '26.875rem';
const PER_PAGE = { now: 50, new: 25 };
// Made up: never a real driver's place.
const SPOT = { kind: 'cover', position: 7, status: 'numbered', callIn: '9:15', job: '' };

const headerHeight = () => document.querySelector('header')?.offsetHeight ?? 56;

// /covers on a phone with the phone-first changes, each of which can be put
// back to how it is today (docs/COVER-BIDDING.md, "Mobile-first prototype").
// The "now" side is the live page's own components, unchanged, in the live
// page's order; its phone layout only, since the column is a phone's width.
// Nothing is saved: the list is usePrototypeList, a report isn't sent, and a
// tap on the dispatch number says so and doesn't dial.
// `initialNow`: changes to start as they are today (`?now=`); `initialBidDay`
// (`?day=bid`) pretends today is the bid day.
function Board({
  jobs: realJobs,
  stops,
  readTimes,
  dispatch,
  bidDates,
  minWeekEnding,
  name,
  today,
  thisWeek,
  bidWeek,
  initialNow,
  initialBidDay,
  profileHref,
}) {
  const [now, setNow] = useState(() => new Set(CHANGES.map((change) => change.key).filter((key) => initialNow.includes(key))));
  const [bidDay, setBidDay] = useState(initialBidDay);
  const is = (key) => !now.has(key);

  const postedWeeks = useMemo(() => new Set(realJobs.map((job) => job.weekEnding)), [realJobs]);
  const newestWeek = [...postedWeeks].sort().at(-1) ?? bidWeek;
  // The week bid on this week, as /covers opens; the newest posted one while
  // its jobs aren't up, so there's something to try.
  const startWeek = postedWeeks.has(bidWeek) ? bidWeek : newestWeek;
  // Once a week's bidding is done every job in it is taken, which leaves
  // nothing to add. So for the week it opens on, one job in three is taken,
  // whatever the sheet says; PrototypeControls says so.
  const jobs = useMemo(() => {
    let at = 0;
    return realJobs.map((job) => (job.weekEnding === startWeek ? { ...job, picked: at++ % 3 === 0 } : job));
  }, [realJobs, startWeek]);
  const [week, setWeek] = useState(startWeek);
  const weekJobs = useMemo(() => jobs.filter((job) => job.weekEnding === week), [jobs, week]);
  const posted = weekJobs.length > 0;
  const editable = posted && (week >= thisWeek || week === startWeek);

  // Three open jobs to start with, so the list has something to move around.
  const [initialLists] = useState(() => ({
    [startWeek]: jobs
      .filter((job) => job.weekEnding === startWeek && !isPicked(job) && jobKey(job.jobNumber))
      .slice(0, 3)
      .map((job) => ({ jobKey: jobKey(job.jobNumber), jobNumber: job.jobNumber.trim() })),
  }));
  const list = usePrototypeList({ week, weekJobs, editable, initialLists });
  const hasList = editable || list.entries.length > 0;

  const [view, setView] = useState(initialBidDay && initialLists[startWeek].length > 0 ? 'list' : 'jobs');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(null);
  const [openOnly, setOpenOnly] = useState(false);
  const [days, setDays] = useState([]);
  const [page, setPage] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [notice, setNotice] = useState('');
  // The job whose details show. Kept after closing, so the dialog doesn't
  // empty while it fades. `from`: which run previous and next step through.
  const [detail, setDetail] = useState({ job: null, open: false, from: 'jobs' });
  const resetting = (set) => (value) => {
    set(value);
    setPage(0);
  };

  const slicsByStop = useMemo(() => new Map(stops), [stops]);
  const jobsByKey = useMemo(() => {
    const byKey = new Map();
    for (const job of weekJobs) {
      const key = jobKey(job.jobNumber);
      if (key && !byKey.has(key)) byKey.set(key, job);
    }
    return byKey;
  }, [weekJobs]);

  // Every job the search and days leave, for the Open / All counts.
  const matching = visibleCoverJobs(weekJobs, { search, days, sort, isPicked });
  const openJobs = matching.filter((job) => !isPicked(job));
  const shown = openOnly ? openJobs : matching;
  const perPage = is('paging') ? PER_PAGE.new : PER_PAGE.now;
  const lastPage = Math.max(0, Math.ceil(shown.length / perPage) - 1);
  const currentPage = Math.min(page, lastPage);
  const pageJobs = shown.slice(currentPage * perPage, (currentPage + 1) * perPage);

  const bidDate = bidDay ? today : bidDates[week] ?? bidDateFor(week);
  const placeBidDate = bidDay ? today : bidDates[bidWeek];

  // The choices live in the address, so a reload keeps them.
  const remember = (nextNow, nextBidDay) => {
    const params = new URLSearchParams();
    if (nextNow.size) params.set('now', [...nextNow].join(','));
    if (nextBidDay) params.set('day', 'bid');
    const query = params.toString().replaceAll('%2C', ',');
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  };

  // Each view comes back where it was left. One not seen yet stays put, or
  // starts at its top, just under the bar, if the bar is stuck.
  const barTop = useRef(null);
  const leftAt = useRef({});
  const switchedAt = useRef(null);
  const switchView = (next) => {
    if (next === view) return;
    leftAt.current[view] = window.scrollY;
    switchedAt.current = window.scrollY;
    setView(next);
  };
  useLayoutEffect(() => {
    const from = switchedAt.current;
    switchedAt.current = null;
    if (from === null || !barTop.current) return;
    const stuckAt = barTop.current.getBoundingClientRect().top + window.scrollY - headerHeight();
    const back = leftAt.current[view] ?? Math.min(from, stuckAt);
    window.scrollTo({ top: back, behavior: 'instant' });
  }, [view]);

  // The pager above the jobs stays in view under the bar. Not beside today's
  // sticky week bar, which it would collide with.
  const pagerSticks = is('paging') && is('week');

  // A new page starts at its first job, right under the pager where it sticks,
  // so the arrows don't move from under a thumb. Where the pager doesn't stick,
  // only the one under the jobs moves the page, up to the heading.
  const jobsHeading = useRef(null);
  const topPager = useRef(null);
  const jobRows = useRef(null);
  const turnedFrom = useRef(null);
  const turnPage = (next, where) => {
    turnedFrom.current = where;
    setPage(next);
  };
  useEffect(() => {
    const from = turnedFrom.current;
    turnedFrom.current = null;
    if (!from) return;
    if (from === 'bottom') jobsHeading.current?.focus({ preventScroll: true });
    if (pagerSticks && topPager.current && jobRows.current) {
      const gap = parseFloat(getComputedStyle(jobRows.current).marginTop);
      const stuckTo = parseFloat(getComputedStyle(topPager.current).top) + topPager.current.offsetHeight + gap;
      const firstJob = jobRows.current.getBoundingClientRect().top + window.scrollY - stuckTo;
      if (window.scrollY > firstJob) window.scrollTo({ top: firstJob, behavior: 'instant' });
    } else if (from === 'bottom') {
      jobsHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [currentPage, pagerSticks]);

  const selectWeek = (next) => {
    setWeek(next);
    setPage(0);
    leftAt.current = {};
  };
  const changeBidDay = (on) => {
    setBidDay(on);
    if (on && list.openCount > 0) switchView('list');
    remember(now, on);
  };
  const openJob = (job, from = 'jobs') => setDetail({ job, open: true, from });
  const closeJob = () => setDetail((current) => ({ ...current, open: false }));

  // Catches taps before the live components see them: a dispatch link doesn't
  // dial, and with the new details on, a job tapped on the list (whose own
  // dialog is the current one) opens the new one.
  const catchTap = (event) => {
    if (event.target.closest?.('a[href^="tel:"]')) {
      event.preventDefault();
      setNotice('This would call dispatch. The prototype doesn’t dial.');
    }
  };
  const catchListTap = (event) => {
    if (!is('details')) return;
    const button = event.target.closest('ol button[aria-haspopup="dialog"]');
    if (!button) return;
    const at = [...button.closest('ol').querySelectorAll('button[aria-haspopup="dialog"]')].indexOf(button);
    const entry = list.entries.filter((item) => item.status === 'open')[at];
    const job = entry && jobsByKey.get(entry.jobKey);
    if (!job) return;
    event.stopPropagation();
    openJob(job, 'list');
  };
  const detailRun =
    detail.from === 'list'
      ? list.entries.filter((entry) => entry.status === 'open').map((entry) => jobsByKey.get(entry.jobKey)).filter(Boolean)
      : shown;

  const searchField = (
    <TextField
      placeholder='Search job # or description'
      value={search}
      onChange={(event) => resetting(setSearch)(event.target.value)}
      fullWidth
      sx={softInputSx}
      slotProps={{ htmlInput: { 'aria-label': 'Search job # or description' } }}
    />
  );
  const filtersOn = (sort ? 1 : 0) + (days.length ? 1 : 0);
  const filterButton = (
    <IconButton
      onClick={() => setFiltersOpen(true)}
      aria-label={`Sort and filter${filtersOn ? `, ${filtersOn} on` : ''}`}
      aria-haspopup='dialog'
      sx={[softRaisedSmall, softPressSx, { width: '3rem', height: '3rem', flexShrink: 0, color: 'primary.main', typography: 'body2', fontWeight: 700 }]}
    >
      <Tune fontSize='small' />
      {filtersOn > 0 && <span aria-hidden='true'>{filtersOn}</span>}
    </IconButton>
  );
  const countWords = `${shown.length !== weekJobs.length ? `${shown.length} of ${weekJobs.length}` : shown.length} job${weekJobs.length === 1 ? '' : 's'}`;

  const note = is('top') ? (
    <ReferenceNote key={week} weekEnding={week} />
  ) : (
    <CoversDisclaimer key={week} weekEnding={week} preview />
  );

  const listSection = hasList && (
    <Box
      onClickCapture={catchListTap}
      // On its own, the list doesn't need a card around it, and its rows get
      // the width back.
      sx={is('views') ? { '& > section': { p: 0, my: 1, boxShadow: 'none' } } : undefined}
    >
      <CoverList
        weekEnding={week}
        entries={list.entries}
        jobsByKey={jobsByKey}
        editable={editable}
        offList={false}
        saving={false}
        error={null}
        announcement=''
        callIn={editable ? SPOT.callIn : null}
        bidDate={bidDate}
        dispatch={dispatch}
        profileHref={profileHref}
        onMoveTo={list.moveTo}
        onRemove={list.remove}
        lastMoved={list.lastMoved}
        onMovedShown={list.clearMoved}
        undo={list.undo}
        onUndo={list.undoRemove}
      />
    </Box>
  );

  const jobsSection = (
    <Stack component='section' aria-labelledby='prototype-jobs' spacing={2}>
      {/* Today's page has no heading here, so it's only for a screen reader then. */}
      <Box sx={is('week') || is('views') ? { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2 } : visuallyHidden}>
        <Typography
          id='prototype-jobs'
          ref={jobsHeading}
          tabIndex={-1}
          variant='h5'
          component='h2'
          sx={{ fontWeight: 800, scrollMarginTop: '9rem', outline: 'none' }}
        >
          Jobs
        </Typography>
        {is('week') && posted && (
          <Typography variant='body2' color='text.secondary' role='status'>
            {countWords}
          </Typography>
        )}
      </Box>

      {is('top') && readTimes[week] && (
        <Typography variant='body2' color='text.secondary' sx={{ '&&': { mt: 0.5 } }}>
          On-call sheet last read {dayjs(readTimes[week]).fromNow()}
        </Typography>
      )}

      {!posted ? (
        <SoftNotice sx={{ maxWidth: 'none' }}>
          Cover bid jobs for the week ending {formatWeekEnding(week)} have not been posted yet.
        </SoftNotice>
      ) : (
        <>
          {is('week') && searchField}
          {is('filters') ? (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Segmented
                label='Jobs to show'
                value={openOnly ? 'open' : 'all'}
                onChange={(value) => resetting(setOpenOnly)(value === 'open')}
                options={[
                  { value: 'open', label: `Open ${openJobs.length}` },
                  { value: 'all', label: `All ${matching.length}` },
                ]}
                sx={{ flex: 1 }}
              />
              {!is('views') && filterButton}
            </Box>
          ) : (
            <JobFilters
              sort={sort}
              onSort={resetting(setSort)}
              openOnly={openOnly}
              onOpenOnly={resetting(setOpenOnly)}
              days={days}
              onDays={resetting(setDays)}
            />
          )}

          {is('paging') && (
            <JobsPager
              ref={topPager}
              where='top'
              page={currentPage}
              perPage={perPage}
              count={shown.length}
              onPage={(next) => turnPage(next, 'top')}
              stickUnder={pagerSticks && (is('views') ? BAR_HEIGHT : '0px')}
            />
          )}

          {shown.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 3 }}>
              <Typography color='text.secondary'>No jobs match your search or filters.</Typography>
              <Button
                onClick={() => {
                  setSearch('');
                  setDays([]);
                  setOpenOnly(false);
                }}
                sx={[softRaisedSmall, softPressSx, { mt: 2, px: 2.5, minHeight: '3rem' }]}
              >
                Show every job
              </Button>
            </Box>
          ) : is('rows') ? (
            <Stack ref={jobRows} component='ul' spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {pageJobs.map((job) => (
                <JobRow key={job._id} job={job} list={list.controls} onOpen={openJob} />
              ))}
            </Stack>
          ) : (
            <Stack ref={jobRows} spacing={2.5}>
              {pageJobs.map((job) => (
                <CoverBidJobCard key={job._id} job={job} onSelect={openJob} list={list.controls} />
              ))}
            </Stack>
          )}

          {is('paging') ? (
            <JobsPager where='bottom' page={currentPage} perPage={perPage} count={shown.length} onPage={(next) => turnPage(next, 'bottom')} />
          ) : (
            <TablePagination
              component='div'
              count={shown.length}
              page={currentPage}
              onPageChange={(_, next) => setPage(next)}
              rowsPerPage={perPage}
              rowsPerPageOptions={[]}
            />
          )}
        </>
      )}
    </Stack>
  );

  return (
    <Stack onClickCapture={catchTap} spacing={2} sx={{ width: '100%' }}>
      <PrototypeControls
        now={now}
        onNow={(next) => {
          setNow(next);
          setPage(0);
          remember(next, bidDay);
        }}
        bidDay={bidDay}
        onBidDay={changeBidDay}
      />

      {is('top') ? (
        <PlaceCard name={name} week={bidWeek} spot={SPOT} bidDate={placeBidDate} bidToday={bidDay} dispatch={dispatch} />
      ) : (
        <MyCoverWeeks
          name={name}
          driverName={name}
          week={{ weekEnding: bidWeek, bidDate: placeBidDate, posted: true, spot: SPOT }}
          offWeeks={[]}
          dispute={null}
          jobCode={null}
        />
      )}

      {is('week') ? (
        <WeekRow
          week={week}
          onWeek={selectWeek}
          minWeek={minWeekEnding}
          maxWeek={newestWeek > bidWeek ? newestWeek : bidWeek}
          postedWeeks={postedWeeks}
          thisWeek={thisWeek}
        />
      ) : (
        <Box sx={filterBarSx}>
          <CoverCalendar
            value={dayjs(week)}
            setValue={(day) => selectWeek(getUpcomingSaturday(day).format('YYYY-MM-DD'))}
            postedWeeks={postedWeeks}
            minDate={dayjs(minWeekEnding).startOf('week')}
          />
          {searchField}
        </Box>
      )}
      {!is('week') && (
        <Box sx={{ px: 2 }}>
          <Typography variant='caption' color='text.secondary' display='block'>
            Today is {dayjs(today).format('MM/DD/YYYY')}
          </Typography>
          {posted && (
            <Typography variant='caption' color='text.secondary' display='block' role='status'>
              {countWords} found for the week ending {dayjs(week).format('MM/DD/YYYY')}
            </Typography>
          )}
        </Box>
      )}

      {note}

      {is('views') && (
        <>
          <Box ref={barTop} sx={{ height: 0 }} />
          <StickyBar view={view} onView={switchView} jobCount={weekJobs.length} listCount={list.openCount} stick={is('week')}>
            {is('filters') && view === 'jobs' && posted && filterButton}
          </StickyBar>
        </>
      )}
      {is('views') ? (
        // Tall enough that a short list doesn't pull the page, and the bar, down.
        <Box sx={{ minHeight: '85dvh' }}>
          {view === 'jobs'
            ? jobsSection
            : listSection || <Typography color='text.secondary'>No list for this week.</Typography>}
        </Box>
      ) : (
        <>
          {listSection}
          {jobsSection}
        </>
      )}

      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        sort={sort}
        onSort={resetting(setSort)}
        days={days}
        onDays={resetting(setDays)}
        count={shown.length}
      />
      {is('details') ? (
        <JobDetails
          job={detail.job}
          open={detail.open}
          jobs={detailRun}
          list={list.controls}
          slicsByStop={slicsByStop}
          onJob={(job) => openJob(job, detail.from)}
          onClose={closeJob}
        />
      ) : (
        <CoverBidJobDetailDialog job={detail.job} open={detail.open} onClose={closeJob} list={list.controls} />
      )}

      {/* Here, not in the list, so it's heard while the jobs are showing. */}
      <Box aria-live='polite' sx={visuallyHidden}>
        {list.announcement}
      </Box>
      <Snackbar open={Boolean(notice)} message={notice} onClose={() => setNotice('')} />
    </Stack>
  );
}

// Shaped like the place card, the note and a few rows.
function BoardSkeleton() {
  return (
    <Stack spacing={2} aria-busy='true' aria-label='Loading'>
      {['6rem', '5rem', '9rem', '5.5rem', '5.5rem', '5.5rem'].map((height, index) => (
        <Box key={index} sx={[softRaised, { borderRadius: 4, p: 2, height }]}>
          <Skeleton variant='text' sx={{ width: '45%' }} />
          <Skeleton variant='text' />
        </Box>
      ))}
    </Stack>
  );
}

export default function CoversPrototype(props) {
  return (
    <Box sx={{ width: '100%', maxWidth: PHONE_WIDTH, mx: 'auto', mt: 3, pb: 6 }}>
      <HydrationGuard fallback={<BoardSkeleton />}>
        <Board {...props} />
      </HydrationGuard>
    </Box>
  );
}
