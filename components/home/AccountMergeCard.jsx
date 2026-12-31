'use client';

import { useEffect, useState } from 'react';
import { signOut } from 'next-auth/react';
import { PeopleAltOutlined } from '@mui/icons-material';
import { Box, Button } from '@mui/material';

import DeleteAccountDialog from '@/components/profile/DeleteAccountDialog';
import SoftNotice from '@/components/utility/SoftNotice';
import { softContainedSx, softPressSx } from '@/components/utility/soft';
import { apiRequest } from '@/lib/apiRequest';
import { turnOffThisDevice } from '@/lib/pushDevice';

// "Not now" asks again a few days later, on this device and for this account:
// the same phone signs in to both.
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
const storageKey = (userId) => `slics-account-merge-snoozed:${userId}`;

function snoozed(userId) {
  try {
    const at = Date.parse(localStorage.getItem(storageKey(userId)) ?? '');
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

const buttonSx = [softPressSx, { px: 1.5, minHeight: '2.75rem' }];

// Asks a driver whose name is on another account whether both are theirs
// (docs/ACCOUNT-MERGE.md). /home renders it while the super admin's question
// is open. They can say yes (combine), delete the account they're signed in
// to, or say it isn't them; the other account has to say yes too. It never
// says anything about the other account before that, because it may be someone
// else's. Once both said yes it names the two, and combines them on a tap.
// `question` is getMyAccountMerge's; `user` the session's.
export default function AccountMergeCard({ question, user }) {
  const [state, setState] = useState(question.state); // asked | waiting | agreed | combined | declined
  const [combine, setCombine] = useState(question.combine ?? null);
  // Hidden until the snooze is read, so it never flashes.
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    if (!snoozed(user.id)) setShown(true);
  }, [user.id]);

  if (!shown) return null;

  const close = () => {
    setShown(false);
    if (state === 'declined' || state === 'combined') return;
    try {
      localStorage.setItem(storageKey(user.id), new Date().toISOString());
    } catch {
      // Private mode: it asks again next visit.
    }
  };

  const answer = async (value) => {
    setBusy(true);
    setError('');
    const { data, error: failed } = await apiRequest('/api/users/me/account-merge', { body: { answer: value } });
    setBusy(false);
    if (failed) setError(failed);
    else {
      if (data.combine) setCombine(data.combine);
      setState(data.state);
    }
  };

  const switchAccount = async () => {
    setBusy(true);
    await turnOffThisDevice();
    await signOut({ redirectTo: '/sign-in' });
  };

  const title = {
    asked: 'Do you have two accounts?',
    waiting: 'Now say yes from your other account',
    agreed: 'Combine your two accounts?',
    combined: 'Your accounts are combined',
    declined: 'Thanks, nothing changes',
  }[state];

  return (
    <>
      <SoftNotice
        icon={<PeopleAltOutlined />}
        onClose={close}
        closeLabel={state === 'asked' ? 'Not now' : 'Close'}
        sx={{ mb: 2 }}
        actions={
          state === 'asked' ? (
            <>
              <Button
                variant='contained'
                onClick={() => answer('yes')}
                disabled={busy}
                sx={[softContainedSx, { px: 2, ml: 1, minHeight: '2.75rem' }]}
              >
                Combine them
              </Button>
              <Button onClick={() => setDeleteOpen(true)} disabled={busy} aria-haspopup='dialog' sx={buttonSx}>
                Delete this account
              </Button>
              <Button onClick={() => answer('no')} disabled={busy} sx={buttonSx}>
                That&apos;s not me
              </Button>
            </>
          ) : state === 'waiting' ? (
            <>
              <Button
                variant='contained'
                onClick={switchAccount}
                disabled={busy}
                sx={[softContainedSx, { px: 2, ml: 1, minHeight: '2.75rem' }]}
              >
                Sign out and switch
              </Button>
              <Button onClick={() => answer('no')} disabled={busy} sx={buttonSx}>
                I changed my mind
              </Button>
            </>
          ) : state === 'agreed' ? (
            <>
              {!combine.needsConfirming && (
                <Button
                  variant='contained'
                  onClick={() => answer('combine')}
                  disabled={busy}
                  sx={[softContainedSx, { px: 2, ml: 1, minHeight: '2.75rem' }]}
                >
                  {busy ? 'Combining…' : 'Combine my accounts'}
                </Button>
              )}
              <Button onClick={() => answer('no')} disabled={busy} sx={buttonSx}>
                Don&apos;t combine
              </Button>
            </>
          ) : state === 'combined' && combine.signedInTo === 'merge' ? (
            <Button
              variant='contained'
              onClick={switchAccount}
              disabled={busy}
              sx={[softContainedSx, { px: 2, ml: 1, minHeight: '2.75rem' }]}
            >
              Go to sign-in
            </Button>
          ) : null
        }
      >
        <Box component='span' sx={{ fontWeight: 600, display: 'block' }}>
          {title}
        </Box>
        {state === 'asked' && (
          <>
            Another account has a name like yours. If it&apos;s also you, combine them to keep the tips and history of
            both, or delete the one you don&apos;t use. You&apos;re signed in as{' '}
            <Box component='span' sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
              {user.email}
            </Box>
            .
          </>
        )}
        {state === 'waiting' &&
          'Sign in to it and answer the same question there, so we know both are yours. If you forgot its password, use “Forgot your password?” on the sign-in page.'}
        {state === 'agreed' && (
          <Box component='span' sx={{ overflowWrap: 'anywhere' }}>
            You&apos;ll keep <strong>{combine.keepEmail}</strong> and sign in with it.{' '}
            {`${count(combine.lookups, 'lookup')} and ${count(combine.tips, 'tip')}`} move to it from{' '}
            <strong>{combine.otherEmail}</strong>, which stops being its own account.{' '}
            {combine.needsConfirming
              ? `First confirm ${combine.keepEmail}: sign in to it, open your profile and tap Send link.`
              : 'You have 30 days to ask us to undo it.'}
          </Box>
        )}
        {state === 'combined' && (
          <Box component='span' sx={{ overflowWrap: 'anywhere' }}>
            {combine.signedInTo === 'merge' ? 'From now on, sign in with ' : 'Everything is here, in '}
            <strong>{combine.keepEmail}</strong>. We emailed you how to undo it.
          </Box>
        )}
        {state === 'declined' && 'We won’t ask about that account again.'}
        {error && (
          <Box component='span' role='alert' sx={{ display: 'block', color: 'error.main', mt: 0.5 }}>
            {error}
          </Box>
        )}
      </SoftNotice>

      <DeleteAccountDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        userId={user.id}
        commentCount={question.tips}
        lookupCount={question.lookups}
        email={user.email}
        losses={[user.driverVerified && 'driver verification', user.bmcMember && 'membership'].filter(Boolean)}
      />
    </>
  );
}
