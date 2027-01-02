'use client';

import { Button, Typography } from '@mui/material';
import { Add, Check } from '@mui/icons-material';

import { isPicked } from '@/lib/coverBidJobRow';
import { softInset, softPressSx, softRaisedSmall } from '@/components/utility/soft';

// A job's Add button, in words. Once the job is on the list it reads "On
// list" and a tap takes it off. A job that can't be added says why in text
// instead of a tooltip, which a phone doesn't show. A taken job says nothing
// here: its row already reads "Taken".
export default function AddButton({ job, list }) {
  const on = list.has(job);
  if (!on && !list.canAdd(job)) {
    if (isPicked(job)) return null;
    return (
      <Typography variant='body2' color='text.secondary' sx={{ textAlign: 'center' }}>
        {list.full ? 'List full' : 'No job #'}
      </Typography>
    );
  }
  return (
    <Button
      onClick={() => list.toggle(job)}
      aria-label={on ? `On list: ${job.jobNumber}. Remove it` : `Add ${job.jobNumber} to your list`}
      startIcon={on ? <Check className='pop' /> : <Add />}
      sx={[
        on ? softInset : softRaisedSmall,
        softPressSx,
        { minHeight: '3rem', minWidth: '6.25rem', px: 1.5, borderRadius: 999, whiteSpace: 'nowrap', fontWeight: 600 },
      ]}
    >
      {on ? 'On list' : 'Add'}
    </Button>
  );
}
