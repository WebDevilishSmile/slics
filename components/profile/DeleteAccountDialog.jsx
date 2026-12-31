'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';

import { turnOffThisDevice } from '@/lib/pushDevice';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from '@mui/material';

import {
  softContainedSx,
  softInputSx,
  softPressSx,
  softRaisedSmall,
} from '@/components/utility/soft';

const CONFIRM_WORD = 'DELETE';

// `email`, `lookupCount` and `losses` (what goes for good, "membership") are
// for someone choosing which of two accounts to delete
// (home/AccountMergeCard.jsx): they say which one this is.
function DeleteAccountDialog({ open, onClose, userId, commentCount, email = null, lookupCount = null, losses = [] }) {
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleClose = () => {
    if (isDeleting) return;
    setConfirmText('');
    setError('');
    onClose();
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setError('');
    try {
      const response = await fetch(`/api/users/${userId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: CONFIRM_WORD }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete account');
      }
      // The server deleted the account's push rows; this unregisters this
      // device's service worker (lib/pushDevice.js). The account is gone but
      // this device's JWT isn't; signing out clears it and leaves the page.
      // isDeleting stays true — nothing to re-enable.
      await turnOffThisDevice();
      await signOut({ redirectTo: '/' });
    } catch (err) {
      setError(err.message);
      setIsDeleting(false);
    }
  };

  const commentLabel = `${commentCount} comment${commentCount === 1 ? '' : 's'}`;

  return (
    <Dialog
      open={open}
      onClose={isDeleting ? undefined : handleClose}
      aria-labelledby='delete-account-title'
      fullWidth
      maxWidth='xs'
    >
      <DialogTitle id='delete-account-title'>{email ? 'Delete this account?' : 'Delete your account?'}</DialogTitle>
      <DialogContent>
        {email && (
          <DialogContentText sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>
            This is the account for <strong>{email}</strong>. Your other account isn&apos;t touched.
          </DialogContentText>
        )}
        <DialogContentText>
          This permanently removes your profile, your{' '}
          <strong>{commentLabel}</strong>, your votes on other comments, and
          your SLIC lookup history
          {lookupCount !== null && ` (${lookupCount} lookup${lookupCount === 1 ? '' : 's'})`}. This cannot be undone.
        </DialogContentText>
        {losses.length > 0 && (
          <Alert severity='warning' sx={{ mt: 2 }}>
            You&apos;d lose this account&apos;s {losses.join(' and ')}. Combine them instead to keep it.
          </Alert>
        )}
        <TextField
          label={`Type ${CONFIRM_WORD} to confirm`}
          value={confirmText}
          onChange={(event) => setConfirmText(event.target.value)}
          autoComplete='off'
          disabled={isDeleting}
          fullWidth
          sx={[softInputSx, { mt: 2.5 }]}
        />
        {error && (
          <Alert severity='error' sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions disableSpacing sx={{ px: 3, pb: 3, gap: 1.5 }}>
        <Button onClick={handleClose} disabled={isDeleting} sx={[softRaisedSmall, softPressSx, { px: 3, minHeight: '3rem' }]}>
          Cancel
        </Button>
        <Button
          variant='contained'
          color='error'
          onClick={handleDelete}
          disabled={confirmText !== CONFIRM_WORD || isDeleting}
          startIcon={
            isDeleting ? <CircularProgress size={16} color='inherit' /> : null
          }
          sx={[softContainedSx, { px: 3, minHeight: '3rem' }]}
        >
          {isDeleting ? 'Deleting…' : 'Delete account'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default DeleteAccountDialog;
