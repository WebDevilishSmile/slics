'use client';

import { Box } from '@mui/material';

import Segmented from './Segmented';

// The header's height at each size (MUI's toolbar mixin, which the header
// uses), as `top`, so the bar stops under the fixed header and not behind it.
// `below` is the height of anything already stuck between the two.
export const underHeader = (rules, below = '0px') =>
  Object.fromEntries(
    Object.entries(rules).map(([key, value]) => {
      if (typeof value === 'object') return [key, underHeader(value, below)];
      if (key !== 'minHeight') return [key, value];
      return ['top', `calc(${typeof value === 'number' ? `${value}px` : value} + ${below})`];
    }),
  );

// The bar's own height: its padding and its track's around a 2.75rem button
// (Segmented), for the pager that sticks under it.
export const BAR_HEIGHT = '(24px + 2.75rem)';

// "Jobs · 70 | Your list · 4" and, beside it, the filter button (`children`).
// `stick` is off beside today's own sticky week bar, which it would collide with.
export default function StickyBar({ view, onView, jobCount, listCount, stick, children }) {
  return (
    <Box
      sx={[
        { display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1, bgcolor: 'background.default' },
        // Out to the screen's edges; && outranks the margin reset a Stack puts on its children.
        { '&&': { mx: -2 } },
        stick && ((theme) => ({ position: 'sticky', ...underHeader(theme.mixins.toolbar) })),
        stick && { zIndex: 'stickyBar' },
      ]}
    >
      <Segmented
        label='Show'
        value={view}
        onChange={onView}
        options={[
          { value: 'jobs', label: `Jobs · ${jobCount}` },
          { value: 'list', label: `Your list · ${listCount}` },
        ]}
        sx={{ flex: 1 }}
      />
      {children}
    </Box>
  );
}
