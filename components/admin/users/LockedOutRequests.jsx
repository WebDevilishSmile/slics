'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import dayjs from 'dayjs';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Link,
  TextField,
  Typography,
} from '@mui/material';

import { LOCKED_OUT_WAIT_DAYS } from '@/constants';
import {
  softContainedSx,
  softInputSx,
  softInset,
  softPressSx,
  softRaised,
  softRaisedSmall,
} from '@/components/utility/soft';
import { apiRequest } from '@/lib/apiRequest';
import { setLockedOutCount } from '@/lib/lockedOutStore';
import ResetPasswordDialog from './ResetPasswordDialog';

const buttonSx = [softRaisedSmall, softPressSx, { px: 2.5, minHeight: '2.75rem' }];
const day = (value) => (value ? dayjs(value).format('MMM D, YYYY') : 'never');
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

function Account({ title, account }) {
  return (
    <Box sx={[softInset, { borderRadius: 3, p: 2, minWidth: 0 }]}>
      <Typography variant='subtitle2' component='h4' color='text.secondary'>
        {title}
      </Typography>
      <Link href={`/admin/users/${account._id}`} sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
        {account.email}
      </Link>
      <Typography variant='body2'>{account.name}</Typography>
      <Typography variant='body2' color='text.secondary'>
        Joined {day(account.joined)}. Last lookup {day(account.lastLookup)}. {count(account.lookups, 'lookup')},{' '}
        {count(account.tips, 'tip')}.
      </Typography>
      <Typography variant='body2' color='text.secondary'>
        {[
          account.google && 'Signs in with Google',
          account.hasPassword && 'Has a password',
          account.confirmed ? 'Email confirmed' : 'Email not confirmed',
          account.driverName && `Verified as ${account.driverName}`,
          account.member && 'Member',
        ]
          .filter(Boolean)
          .join(' · ')}
      </Typography>
    </Box>
  );
}

function DeleteDialog({ open, onClose, onSend, busy, error, locked }) {
  const [email, setEmail] = useState('');
  const [skip, setSkip] = useState(false);
  const matches = Boolean(locked.email) && email.trim().toLowerCase() === locked.email.trim().toLowerCase();

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth='xs' aria-labelledby='delete-locked-out'>
      <DialogTitle id='delete-locked-out'>Delete the other account?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          {skip
            ? 'It’s deleted now, for good, and nobody is emailed first.'
            : `We email that address now and delete the account after ${LOCKED_OUT_WAIT_DAYS} days. It stops if someone answers from inside the account or looks up a SLIC with it.`}{' '}
          Its {count(locked.lookups, 'lookup')} and {count(locked.tips, 'tip')} go with it.
        </DialogContentText>
        {(locked.driverName || locked.member) && (
          <Alert severity='warning' sx={{ mt: 2 }}>
            This is the account with the {[locked.driverName && 'driver verification', locked.member && 'membership'].filter(Boolean).join(' and ')}.
            It doesn&apos;t move to the other one.
          </Alert>
        )}
        <TextField
          label='Type its email to confirm'
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete='off'
          autoCapitalize='none'
          spellCheck={false}
          disabled={busy}
          fullWidth
          helperText={locked.email}
          sx={[softInputSx, { mt: 2.5 }]}
        />
        <FormControlLabel
          control={<Checkbox checked={skip} onChange={(event) => setSkip(event.target.checked)} disabled={busy} />}
          label={`I talked to them: skip the ${LOCKED_OUT_WAIT_DAYS} days and delete it now`}
          sx={{ mt: 1.5 }}
        />
        {error && (
          <Alert severity='error' sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions disableSpacing sx={{ px: 3, pb: 3, gap: 1.5 }}>
        <Button onClick={onClose} disabled={busy} sx={[softRaisedSmall, softPressSx, { px: 3, minHeight: '3rem' }]}>
          Cancel
        </Button>
        <Button
          variant='contained'
          color='error'
          disabled={!matches || busy}
          onClick={() => onSend(skip ? 'delete' : 'schedule', email)}
          sx={[softContainedSx, { px: 3, minHeight: '3rem' }]}
        >
          {skip ? 'Delete now' : `Delete in ${LOCKED_OUT_WAIT_DAYS} days`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Request({ request }) {
  const router = useRouter();
  const { from, locked, deleteAt } = request;
  const [dialog, setDialog] = useState(null); // null | 'reset' | 'delete'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (action, confirmEmail) => {
    setBusy(true);
    setError('');
    const { error: failed } = await apiRequest(`/api/account-merges/${request.id}/locked-out`, {
      body: { action, confirmEmail },
    });
    setBusy(false);
    if (failed) {
      setError(failed);
      return;
    }
    setDialog(null);
    router.refresh();
  };

  return (
    <Box
      component='article'
      sx={[softRaised, { borderRadius: 4, p: { xs: 2, sm: 2.5 }, display: 'flex', flexDirection: 'column', gap: 2 }]}
    >
      <Typography>
        <strong>{from.name}</strong> asked {day(request.askedAt)}.
        {request.note && (
          <Box component='span' sx={{ display: 'block', overflowWrap: 'anywhere' }}>
            “{request.note}”
          </Box>
        )}
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
        <Account title='Asked from' account={from} />
        <Account title='Can’t get into' account={locked} />
      </Box>
      {request.usedAt && (
        <Alert severity='warning'>
          It was used on {day(request.usedAt)}, after you scheduled the deletion, so it wasn&apos;t deleted. It may be
          someone else&apos;s.
        </Alert>
      )}
      {deleteAt ? (
        <Typography variant='body2' role='status'>
          It will be deleted after {day(deleteAt)}, unless someone answers from inside it or looks up a SLIC with it.
          {!request.emailed && ' We couldn’t email that address, so nobody was warned.'}
        </Typography>
      ) : (
        <Typography variant='body2' color='text.secondary'>
          Talk to them first: two people can share a name. If the other account has a password, a reset link lets them
          in to say yes there and keep everything.
        </Typography>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        {locked.hasPassword && (
          <Button aria-haspopup='dialog' disabled={busy} onClick={() => setDialog('reset')} sx={buttonSx}>
            Reset link
          </Button>
        )}
        {deleteAt && (
          <Button disabled={busy} onClick={() => send('cancel')} sx={buttonSx}>
            Cancel deletion
          </Button>
        )}
        <Button aria-haspopup='dialog' disabled={busy} onClick={() => setDialog('delete')} sx={buttonSx}>
          {deleteAt ? 'Delete now' : 'Delete the other account'}
        </Button>
        <Button disabled={busy} onClick={() => send('decline')} sx={buttonSx}>
          Decline
        </Button>
      </Box>
      {error && dialog !== 'delete' && <Alert severity='error'>{error}</Alert>}

      <ResetPasswordDialog open={dialog === 'reset'} onClose={() => setDialog(null)} user={locked} />
      <DeleteDialog
        open={dialog === 'delete'}
        onClose={() => {
          setDialog(null);
          setError('');
        }}
        onSend={send}
        busy={busy}
        error={error}
        locked={locked}
      />
    </Box>
  );
}

// Drivers who can't get into their other account, at the top of /admin/users
// for the super admin (docs/ACCOUNT-MERGE.md stage 4, lib/db/lockedOut.js).
export default function LockedOutRequests({ requests }) {
  const waiting = requests.filter((request) => !request.deleteAt).length;
  useEffect(() => setLockedOutCount(waiting), [waiting]);

  if (requests.length === 0) return null;
  return (
    <Box
      component='section'
      aria-labelledby='locked-out'
      sx={{ width: '100%', maxWidth: (theme) => theme.layout.width.wide, mx: 'auto', mt: 3, mb: 4, display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      <Typography id='locked-out' variant='h6' component='h2'>
        Can&apos;t get into their other account
      </Typography>
      {requests.map((request) => (
        <Request key={request.id} request={request} />
      ))}
    </Box>
  );
}
