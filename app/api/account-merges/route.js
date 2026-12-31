import { after, NextResponse } from 'next/server';

import { sendAccountMergeEmails } from '@/lib/accountMergeEmail';
import { requireSuperAdmin } from '@/lib/authz';
import { askAccountMerge } from '@/lib/db/accountMerges';
import { errorResponse } from '@/lib/httpError';
import { siteOrigin } from '@/lib/siteOrigin';

// POST `{ keepId, mergeId }`: ask two accounts whether they're one person
// (docs/ACCOUNT-MERGE.md), on /home and by email.
export async function POST(request) {
  const { session, denied } = await requireSuperAdmin();
  if (denied) return denied;

  try {
    const body = await request.json();
    const addresses = await askAccountMerge({ keepId: body?.keepId, mergeId: body?.mergeId, actor: session.user });
    const origin = siteOrigin(request);
    after(() => sendAccountMergeEmails(addresses, origin));
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error('API Error: account-merges POST:', error);
    return errorResponse(error, "Couldn't ask them. Please try again.");
  }
}
