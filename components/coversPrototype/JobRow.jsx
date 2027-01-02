'use client';

import { useId } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { CheckCircleOutline } from '@mui/icons-material';

import { isPicked } from '@/lib/coverBidJobRow';
import { softInset, softRaised } from '@/components/utility/soft';
import AddButton from './AddButton';
import { daysSummary, routeLine } from './words';

// One job as a short row: number and week hours, its days on one line, a line
// of route, and Add. The job number is the button that opens the details; its
// ::after stretches over the row, so the whole row takes the tap while a
// screen reader still finds a heading and two separate buttons. A taken job is
// flat and gray with the word "Taken", at full contrast (today's 55% opacity
// drops its text to about 2.3:1).
export default function JobRow({ job, list, onOpen }) {
  const summaryId = useId();
  const taken = isPicked(job);
  const route = routeLine(job);

  return (
    <Box
      component='li'
      sx={[
        taken ? softInset : softRaised,
        {
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          p: 1.5,
          pl: 2,
          borderRadius: 3,
          color: taken ? 'text.secondary' : 'text.primary',
        },
        (theme) => ({ '&:has([data-open-job]:active)': softInset(theme) }),
      ]}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 1 }}>
          <Typography variant='h6' component='h3' sx={{ fontWeight: 700, lineHeight: 1.3 }}>
            <ButtonBase
              data-open-job
              aria-haspopup='dialog'
              aria-describedby={summaryId}
              onClick={() => onOpen(job)}
              sx={{
                font: 'inherit',
                color: 'inherit',
                position: 'static',
                '&::after': { content: '""', position: 'absolute', inset: 0, borderRadius: 3 },
                '&.Mui-focusVisible': { outline: 'none' },
                '&.Mui-focusVisible::after': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
              }}
            >
              {job.jobNumber || 'No number'}
            </ButtonBase>
          </Typography>
          {job.weekHours && (
            <Typography variant='body2' color='text.secondary'>
              {job.weekHours} h
            </Typography>
          )}
          {taken && (
            <Typography
              variant='body2'
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, alignSelf: 'center', fontWeight: 600 }}
            >
              <CheckCircleOutline sx={{ fontSize: '1rem' }} />
              Taken
            </Typography>
          )}
        </Box>
        <Box id={summaryId}>
          <Typography variant='body2'>{daysSummary(job) || 'No days listed'}</Typography>
          {route && (
            <Typography variant='body2' color='text.secondary' noWrap>
              {route}
            </Typography>
          )}
        </Box>
      </Box>
      {list && (
        // Above the stretched button, so a tap here only adds.
        <Box sx={{ position: 'relative', zIndex: 1, flexShrink: 0, '&:empty': { display: 'none' } }}>
          <AddButton job={job} list={list} />
        </Box>
      )}
    </Box>
  );
}
