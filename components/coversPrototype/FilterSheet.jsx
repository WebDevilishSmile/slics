'use client';

import { Box, Button, DialogContent, DialogTitle, Typography } from '@mui/material';
import { ArrowDownward, ArrowUpward } from '@mui/icons-material';

import { COVER_SORTS } from '@/lib/coverJobSort';
import { DAY_FIELDS, DAY_LABELS } from '@/lib/dayFormat';
import BottomSheetDialog, { BottomSheetActions } from '@/components/utility/BottomSheetDialog';
import { softContainedSx, softPressSx, softRaisedSmall, softToggleSx } from '@/components/utility/soft';

const chipSx = [softToggleSx, { minHeight: '3rem', px: 2, borderRadius: 999 }];

function Group({ label, children }) {
  return (
    <Box role='group' aria-label={label}>
      <Typography variant='body2' color='text.secondary' sx={{ fontWeight: 600, mb: 1 }}>
        {label}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>{children}</Box>
    </Box>
  );
}

// Sort and days in a sheet at the bottom of the screen, by the thumb. The jobs
// behind it change as chips are tapped, and the button says how many there
// are. The same sorts and day rule as /covers (lib/coverJobSort.js).
export default function FilterSheet({ open, onClose, sort, onSort, days, onDays, count }) {
  const sortBy = (entry) =>
    onSort(
      sort?.key === entry.key
        ? { key: entry.key, direction: sort.direction === 'asc' ? 'desc' : 'asc' }
        : { key: entry.key, direction: entry.first },
    );
  const toggleDay = (day) => onDays(DAY_FIELDS.filter((d) => (d === day ? !days.includes(d) : days.includes(d))));

  return (
    <BottomSheetDialog open={open} onClose={onClose} aria-labelledby='prototype-filter-title'>
      <DialogTitle id='prototype-filter-title'>Sort & filter</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 3, pb: 3 }}>
        <Group label='Sort'>
          <Button aria-pressed={!sort} onClick={() => onSort(null)} sx={chipSx}>
            Sheet order
          </Button>
          {COVER_SORTS.map((entry) => {
            const on = sort?.key === entry.key;
            const Arrow = on && sort.direction === 'desc' ? ArrowDownward : ArrowUpward;
            return (
              <Button
                key={entry.key}
                aria-pressed={on}
                aria-label={on ? `${entry.label}, ${entry.words[sort.direction]}` : entry.label}
                onClick={() => sortBy(entry)}
                endIcon={on ? <Arrow fontSize='small' /> : null}
                sx={chipSx}
              >
                {entry.label}
              </Button>
            );
          })}
        </Group>
        <Group label='Works on every day picked'>
          {DAY_FIELDS.map((day) => (
            <Button key={day} aria-pressed={days.includes(day)} onClick={() => toggleDay(day)} sx={[...chipSx, { minWidth: '3.5rem', px: 1 }]}>
              {DAY_LABELS[day]}
            </Button>
          ))}
        </Group>
      </DialogContent>
      <BottomSheetActions>
        <Button variant='contained' onClick={onClose} sx={softContainedSx}>
          Show {count} job{count === 1 ? '' : 's'}
        </Button>
        <Button
          disabled={!sort && days.length === 0}
          onClick={() => {
            onSort(null);
            onDays([]);
          }}
          sx={[softRaisedSmall, softPressSx]}
        >
          Clear
        </Button>
      </BottomSheetActions>
    </BottomSheetDialog>
  );
}
