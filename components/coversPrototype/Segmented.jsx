'use client';

import { Box, Button } from '@mui/material';

import { softInset, softPressSx, softRaisedSmall } from '@/components/utility/soft';

// One choice out of a few, side by side in a pressed-in track: the chosen one
// stands up in brand blue. `options`: [{ value, label }].
export default function Segmented({ label, options, value, onChange, sx }) {
  return (
    <Box
      role='group'
      aria-label={label}
      sx={[softInset, { display: 'flex', gap: 0.5, p: 0.5, borderRadius: 999, minWidth: 0 }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Button
            key={option.value}
            aria-pressed={on}
            onClick={() => onChange(option.value)}
            sx={[
              softPressSx,
              {
                flex: 1,
                minWidth: 0,
                minHeight: '2.75rem',
                px: 1.5,
                borderRadius: 999,
                whiteSpace: 'nowrap',
                color: on ? 'primary.main' : 'text.secondary',
                fontWeight: on ? 700 : 500,
              },
              // Raised, not pressed in: the track is already the well.
              on && ((theme) => ({ '&, &[aria-pressed="true"]': softRaisedSmall(theme) })),
            ]}
          >
            {option.label}
          </Button>
        );
      })}
    </Box>
  );
}
