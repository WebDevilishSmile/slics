'use client';

import { useState } from 'react';
import {
  ChevronRight,
  CollectionsOutlined,
  PhotoOutlined,
  PictureAsPdfOutlined,
} from '@mui/icons-material';
import { Box, Button } from '@mui/material';

import { softPressSx, softRaised } from '@/components/utility/soft';
import { PhotoViewer } from '@/components/directions/SlicDocumentsList';
import SlicDocumentsSheet from '@/components/directions/SlicDocumentsSheet';

// A SLIC's photos and PDFs, such as a railyard map, as one full-width row
// under the card's tiles (since 2026-12-05; they were at the bottom of the
// Directions sheet, where nobody looking for a map would look). A fourth
// tile doesn't fit a phone, and the document's own title says more than a
// generic label: one document is named and opens straight away (a photo full
// screen, a PDF in a new tab); several read "Maps & docs · N" and open their
// sheet. `slic.documentSummary` comes with the lookup page
// (getDocumentSummaries), so the row needs no call to show.
// `minHeight` is the tiles' height (home/SlicActions.jsx), so the row matches.
export default function SlicDocumentsRow({ slic, minHeight = '4.0625rem' }) {
  const [open, setOpen] = useState(false);
  const summary = slic.documentSummary;
  if (!summary) return null;

  const { count, first } = summary;
  const single = count === 1;
  const isPhoto = single && first.kind === 'image';
  const isPdf = single && first.kind === 'pdf';
  const Icon = isPhoto ? PhotoOutlined : isPdf ? PictureAsPdfOutlined : CollectionsOutlined;
  const label = single ? first.title || (isPdf ? 'PDF' : 'Photo') : `Maps & docs · ${count}`;

  const action = isPdf
    ? {
        href: first.url,
        target: '_blank',
        rel: 'noopener',
        'aria-label': `${label} (PDF, opens in a new tab)`,
      }
    : {
        onClick: () => setOpen(true),
        'aria-haspopup': 'dialog',
        ...(isPhoto ? { 'aria-label': `Open ${label}` } : {}),
      };

  return (
    <>
      <Button
        fullWidth
        {...action}
        sx={[
          softRaised,
          softPressSx,
          {
            mt: 1.5,
            minHeight,
            borderRadius: 4,
            px: 2,
            py: 1.25,
            gap: 1.5,
            justifyContent: 'flex-start',
            textAlign: 'left',
          },
        ]}
      >
        <Icon sx={{ flexShrink: 0 }} />
        <Box component='span' sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
          {label}
        </Box>
        <ChevronRight sx={{ flexShrink: 0, color: 'text.secondary' }} />
      </Button>

      {open && isPhoto && <PhotoViewer doc={first} onClose={() => setOpen(false)} />}
      {open && !single && <SlicDocumentsSheet slic={slic} onClose={() => setOpen(false)} />}
    </>
  );
}
