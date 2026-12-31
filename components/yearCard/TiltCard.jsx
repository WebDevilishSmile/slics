'use client';

import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';

// A card that turns in 3D under a mouse or a finger, with a light where the
// pointer is: the corner under the pointer presses away, the text lifts off
// the card, and it settles flat again when the pointer leaves. `intro` turns
// it once by itself as it arrives, to show that it moves. `still` (reduced
// motion) keeps it flat, with no light.
//
// The pointer is read on the outer box, which never turns, so the card can't
// slip out from under it. Every frame is written straight to the card's style,
// with no React render: the transform, and the variables its face reads
// (`--light`, `--light-x`, `--light-y`, `--lift`; yearCard/YearCardFace.jsx).

const MAX_TILT = 15; // degrees, at the card's edge
// How quickly the card follows, per second: sharp under the pointer, softer on
// the way back.
const FOLLOW = 14;
const SETTLE = 5;
const INTRO_MS = 1300;

const clamp = (value) => Math.max(-1, Math.min(1, value));

function startTilt(stage, card, intro) {
  // -1 to 1 across the card and down it, and how lit it is (0 to 1).
  const now = { x: 0, y: 0, lit: 0 };
  // The light stays where the pointer left while it fades.
  const light = { x: 0, y: 0 };
  let to = { x: 0, y: 0, lit: 0 };
  let rate = SETTLE;
  let introEnds = 0;
  let introStart = 0;
  let frame = 0;
  let last = 0;

  const paint = () => {
    const percent = (value) => `${((value + 1) * 50).toFixed(2)}%`;
    card.style.transform = `rotateX(${(-now.y * MAX_TILT).toFixed(3)}deg) rotateY(${(now.x * MAX_TILT).toFixed(3)}deg)`;
    card.style.setProperty('--light-x', percent(light.x));
    card.style.setProperty('--light-y', percent(light.y));
    card.style.setProperty('--light', now.lit.toFixed(3));
    card.style.setProperty('--lift', now.lit.toFixed(3));
    // The shadow falls away from the light.
    card.style.setProperty('--shadow-x', `${(-now.x * 18).toFixed(1)}px`);
    card.style.setProperty('--shadow-y', `${(18 - now.y * 14).toFixed(1)}px`);
  };

  const tick = (time) => {
    const dt = Math.min((time - last) / 1000, 0.05);
    last = time;

    if (introEnds) {
      const t = (time - introStart) / INTRO_MS;
      if (t >= 1) {
        introEnds = 0;
        release();
      } else {
        // From the top right corner, across to the lower left.
        to = { x: 0.85 - 1.6 * t, y: -0.75 + 1.3 * t, lit: Math.min(1, 4 * (1 - t)) };
        rate = 8;
      }
    }

    const step = 1 - Math.exp(-rate * dt);
    now.x += (to.x - now.x) * step;
    now.y += (to.y - now.y) * step;
    now.lit += (to.lit - now.lit) * step;
    if (to.lit > 0) {
      light.x = now.x;
      light.y = now.y;
    }
    const settled =
      !introEnds &&
      Math.abs(to.x - now.x) < 0.001 &&
      Math.abs(to.y - now.y) < 0.001 &&
      Math.abs(to.lit - now.lit) < 0.002;
    if (settled) Object.assign(now, to);
    paint();
    frame = settled ? 0 : requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  function release() {
    to = { x: 0, y: 0, lit: 0 };
    rate = SETTLE;
    wake();
  }

  const follow = (event) => {
    introEnds = 0;
    const box = stage.getBoundingClientRect();
    to = {
      x: clamp(((event.clientX - box.left) / box.width) * 2 - 1),
      y: clamp(((event.clientY - box.top) / box.height) * 2 - 1),
      lit: 1,
    };
    rate = FOLLOW;
    wake();
  };
  // A finger that lifts lets go of the card; a mouse button doesn't.
  const lifted = (event) => {
    if (event.pointerType !== 'mouse') release();
  };

  stage.addEventListener('pointerdown', follow);
  stage.addEventListener('pointermove', follow);
  stage.addEventListener('pointerup', lifted);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', release);

  if (intro) {
    introStart = performance.now();
    introEnds = introStart + INTRO_MS;
    wake();
  }

  return () => {
    cancelAnimationFrame(frame);
    stage.removeEventListener('pointerdown', follow);
    stage.removeEventListener('pointermove', follow);
    stage.removeEventListener('pointerup', lifted);
    stage.removeEventListener('pointercancel', release);
    stage.removeEventListener('pointerleave', release);
  };
}

export default function TiltCard({ ref, still = false, intro = false, children, sx }) {
  const own = useRef(null);
  const stage = ref ?? own;
  const card = useRef(null);

  useEffect(() => {
    if (still || !stage.current || !card.current) return undefined;
    return startTilt(stage.current, card.current, intro);
  }, [still, intro, stage]);

  return (
    <Box
      ref={stage}
      sx={[
        {
          aspectRatio: '3 / 5',
          containerType: 'inline-size', // the face's units
          perspective: '900px',
          // A finger on the card turns it instead of scrolling the sheet, except
          // on a screen too short for the whole sheet: up and down scroll there.
          touchAction: still ? 'auto' : 'none',
          ...(!still && { '@media (max-height: 640px)': { touchAction: 'pan-y' } }),
          cursor: still ? 'auto' : 'grab',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box
        ref={card}
        sx={{
          position: 'relative',
          width: 1,
          height: 1,
          borderRadius: '8cqw',
          transformStyle: 'preserve-3d',
          boxShadow: 'var(--shadow-x, 0px) var(--shadow-y, 18px) 36px rgba(1, 60, 110, 0.32)',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
