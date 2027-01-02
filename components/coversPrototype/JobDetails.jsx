'use client';

import { useMemo, useRef } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Add, CheckCircleOutline, ChevronLeft, ChevronRight, Close, PlaylistRemove } from '@mui/icons-material';

import { isPicked } from '@/lib/coverBidJobRow';
import { coverJobStarts, jobSchedule } from '@/lib/driverWeek';
import JobSchedule from '@/components/covers/JobSchedule';
import { softContainedSx, softPressSx, softRaisedSmall } from '@/components/utility/soft';

const arrowSx = [softRaisedSmall, softPressSx, { width: '3rem', height: '3rem', color: 'primary.main', flexShrink: 0 }];

// The middle of the bottom bar: add, take off, or why neither.
function ListAction({ job, list }) {
  const sx = { flex: 1, minWidth: 0, minHeight: '3rem' };
  const says = (words) => (
    <Typography color='text.secondary' sx={{ flex: 1, textAlign: 'center', fontWeight: 600 }}>
      {words}
    </Typography>
  );
  if (!list) return says(isPicked(job) ? 'Taken' : '');
  if (list.has(job)) {
    return (
      <Button startIcon={<PlaylistRemove />} onClick={() => list.toggle(job)} sx={[softRaisedSmall, softPressSx, sx]}>
        Remove from list
      </Button>
    );
  }
  if (!list.canAdd(job)) return says(isPicked(job) ? 'Taken' : list.full ? 'Your list is full' : 'No job number');
  return (
    <Button variant='contained' startIcon={<Add />} onClick={() => list.toggle(job)} sx={[softContainedSx, sx]}>
      Add to my list
    </Button>
  );
}

// A job's week day by day, each stop a link to its SLIC, drawn as /profile and
// /jobs draw one (covers/JobSchedule.jsx). Full screen on a phone, with the
// previous and next job and Add held at the bottom, so jobs can be compared
// without closing it. `jobs` is the run being stepped through: the jobs as
// filtered, or the driver's own list. `slicsByStop` is a Map of stopKey →
// { numSlic, alpha }.
export default function JobDetails({ job, open, jobs, list, slicsByStop, onJob, onClose }) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const contentRef = useRef(null);
  const schedule = useMemo(
    () => (job ? jobSchedule({ starts: coverJobStarts(job), description: job.description, slicsByStop }) : null),
    [job, slicsByStop],
  );
  if (!job) return null;

  const index = jobs.findIndex((other) => other._id === job._id);
  const step = (by) => {
    onJob(jobs[index + by]);
    contentRef.current?.scrollTo(0, 0);
  };

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth='xs' aria-labelledby='prototype-job-title'>
      <DialogTitle id='prototype-job-title' sx={{ pr: 8 }} aria-live='polite'>
        {job.jobNumber || 'No number'}
        <Typography component='span' variant='body2' color='text.secondary' sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          {isPicked(job) && (
            <Box component='span' sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontWeight: 600 }}>
              <CheckCircleOutline sx={{ fontSize: '1rem' }} />
              Taken
            </Box>
          )}
          {job.weekHours && <span>{job.weekHours} hours a week</span>}
          {index >= 0 && (
            <span>
              {index + 1} of {jobs.length}
            </span>
          )}
        </Typography>
      </DialogTitle>
      <IconButton
        onClick={onClose}
        aria-label='Close'
        sx={[softPressSx, { position: 'absolute', top: '0.75rem', right: '0.75rem', width: '3rem', height: '3rem' }]}
      >
        <Close />
      </IconButton>
      <DialogContent ref={contentRef} sx={{ px: 2 }}>
        <JobSchedule schedule={schedule} weekEnding={job.weekEnding} />
      </DialogContent>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, pt: 1.5, pb: 'calc(1rem + env(safe-area-inset-bottom))' }}>
        <IconButton aria-label='Previous job' disabled={index <= 0} onClick={() => step(-1)} sx={arrowSx}>
          <ChevronLeft />
        </IconButton>
        <ListAction job={job} list={list} />
        <IconButton aria-label='Next job' disabled={index < 0 || index >= jobs.length - 1} onClick={() => step(1)} sx={arrowSx}>
          <ChevronRight />
        </IconButton>
      </Box>
    </Dialog>
  );
}
