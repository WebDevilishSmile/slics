'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CloseOutlined, IosShare } from '@mui/icons-material';
import {
  Box,
  Button,
  DialogContent,
  DialogTitle,
  IconButton,
  Switch,
  Typography,
  useMediaQuery,
} from '@mui/material';

import { YEAR_CARD } from '@/constants';
import Confetti from '@/components/support/Confetti';
import BottomSheetDialog, { BottomSheetActions } from '@/components/utility/BottomSheetDialog';
import { softContainedSx, softPressSx } from '@/components/utility/soft';
import { tapHaptic } from '@/lib/haptics';
import { LINE_ICONS, yearCardWords } from '@/lib/yearCard';
import { drawYearCard } from '@/lib/yearCardImage';

import TiltCard from './TiltCard';
import YearCardFace from './YearCardFace';

const COUNT_MS = 1100;
const FILE_NAME = `slics-${YEAR_CARD.year}.png`;

// The big number running up to its value once the card is in, slowing as it
// gets there. → the number to show.
function useCountUp(value, { ready, still }) {
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (still) {
      setShown(value);
      return undefined;
    }
    if (!ready) return undefined;
    let frame = 0;
    const start = performance.now();
    const tick = (time) => {
      const t = Math.min(1, Math.max(0, (time - start) / COUNT_MS));
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, ready, still]);
  return shown;
}

function savePicture(blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// A driver's year-end card, opened from the banner on /home (home/Banner.jsx):
// the card, which turns under a mouse or a finger, what its badges are for, a
// switch that leaves their top SLIC off it (it says where they usually run),
// and Share. What's shared
// is the picture of exactly what's on screen (lib/yearCardImage.js), made on
// the device; where the browser can't share a file, it's saved instead.
export default function YearCardDialog({ open, onClose, card }) {
  const still = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true });
  const [entered, setEntered] = useState(false);
  const [showTop, setShowTop] = useState(true);
  const [message, setMessage] = useState('');
  const stage = useRef(null);
  const { badges } = yearCardWords(card);
  // The rest of the sheet's height, which the card leaves room for.
  const rest = `${18 + (badges.length && 1.25 + badges.length * 1.5)}rem`;
  const count = useCountUp(card.lookups, { ready: entered, still });

  // Drawn ahead of the tap: a browser only opens its share sheet right after
  // one, so there's no time to draw then.
  const picture = useRef(null);
  const draw = useCallback(() => {
    picture.current = drawYearCard(card, { showTop });
    picture.current.catch(() => {}); // share() reports it
    return picture.current;
  }, [card, showTop]);
  useEffect(() => {
    if (entered) draw();
  }, [entered, draw]);

  const share = async () => {
    setMessage('');
    tapHaptic();
    let blob;
    try {
      blob = await (picture.current ?? draw());
    } catch (error) {
      console.error('Error drawing the year-end card:', error);
      picture.current = null;
      setMessage("Couldn't make the picture. Please try again.");
      return;
    }
    const files = [new File([blob], FILE_NAME, { type: 'image/png' })];
    if (navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return; // the driver closed the share sheet
      }
    }
    savePicture(blob);
    setMessage('Saved the picture to your downloads.');
  };

  return (
    <BottomSheetDialog
      open={open}
      onClose={onClose}
      aria-labelledby='year-card-title'
      TransitionProps={{
        onEntered: () => setEntered(true),
        onExited: () => {
          setEntered(false);
          setMessage('');
        },
      }}
    >
      <DialogTitle
        id='year-card-title'
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1.5, pb: 0.5, fontWeight: 800 }}
      >
        Your {YEAR_CARD.year} in SLICs
        <IconButton onClick={onClose} aria-label='Close' sx={[softPressSx, { width: '3rem', height: '3rem' }]}>
          <CloseOutlined />
        </IconButton>
      </DialogTitle>

      {/* Room around the card for it to turn in. */}
      <DialogContent
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          overflowX: 'hidden',
          pb: 1,
          // Nothing to scroll on a taller screen, so don't cut the shadow off.
          [`@media (min-height: ${badges.length ? 780 : 720}px)`]: { overflow: 'visible' },
        }}
      >
        {entered && !still && <Confetti from={stage} />}
        <TiltCard
          ref={stage}
          still={still}
          intro={entered}
          sx={{
            position: 'relative',
            zIndex: 1, // over the confetti
            flexShrink: 0,
            my: 1.5,
            // As wide as fits with the buttons on the screen too.
            width: `clamp(240px, calc((100dvh - ${rest}) * 0.6), 300px)`,
            // The badges make a short screen scroll sooner than TiltCard expects.
            ...(badges.length > 0 && !still && { '@media (max-height: 720px)': { touchAction: 'pan-y' } }),
          }}
        >
          <YearCardFace card={card} showTop={showTop} number={new Intl.NumberFormat('en-US').format(count)} />
        </TiltCard>

        {badges.length > 0 && (
          <Box component='ul' sx={{ width: 1, maxWidth: '300px', m: 0, mt: 1, p: 0, listStyle: 'none' }}>
            {badges.map(({ key, label, icon, why }) => (
              <Box component='li' key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: '1.5rem' }}>
                <Box
                  component='svg'
                  viewBox='0 0 24 24'
                  aria-hidden
                  sx={{
                    width: '1.125rem',
                    height: '1.125rem',
                    flexShrink: 0,
                    fill: 'none',
                    stroke: 'currentColor',
                    strokeWidth: 2,
                    strokeLinecap: 'round',
                    strokeLinejoin: 'round',
                    color: 'primary.main',
                  }}
                >
                  <path d={LINE_ICONS[icon]} />
                </Box>
                <Typography variant='body2'>
                  <b>{label}</b>: {why}
                </Typography>
              </Box>
            ))}
          </Box>
        )}

        {card.topSlic && (
          <Box
            component='label'
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: 1,
              maxWidth: '300px',
              minHeight: '3rem',
              mt: 1,
              cursor: 'pointer',
            }}
          >
            <Typography sx={{ fontWeight: 600 }}>Show my top SLIC</Typography>
            <Switch edge='end' checked={showTop} onChange={(event) => setShowTop(event.target.checked)} />
          </Box>
        )}
      </DialogContent>

      <BottomSheetActions>
        <Typography role='status' variant='body2' color='text.secondary' sx={{ textAlign: 'center', '&:empty': { display: 'none' } }}>
          {message}
        </Typography>
        <Button variant='contained' onClick={share} startIcon={<IosShare />} sx={softContainedSx}>
          Share
        </Button>
      </BottomSheetActions>
    </BottomSheetDialog>
  );
}
