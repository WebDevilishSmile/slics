import { after, NextResponse } from 'next/server';

import { sendAccountsCombinedEmails } from '@/lib/accountMergeEmail';
import { requireUser } from '@/lib/authz';
import { answerAccountMerge, combineMyAccounts } from '@/lib/db/accountMerges';
import { askLockedOut } from '@/lib/db/lockedOut';
import { errorResponse } from '@/lib/httpError';
import { checkRateLimit } from '@/lib/rateLimit';
import { siteOrigin } from '@/lib/siteOrigin';

export const maxDuration = 60;

// POST `{ answer: 'yes' | 'no' }`: the signed-in account's answer to "do you
// have two accounts?" (docs/ACCOUNT-MERGE.md). The account is the session's,
// never the body's, and the response says nothing about the other one until
// both said yes. `{ answer: 'combine' }` then combines them, from either one.
// `{ answer: 'locked-out', note }`, after a yes, asks the super admin for help
// with an account they can't get into (lib/db/lockedOut.js).
export async function POST(request) {
  const { session, denied } = await requireUser();
  if (denied) return denied;

  const { ok, retryAfterSeconds } = await checkRateLimit({
    key: `account-merge:${session.user.id}`,
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!ok) {
    return NextResponse.json(
      { error: 'Too many tries. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
    );
  }

  try {
    const body = await request.json();
    if (body?.answer === 'combine') {
      const { counts, ...accounts } = await combineMyAccounts(session.user);
      const origin = siteOrigin(request);
      after(() => sendAccountsCombinedEmails(accounts, origin));
      return NextResponse.json({ state: 'combined' });
    }
    if (body?.answer === 'locked-out') {
      return NextResponse.json(await askLockedOut({ userId: session.user.id, note: body.note }));
    }
    if (!['yes', 'no'].includes(body?.answer)) {
      return NextResponse.json({ error: 'Answer yes or no.' }, { status: 400 });
    }
    return NextResponse.json(await answerAccountMerge({ userId: session.user.id, answer: body.answer }));
  } catch (error) {
    console.error('API Error: account-merge POST:', error);
    return errorResponse(error, "Couldn't save that. Please try again.");
  }
}
