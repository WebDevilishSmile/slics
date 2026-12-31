import { Box } from '@mui/material';

import { YEAR_CARD } from '@/constants';
import { LINE_ICONS, MARK, YEAR_CARD_COLORS, yearCardLabel, yearCardWords } from '@/lib/yearCard';

// The year-end card itself, laid out in 300 × 500 units that scale with the
// card's width (`u`, in container units), so it's the same card on a small
// phone and in the shared picture (lib/yearCardImage.js draws it again on a
// canvas; change them together). It's a picture, so its text sizes are its own
// and not the theme's Typography variants. It goes in a yearCard/TiltCard.jsx,
// which sets the variables read here: `--light-x`, `--light-y` and `--light`
// place and dim the light, and `--lift` raises the text off the card.
const u = (units) => `${(units / 3).toFixed(3)}cqw`;
const lift = (px) => `translateZ(calc(var(--lift, 0) * ${px}px))`;
const C = YEAR_CARD_COLORS;

const text = (size, line, weight = 600, spacing = 0) => ({
  fontSize: u(size),
  lineHeight: u(line),
  fontWeight: weight,
  letterSpacing: `${spacing}em`,
});
const icon = (size) => ({
  width: u(size),
  height: u(size),
  flexShrink: 0,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
});
const section = (gap) => ({ mt: u(gap), pt: u(12), borderTop: `1px solid ${C.rule}`, transform: lift(14) });

function Mark({ color, sx }) {
  return (
    <Box component='svg' viewBox={MARK.viewBox} aria-hidden sx={{ display: 'block', ...sx }}>
      <path d={MARK.path} fill='none' stroke={color} strokeWidth={MARK.stroke} strokeLinecap='round' />
      <circle cx={MARK.dot.x} cy={MARK.dot.y} r={MARK.dot.r} fill={color} />
    </Box>
  );
}

// `number` overrides the big number while it counts up. With badges, the
// address moves up beside the mark and they take its place at the bottom.
export default function YearCardFace({ card, showTop = true, number }) {
  const words = yearCardWords(card, { showTop });
  const hasBadges = words.badges.length > 0;

  return (
    <Box
      role='img'
      aria-label={yearCardLabel(card, { showTop })}
      sx={{ position: 'absolute', inset: 0, color: C.ink, transformStyle: 'preserve-3d', userSelect: 'none' }}
    >
      {/* The card: clipped on its own layer, because clipping flattens 3D and
          the text above has to stay raised. The light falls on it, under the
          text, so the words stay white. */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          borderRadius: u(24),
          background: `linear-gradient(150deg, ${C.from} 0%, ${C.mid} 42%, ${C.to} 100%)`,
        }}
      >
        <Mark color={C.mark} sx={{ position: 'absolute', left: u(32), top: u(62), width: u(380), height: u(380) }} />
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            opacity: 'var(--light, 0)',
            background: `radial-gradient(circle at var(--light-x, 50%) var(--light-y, 50%), rgba(${C.lightCore}, 0.62) 0%, rgba(${C.light}, 0.46) 22%, rgba(${C.light}, 0.15) 50%, rgba(${C.light}, 0) 74%)`,
          }}
        />
        {/* A thin lit edge, so the card reads as a solid thing when it turns. */}
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.16)',
          }}
        />
      </Box>

      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          px: u(22),
          pt: u(20),
          pb: u(20),
          transformStyle: 'preserve-3d',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', height: u(26), transform: lift(14) }}>
          <Mark color={C.ink} sx={{ width: u(26), height: u(26), ml: u(-3), mr: u(5) }} />
          <Box sx={text(17, 22, 800, -0.02)}>{hasBadges ? 'slics.app' : 'SLICs'}</Box>
          <Box sx={{ ...text(17, 22, 800, -0.02), ml: 'auto' }}>{YEAR_CARD.year}</Box>
        </Box>

        <Box
          sx={{
            ...text(words.numberSize, words.numberSize * 0.95, 800, -0.03),
            mt: u(22),
            ml: u(-words.numberSize * 0.03),
            whiteSpace: 'nowrap',
            transform: lift(44),
          }}
        >
          {number ?? words.number}
        </Box>
        <Box sx={{ ...text(17, 22, 700), mt: u(words.captionGap), transform: lift(28) }}>{words.caption}</Box>

        {words.top && (
          <Box sx={{ ...section(16), display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <Box>
              <Box sx={text(13, 16)}>{words.top.label}</Box>
              <Box sx={text(30, 34, 800, -0.03)}>{words.top.numSlic}</Box>
            </Box>
            <Box sx={text(14, 24, 700)}>{words.top.times}</Box>
          </Box>
        )}

        <Box
          sx={{
            ...section(14),
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            columnGap: u(10),
            minHeight: u(71),
          }}
        >
          {words.stats.map(({ value, label }) => (
            <Box key={label}>
              <Box sx={{ ...text(22, 26, 800, -0.03), whiteSpace: 'nowrap' }}>{value}</Box>
              <Box sx={text(13, 16)}>{label}</Box>
            </Box>
          ))}
        </Box>

        {words.thanks.length > 0 && (
          <Box sx={{ ...section(12), display: 'flex', flexDirection: 'column', gap: u(6) }}>
            {words.thanks.map(({ icon: name, text: line }) => (
              <Box key={name} sx={{ display: 'flex', alignItems: 'center', gap: u(8) }}>
                <Box component='svg' viewBox='0 0 24 24' sx={icon(18)}>
                  <path d={LINE_ICONS[name]} />
                </Box>
                <Box sx={text(13, 18, 700)}>{line}</Box>
              </Box>
            ))}
          </Box>
        )}

        {hasBadges ? (
          <Box sx={{ display: 'flex', gap: u(8), mt: 'auto', transform: lift(24) }}>
            {words.badges.map(({ key, label, icon: name, ranked }) => (
              <Box
                key={key}
                sx={{
                  ...text(12, 24, 700),
                  display: 'flex',
                  alignItems: 'center',
                  gap: u(5),
                  height: u(24),
                  pl: u(8),
                  pr: u(10),
                  borderRadius: u(12),
                  whiteSpace: 'nowrap',
                  bgcolor: ranked ? C.ranked : C.earned,
                  color: ranked ? C.rankedInk : C.earnedInk,
                }}
              >
                <Box component='svg' viewBox='0 0 24 24' sx={{ ...icon(14), strokeWidth: 2.4 }}>
                  <path d={LINE_ICONS[name]} />
                </Box>
                {label}
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ ...text(13, 16, 700), mt: 'auto', transform: lift(14) }}>slics.app</Box>
        )}
      </Box>
    </Box>
  );
}
