import { NextResponse } from 'next/server';

import { requireUser } from '@/lib/authz';
import { answerAccountMerge } from '@/lib/db/accountMerges';
import { errorResponse } from '@/lib/httpError';
import { checkRateLimit } from '@/lib/rateLimit';

// POST `{ answer: 'yes' | 'no' }`: the signed-in account's answer to "do you
// have two accounts?" (docs/ACCOUNT-MERGE.md). The account is the session's,
// never the body's, and the response says nothing about the other one.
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
    if (!['yes', 'no'].includes(body?.answer)) {
      return NextResponse.json({ error: 'Answer yes or no.' }, { status: 400 });
    }
    return NextResponse.json(await answerAccountMerge({ userId: session.user.id, answer: body.answer }));
  } catch (error) {
    console.error('API Error: account-merge POST:', error);
    return errorResponse(error, "Couldn't save that. Please try again.");
  }
}
