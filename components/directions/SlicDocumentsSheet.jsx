'use client';

import { useEffect, useState } from 'react';
import { Close, PrintOutlined } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Skeleton,
  Typography,
  useMediaQuery,
} from '@mui/material';

import theme from '@/theme';
import { apiRequest } from '@/lib/apiRequest';
import { softPressSx, softRaisedSmall } from '@/components/utility/soft';

import SlicDocumentsList from './SlicDocumentsList';

// A SLIC's photos and PDFs, such as a railyard map, when it has more than
// one (docs/SLIC-DIRECTIONS.md, stage 3). The card's row opens it
// (home/SlicDocumentsRow.jsx); a lone photo or PDF opens straight from the
// row instead. Mounted only while open, so each opening loads the latest.
export default function SlicDocumentsSheet({ slic, onClose }) {
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [documents, setDocuments] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    apiRequest(`/api/slics/${slic._id}/documents`, { method: 'GET' }).then(({ data, error }) => {
      if (!current) return;
      if (error) setError(error);
      setDocuments(data?.documents ?? []);
    });
    return () => {
      current = false;
    };
  }, [slic._id]);

  const place = [slic.alphaSlic, slic.name].filter(Boolean).join(' · ') || slic.numSlic;
  const expected = Math.min(slic.documentSummary?.count ?? 2, 4);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth='sm' fullScreen={fullScreen}>
      <DialogTitle sx={{ pr: 7 }}>
        Maps &amp; docs
        <Typography variant='body2' color='text.secondary' component='span' sx={{ display: 'block' }}>
          {place}
        </Typography>
      </DialogTitle>
      <IconButton
        onClick={onClose}
        aria-label='Close'
        sx={[softPressSx, { position: 'absolute', top: '0.75rem', right: '0.75rem' }]}
      >
        <Close />
      </IconButton>

      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {documents === undefined && (
          <Box
            aria-busy='true'
            aria-label='Loading maps and documents'
            sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(9rem, 1fr))', gap: 1.5 }}
          >
            {Array.from({ length: expected }, (_, index) => (
              <Skeleton key={index} variant='rounded' height='10rem' sx={{ borderRadius: 4 }} />
            ))}
          </Box>
        )}
        {error && <Alert severity='error'>{error}</Alert>}
        {documents?.length > 0 && <SlicDocumentsList documents={documents} />}
        {documents?.length === 0 && !error && (
          <Typography color='text.secondary'>No maps or documents for this SLIC anymore.</Typography>
        )}
      </DialogContent>

      {documents?.length > 0 && (
        <DialogActions disableSpacing sx={{ px: 3, pb: 3, gap: 1.5 }}>
          <Button
            href={`/directions/${encodeURIComponent(slic.numSlic)}`}
            startIcon={<PrintOutlined />}
            sx={[softRaisedSmall, softPressSx, { flex: '1 1 auto', minHeight: '3rem', px: 2 }]}
          >
            Print
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
