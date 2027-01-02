'use client';

import { useState } from 'react';
import dayjs from 'dayjs';
import { Box, Button, DialogContent, DialogTitle, IconButton, Typography } from '@mui/material';
import { CalendarMonthOutlined, ChevronLeft, ChevronRight } from '@mui/icons-material';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import { PickersDay } from '@mui/x-date-pickers/PickersDay';

import { addDays } from '@/lib/bidDay';
import { getUpcomingSaturday } from '@/lib/format';
import { formatWeekEnding } from '@/lib/onCallSheet';
import BottomSheetDialog, { BottomSheetActions } from '@/components/utility/BottomSheetDialog';
import { softPressSx, softRaisedSmall } from '@/components/utility/soft';

const weekOf = (day) => getUpcomingSaturday(day).format('YYYY-MM-DD');

// A day whose whole week is tinted when it's the week shown.
function WeekDay({ shownWeek, ...props }) {
  const on = weekOf(props.day) === shownWeek;
  return (
    <PickersDay
      {...props}
      selected={on}
      sx={{ borderRadius: props.day.day() === 0 ? '50% 0 0 50%' : props.day.day() === 6 ? '0 50% 50% 0' : 0, mx: 0, width: 40 }}
    />
  );
}

const arrowSx = [softRaisedSmall, softPressSx, { width: '3rem', height: '3rem', color: 'primary.main', flexShrink: 0 }];

// ‹ Week ending 1/9/2027 ›. The arrows step a week; the date opens the
// calendar in a sheet, which closes on a pick. Weeks with no jobs posted can't
// be picked there.
export default function WeekRow({ week, onWeek, minWeek, maxWeek, postedWeeks, thisWeek }) {
  const [open, setOpen] = useState(false);
  const nextWeek = addDays(thisWeek, 7);
  const which = week === thisWeek ? 'This week' : week === nextWeek ? 'Next week' : week < thisWeek ? 'Past week' : null;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <IconButton aria-label='Previous week' disabled={week <= minWeek} onClick={() => onWeek(addDays(week, -7))} sx={arrowSx}>
        <ChevronLeft />
      </IconButton>
      <Button
        onClick={() => setOpen(true)}
        aria-haspopup='dialog'
        startIcon={<CalendarMonthOutlined />}
        sx={[softPressSx, { flex: 1, minWidth: 0, minHeight: '3rem', borderRadius: 999, color: 'text.primary', lineHeight: 1.3 }]}
      >
        <Box component='span' role='status' sx={{ textAlign: 'left' }}>
          <Box component='span' sx={{ display: 'block', fontWeight: 700 }}>
            Week ending {formatWeekEnding(week)}
          </Box>
          {which && (
            <Typography component='span' variant='body2' color='text.secondary' sx={{ display: 'block' }}>
              {which}
            </Typography>
          )}
        </Box>
      </Button>
      <IconButton aria-label='Next week' disabled={week >= maxWeek} onClick={() => onWeek(addDays(week, 7))} sx={arrowSx}>
        <ChevronRight />
      </IconButton>

      <BottomSheetDialog open={open} onClose={() => setOpen(false)} aria-labelledby='prototype-week-title'>
        <DialogTitle id='prototype-week-title'>Pick a week</DialogTitle>
        <DialogContent sx={{ px: 1 }}>
          <DateCalendar
            value={dayjs(week)}
            onChange={(day, state) => {
              // Changing the month or year moves the value too; only a day picks.
              if (state !== 'finish') return;
              onWeek(weekOf(day));
              setOpen(false);
            }}
            minDate={dayjs(addDays(minWeek, -6))}
            maxDate={dayjs(maxWeek)}
            shouldDisableDate={(day) => !postedWeeks.has(weekOf(day))}
            views={['day']}
            showDaysOutsideCurrentMonth
            slots={{ day: WeekDay }}
            slotProps={{ day: { shownWeek: week } }}
          />
        </DialogContent>
        <BottomSheetActions>
          <Button onClick={() => setOpen(false)} sx={[softRaisedSmall, softPressSx]}>
            Cancel
          </Button>
        </BottomSheetActions>
      </BottomSheetDialog>
    </Box>
  );
}
