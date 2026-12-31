'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { CloseOutlined } from '@mui/icons-material';
import { Box, Button, IconButton, Typography } from '@mui/material';

import { YEAR_CARD } from '@/constants';
import { replaceLookupUrl } from '@/lib/lookupUrl';
import SlicsMark from '@/components/utility/SlicsMark';
import { YEAR_CARD_COLORS } from '@/lib/yearCard';
import theme from '@/theme';

// Loaded on the first tap: the lookup screen doesn't need it.
const YearCardDialog = dynamic(() => import('@/components/yearCard/YearCardDialog'), { ssr: false });

// Dismissed on this device, for this year's card only. Nothing is saved to
// the account.
const STORAGE_KEY = `slics-year-card-${YEAR_CARD.year}-dismissed`;

const wasDismissed = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
};

// The year-end banner on top of /home: "Your 2026 is here", which opens the
// driver's own card (yearCard/YearCardDialog.jsx). `card` is their numbers
// from the server (lib/db/yearCard.js); app/home/page.jsx renders this only
// between the dates in YEAR_CARD (constants.js) and for a driver with enough
// lookups. It steps aside while a SLIC is up, so it's never between a driver
// and an address.
//
// The menu's "Your 2026" row (header/UserMenu.jsx) comes here with
// ?card=year, which opens the card even once the banner is dismissed.
export default function Banner({ card }) {
  // Hidden until storage is read, so a dismissed banner never flashes.
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const searchParams = useSearchParams();
  const hasSlic = Boolean(searchParams.get('slic'));
  const asked = searchParams.get('card') === 'year';

  useEffect(() => setShown(!wasDismissed()), []);

  const dismiss = () => {
    setShown(false);
    try {
      localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    } catch {
      // Storage blocked: it comes back next visit.
    }
  };

  const openCard = () => {
    setLoaded(true);
    setOpen(true);
  };

  // Then out of the URL, so a refresh or Back doesn't open it again.
  useEffect(() => {
    if (!asked) return;
    setLoaded(true);
    setOpen(true);
    replaceLookupUrl('/home');
  }, [asked]);

  const onBlue = { color: 'inherit', '&.Mui-focusVisible': { outlineColor: 'currentColor' } };

  return (
    <>
      {shown && !hasSlic && (
        <Box
          component='section'
          aria-label={`Your ${YEAR_CARD.year} in SLICs`}
          className='enter'
          sx={(t) => ({
            width: '100%',
            maxWidth: theme.layout.width.panel,
            mb: 3,
            pl: 1.5,
            pr: 0.5,
            py: 1,
            borderRadius: 3,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            color: YEAR_CARD_COLORS.ink,
            background: `linear-gradient(110deg, ${YEAR_CARD_COLORS.mid}, ${YEAR_CARD_COLORS.to})`,
            boxShadow: theme.soft.raised.light,
            ...t.applyStyles('dark', { boxShadow: theme.soft.raised.dark }),
          })}
        >
          <SlicsMark sx={{ fontSize: '1.9rem', flexShrink: 0 }} />
          <Typography sx={{ flex: 1, minWidth: 0, fontWeight: 800 }}>Your {YEAR_CARD.year} is here</Typography>
          <Button
            onClick={openCard}
            aria-haspopup='dialog'
            sx={{
              ...onBlue,
              px: 2.5,
              minHeight: '2.75rem',
              borderRadius: 999,
              flexShrink: 0,
              fontWeight: 700,
              color: YEAR_CARD_COLORS.to,
              bgcolor: YEAR_CARD_COLORS.ink,
              '&:hover': { bgcolor: YEAR_CARD_COLORS.ink },
              '&:active': { bgcolor: YEAR_CARD_COLORS.page },
            }}
          >
            See it
          </Button>
          <IconButton onClick={dismiss} aria-label='Dismiss' sx={{ ...onBlue, width: '3rem', height: '3rem' }}>
            <CloseOutlined fontSize='small' />
          </IconButton>
        </Box>
      )}
      {loaded && <YearCardDialog open={open} onClose={() => setOpen(false)} card={card} />}
    </>
  );
}
