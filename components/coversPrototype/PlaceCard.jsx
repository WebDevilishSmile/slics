'use client';

import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { CheckCircleOutline, OutlinedFlag, PhoneOutlined } from '@mui/icons-material';

import { formatBidDay } from '@/lib/bidDay';
import { formatWeekEnding } from '@/lib/onCallSheet';
import CoverReportDialog from '@/components/covers/CoverReport';
import SoftNotice from '@/components/utility/SoftNotice';
import { softContainedSx, softPressSx, softRaised, softRaisedSmall } from '@/components/utility/soft';

// The driver's place in one small card: cover number, week, and when they
// call in. On bid day (`bidToday`) it's also where they call from.
export function PlaceCard({ name, week, spot, bidDate, bidToday, dispatch }) {
  return (
    <Box component='section' aria-label='Your place' sx={[softRaised, { borderRadius: 4, p: 2 }]}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant='h5' component='p' sx={{ fontWeight: 800 }}>
          Cover {spot.position}
        </Typography>
        <Typography sx={{ textAlign: 'right' }}>
          Call in{' '}
          <Box component='span' sx={{ fontWeight: 700, color: 'primary.main' }}>
            {bidToday ? 'today' : formatBidDay(bidDate)} at {spot.callIn}
          </Box>
        </Typography>
      </Box>
      <Typography variant='body2' color='text.secondary'>
        {name} · week ending {formatWeekEnding(week)}
      </Typography>
      {bidToday && dispatch && (
        <Button
          variant='contained'
          fullWidth
          href={`tel:${dispatch.phone}`}
          startIcon={<PhoneOutlined />}
          sx={[softContainedSx, { minHeight: '3rem', mt: 1.5 }]}
        >
          Call dispatch
        </Button>
      )}
    </Box>
  );
}

// The reference note, shorter, and still on every visit with no way to
// dismiss it. Reports aren't sent from the prototype.
export function ReferenceNote({ weekEnding }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  return (
    <>
      <SoftNotice
        sx={{ maxWidth: 'none' }}
        actions={
          sent ? (
            <Typography variant='body2' sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 1 }}>
              <CheckCircleOutline fontSize='small' color='primary' />
              Thanks. An admin will check it.
            </Typography>
          ) : (
            <Button
              startIcon={<OutlinedFlag />}
              onClick={() => setOpen(true)}
              sx={[softRaisedSmall, softPressSx, { px: 2, minHeight: '2.75rem' }]}
            >
              Report a problem
            </Button>
          )
        }
      >
        <strong>For reference only.</strong> Covers can be wrong or behind the on-call sheet. Call dispatch at
        your call-in time and check your own covers.
      </SoftNotice>
      {open && (
        <CoverReportDialog
          preview
          weekEnding={weekEnding}
          onClose={() => setOpen(false)}
          onSent={() => {
            setOpen(false);
            setSent(true);
          }}
        />
      )}
    </>
  );
}
