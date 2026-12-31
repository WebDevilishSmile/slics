import { after, NextResponse } from 'next/server';

import { sendAccountMergeEmails } from '@/lib/accountMergeEmail';
import { requireSuperAdmin } from '@/lib/authz';
import { remindAccountMerge } from '@/lib/db/accountMerges';
import { errorResponse } from '@/lib/httpError';
import { siteOrigin } from '@/lib/siteOrigin';

// POST: email the accounts that haven't answered once more, 3 days on.
export async function POST(request, { params }) {
  const { denied } = await requireSuperAdmin();
  if (denied) return denied;

  try {
    const { id } = await params;
    const addresses = await remindAccountMerge({ id });
    const origin = siteOrigin(request);
    after(() => sendAccountMergeEmails(addresses, origin));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Error: account-merges/[id]/remind POST:', error);
    return errorResponse(error, "Couldn't send a reminder. Please try again.");
  }
}
