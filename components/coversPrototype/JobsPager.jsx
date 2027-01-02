'use client';

import { Box, IconButton, Typography } from '@mui/material';
import { ChevronLeft, ChevronRight } from '@mui/icons-material';

import { softPressSx, softRaisedSmall } from '@/components/utility/soft';
import { underHeader } from './StickyBar';

const arrowSx = [softRaisedSmall, softPressSx, { width: '3rem', height: '3rem', color: 'primary.main' }];

// "1–25 of 70" between previous and next. Drawn above and below the jobs, and
// not at all when they fit on one page. `where` ('top', 'bottom') tells the
// two apart for a screen reader. `stickUnder`, a height, keeps it in view that
// far below the header while the jobs scroll, so the page you're on always
// shows; not on a phone held sideways, where it would take too much of the screen.
export default function JobsPager({ ref, where, page, perPage, count, onPage, stickUnder }) {
  const pages = Math.ceil(count / perPage);
  if (pages < 2) return null;
  const first = page * perPage + 1;
  return (
    <Box
      ref={ref}
      component='nav'
      aria-label={`Pages of jobs, ${where}`}
      sx={[
        { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
        stickUnder && { '&&': { mx: -2 }, px: 2, pb: 1, bgcolor: 'background.default' },
        stickUnder &&
          ((theme) => ({
            position: 'sticky',
            ...underHeader(theme.mixins.toolbar, stickUnder),
            // Under the bar, whose filter button's shadow falls on it.
            zIndex: theme.zIndex.stickyBar - 1,
            '@media (orientation: landscape) and (max-height: 30rem)': { position: 'static' },
          })),
      ]}
    >
      <IconButton aria-label='Previous jobs' disabled={page === 0} onClick={() => onPage(page - 1)} sx={arrowSx}>
        <ChevronLeft />
      </IconButton>
      <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
        {first}–{Math.min(first + perPage - 1, count)} of {count}
      </Typography>
      <IconButton aria-label='Next jobs' disabled={page >= pages - 1} onClick={() => onPage(page + 1)} sx={arrowSx}>
        <ChevronRight />
      </IconButton>
    </Box>
  );
}
