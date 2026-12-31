'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import dayjs from 'dayjs';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  Typography,
} from '@mui/material';

import { softContainedSx, softPressSx, softRaisedSmall } from '@/components/utility/soft';
import { apiRequest } from '@/lib/apiRequest';

const buttonSx = [softRaisedSmall, softPressSx, { px: 2.5, minHeight: '2.75rem' }];

// Which account to keep, best first: an email that's confirmed, a verified
// driver, a member, then the one used more (docs/ACCOUNT-MERGE.md).
function suggestKeep(users, viewCounts, confirmed) {
  const rank = (user) => [
    confirmed.has(user._id),
    user.driverVerified,
    user.bmcMember,
    viewCounts[user._id] ?? 0,
  ].map(Number);
  const [a, b] = users.map(rank);
  const at = a.findIndex((value, index) => value !== b[index]);
  return at >= 0 && b[at] > a[at] ? users[1]._id : users[0]._id;
}

const STATUS = {
  agreed: 'Both said yes. Either one can press Combine my accounts now.',
  undone: 'They were combined, then it was undone.',
  deleting: 'One of them is being deleted.',
  expired: 'Asked, but they never both answered.',
  declined: 'One of them said it isn’t them.',
  dismissed: 'You said they’re not the same person.',
};

function statusText({ status, createdAt, yes }) {
  if (status !== 'asked') return STATUS[status];
  return `Asked ${dayjs(createdAt).format('MMM D')}. ${yes === 1 ? 'One said yes, waiting for the other.' : 'No answer yet.'}`;
}

// What the super admin can do about two possible duplicates on /admin/users:
// ask both accounts whether they're one person, or say they aren't. `merge`
// is the pair's row from getAccountMerges, if any. `named` spells out the two
// emails, for a set with more than one pair or a pair shown alone.
export default function DuplicatePair({ users, merge = null, viewCounts, confirmed, named = false }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [keepId, setKeepId] = useState(() => suggestKeep(users, viewCounts, confirmed));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (url, options) => {
    setBusy(true);
    setError('');
    const { error: failed } = await apiRequest(url, options);
    setBusy(false);
    if (failed) {
      setError(failed);
      return;
    }
    setOpen(false);
    router.refresh();
  };

  const clear = (label) => (
    <Button disabled={busy} onClick={() => send(`/api/account-merges/${merge.id}`, { method: 'DELETE' })} sx={buttonSx}>
      {label}
    </Button>
  );
  const status = merge?.status;
  const canAsk = !merge || status === 'expired' || status === 'undone';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {named && (
        <Typography variant='body2' sx={{ overflowWrap: 'anywhere' }}>
          {users[0].email} and {users[1].email}
        </Typography>
      )}
      {merge && (
        <Typography variant='body2' role='status' color='text.secondary'>
          {statusText(merge)}
        </Typography>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        {canAsk && (
          <>
            <Button aria-haspopup='dialog' disabled={busy} onClick={() => setOpen(true)} sx={buttonSx}>
              {merge ? 'Ask again' : 'Suggest a merge'}
            </Button>
            <Button
              disabled={busy}
              onClick={() => send('/api/account-merges/dismissed', { body: { ids: users.map((user) => user._id) } })}
              sx={buttonSx}
            >
              Not the same person
            </Button>
          </>
        )}
        {merge?.canRemind && (
          <Button disabled={busy} onClick={() => send(`/api/account-merges/${merge.id}/remind`)} sx={buttonSx}>
            Send a reminder
          </Button>
        )}
        {(status === 'asked' || status === 'agreed') && clear('Cancel')}
        {(status === 'declined' || status === 'dismissed') && clear('Put back')}
      </Box>
      {error && !open && <Alert severity='error'>{error}</Alert>}

      <Dialog open={open} onClose={() => !busy && setOpen(false)} fullWidth maxWidth='xs' aria-labelledby='suggest-merge'>
        <DialogTitle id='suggest-merge'>Ask if this is one person?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Both accounts get a question on their home page and an email. Neither is told anything about the other.
            Nothing is combined unless both say yes, and it can be undone for 30 days.
          </DialogContentText>
          <Typography id='keep-account' variant='subtitle2' component='h3' sx={{ mt: 2.5 }}>
            Account to keep
          </Typography>
          <RadioGroup aria-labelledby='keep-account' value={keepId} onChange={(event) => setKeepId(event.target.value)}>
            {users.map((user) => (
              <FormControlLabel
                key={user._id}
                value={user._id}
                control={<Radio />}
                sx={{ alignItems: 'flex-start', mt: 1, '& .MuiRadio-root': { mt: -1 } }}
                label={
                  <>
                    <Typography component='span' sx={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>
                      {user.email}
                    </Typography>
                    <Typography component='span' variant='body2' color='text.secondary' sx={{ display: 'block' }}>
                      {[
                        user.name,
                        `${viewCounts[user._id] ?? 0} lookups`,
                        user.driverVerified && 'verified driver',
                        user.bmcMember && 'member',
                        !confirmed.has(user._id) && 'email not confirmed',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  </>
                }
              />
            ))}
          </RadioGroup>
          {error && (
            <Alert severity='error' sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions disableSpacing sx={{ px: 3, pb: 3, gap: 1.5 }}>
          <Button
            disabled={busy}
            onClick={() => setOpen(false)}
            sx={[softRaisedSmall, softPressSx, { px: 3, minHeight: '3rem' }]}
          >
            Cancel
          </Button>
          <Button
            variant='contained'
            disabled={busy}
            onClick={() =>
              send('/api/account-merges', {
                body: { keepId, mergeId: users.find((user) => user._id !== keepId)._id },
              })
            }
            sx={[softContainedSx, { px: 3, minHeight: '3rem' }]}
          >
            {busy ? 'Asking…' : 'Ask both'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
