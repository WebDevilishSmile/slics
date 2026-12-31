import { NextResponse } from 'next/server';

import { requireSuperAdmin } from '@/lib/authz';
import { clearAccountMerge } from '@/lib/db/accountMerges';
import { errorResponse } from '@/lib/httpError';

// DELETE: cancel a question, or put a dismissed or declined pair back in
// Possible duplicates.
export async function DELETE(_request, { params }) {
  const { session, denied } = await requireSuperAdmin();
  if (denied) return denied;

  try {
    const { id } = await params;
    await clearAccountMerge({ id, actor: session.user });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Error: account-merges/[id] DELETE:', error);
    return errorResponse(error, "Couldn't save that. Please try again.");
  }
}
