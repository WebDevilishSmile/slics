import { NextResponse } from 'next/server';

import { sendDeletionWarning } from '@/lib/accountMergeEmail';
import { requireSuperAdmin } from '@/lib/authz';
import { decideLockedOut, markDeletionEmailed } from '@/lib/db/lockedOut';
import { errorResponse } from '@/lib/httpError';
import { siteOrigin } from '@/lib/siteOrigin';

export const maxDuration = 60;

const ACTIONS = ['decline', 'cancel', 'schedule', 'delete'];

// POST `{ action, confirmEmail? }`: the super admin decides "I can't get into
// my other account" (lib/db/lockedOut.js). Scheduling emails that address,
// before the answer, so the page can say if it couldn't.
export async function POST(request, { params }) {
  const { session, denied } = await requireSuperAdmin();
  if (denied) return denied;

  try {
    const { id } = await params;
    const body = await request.json();
    if (!ACTIONS.includes(body?.action)) {
      return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
    }
    const { warn } = await decideLockedOut({
      id,
      action: body.action,
      confirmEmail: body.confirmEmail,
      actor: session.user,
    });
    if (warn) {
      const emailed = await sendDeletionWarning(warn, siteOrigin(request));
      await markDeletionEmailed(warn.requestId, emailed);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Error: account-merges/[id]/locked-out POST:', error);
    return errorResponse(error, "Couldn't save that. Please try again.");
  }
}
