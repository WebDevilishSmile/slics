'use client';

import { Box, IconButton, Typography } from '@mui/material';
import { ChevronLeft, ChevronRight } from '@mui/icons-material';

import { softPressSx, softRaisedSmall } from '@/components/utility/soft';

const arrowSx = [softRaisedSmall, softPressSx, { width: '3rem', height: '3rem', color: 'primary.main' }];

// "1–25 of 70" between previous and next. Drawn above and below the jobs, and
// not at all when they fit on one page. `where` ('top', 'bottom') tells the
// two apart for a screen reader.
export default function JobsPager({ where, page, perPage, count, onPage }) {
  const pages = Math.ceil(count / perPage);
  if (pages < 2) return null;
  const first = page * perPage + 1;
  return (
    <Box
      component='nav'
      aria-label={`Pages of jobs, ${where}`}
      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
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
