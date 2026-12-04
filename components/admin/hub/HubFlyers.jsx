'use client';

import { OpenInNewOutlined, PictureAsPdfOutlined } from '@mui/icons-material';
import { Box, ButtonBase, Typography } from '@mui/material';

import { FLYERS } from '@/lib/flyers';
import { softPressSx, softRaisedSmall } from '@/components/utility/soft';

// The printed flyers (lib/flyers.js, docs/print/) on the super admin hub:
// each opens its PDF in a new tab (GET /api/flyers/[key], super admin only),
// where a phone's own viewer prints or shares it. A plain link, not NextLink:
// it's a file, not a page.
export default function HubFlyers() {
  return (
    <Box
      component='ul'
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          sm: 'repeat(2, minmax(0, 1fr))',
          lg: 'repeat(3, minmax(0, 1fr))',
        },
        gap: { xs: 1.5, sm: 2 },
      }}
    >
      {FLYERS.map((flyer) => (
        <Box component='li' key={flyer.key} sx={{ display: 'flex' }}>
          <ButtonBase
            component='a'
            href={`/api/flyers/${flyer.key}`}
            target='_blank'
            rel='noopener'
            aria-label={`Open the ${flyer.label} flyer (PDF, new tab)`}
            sx={[
              softRaisedSmall,
              softPressSx,
              {
                width: '100%',
                borderRadius: 4,
                px: 2,
                py: 1.5,
                minHeight: '3.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                textAlign: 'left',
                gap: 1.5,
              },
            ]}
          >
            <PictureAsPdfOutlined sx={{ color: 'primary.main', flexShrink: 0 }} aria-hidden />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontWeight: 700 }}>{flyer.label}</Typography>
              <Typography variant='body2' color='text.secondary'>
                {flyer.about}
              </Typography>
            </Box>
            <OpenInNewOutlined sx={{ color: 'text.secondary', flexShrink: 0 }} fontSize='small' aria-hidden />
          </ButtonBase>
        </Box>
      ))}
    </Box>
  );
}
