'use client';

import { useState } from 'react';
import { Box, Button, DialogContent, DialogTitle, Typography } from '@mui/material';
import { TuneOutlined } from '@mui/icons-material';

import BottomSheetDialog, { BottomSheetActions } from '@/components/utility/BottomSheetDialog';
import SoftNotice from '@/components/utility/SoftNotice';
import { softContainedSx, softPressSx, softRaisedSmall } from '@/components/utility/soft';
import { CHANGES } from './changes';
import Segmented from './Segmented';

const NOW_NEW = [
  { value: 'now', label: 'Now' },
  { value: 'new', label: 'New' },
];

// What's being tried: a note at the top, and a button that floats over the
// page so a change can be switched while looking at the part it's about.
// `now` is the Set of changes shown as /covers has them today.
export default function PrototypeControls({ now, onNow, bidDay, onBidDay }) {
  const [open, setOpen] = useState(false);
  const newCount = CHANGES.length - now.size;
  const flip = (key, value) => {
    const next = new Set(now);
    if (value === 'now') next.add(key);
    else next.delete(key);
    onNow(next);
  };
  const wideSx = [softRaisedSmall, softPressSx, { flex: 1, minHeight: '3rem' }];

  return (
    <>
      <SoftNotice sx={{ maxWidth: 'none' }}>
        Covers as it could be on a phone. Tap <strong>Try the changes</strong> to switch each one between how it is
        now and the new version. The jobs are real. Your place, your call-in time, your starting list and which
        of this week&apos;s jobs are taken are made up. Nothing you do here is saved, sent or called.
        Tell Tiago what works for you and what doesn&apos;t.
      </SoftNotice>

      <Button
        onClick={() => setOpen(true)}
        aria-haspopup='dialog'
        startIcon={<TuneOutlined />}
        sx={[
          (theme) => ({
            bgcolor: 'background.default',
            boxShadow: theme.soft.overlay.light,
            ...theme.applyStyles('dark', { boxShadow: theme.soft.overlay.dark }),
            '&:hover, &.Mui-focusVisible': { bgcolor: 'background.default' },
          }),
          {
            position: 'fixed',
            right: '1rem',
            bottom: 'calc(1rem + env(safe-area-inset-bottom))',
            zIndex: 'speedDial',
            minHeight: '3rem',
            px: 2.5,
            borderRadius: 999,
          },
        ]}
      >
        Try the changes · {newCount} new
      </Button>

      <BottomSheetDialog open={open} onClose={() => setOpen(false)} aria-labelledby='prototype-changes-title'>
        <DialogTitle id='prototype-changes-title'>Try the changes</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, px: 2 }}>
          <Box sx={{ display: 'flex', gap: 1.5, pt: 0.5 }}>
            <Button onClick={() => onNow(new Set(CHANGES.map((change) => change.key)))} disabled={newCount === 0} sx={wideSx}>
              All now
            </Button>
            <Button onClick={() => onNow(new Set())} disabled={now.size === 0} sx={wideSx}>
              All new
            </Button>
          </Box>
          {CHANGES.map((change) => (
            <Box key={change.key} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700 }}>{change.label}</Typography>
                <Typography variant='body2' color='text.secondary'>
                  {change.detail}
                </Typography>
              </Box>
              <Segmented
                label={change.label}
                options={NOW_NEW}
                value={now.has(change.key) ? 'now' : 'new'}
                onChange={(value) => flip(change.key, value)}
                sx={{ flexShrink: 0 }}
              />
            </Box>
          ))}
          <Box>
            <Typography sx={{ fontWeight: 700, mb: 1 }}>Pretend it&apos;s</Typography>
            <Segmented
              label='Pretend it’s'
              options={[
                { value: 'ordinary', label: 'An ordinary day' },
                { value: 'bid', label: 'Bid day' },
              ]}
              value={bidDay ? 'bid' : 'ordinary'}
              onChange={(value) => onBidDay(value === 'bid')}
            />
          </Box>
        </DialogContent>
        <BottomSheetActions>
          <Button variant='contained' onClick={() => setOpen(false)} sx={[softContainedSx, { mt: 2 }]}>
            See it
          </Button>
        </BottomSheetActions>
      </BottomSheetDialog>
    </>
  );
}
