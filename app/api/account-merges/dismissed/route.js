import { NextResponse } from 'next/server';

import { requireSuperAdmin } from '@/lib/authz';
import { dismissDuplicatePair } from '@/lib/db/accountMerges';
import { errorResponse } from '@/lib/httpError';

// POST `{ ids: [a, b] }`: "Not the same person" on a pair of possible
// duplicates. DELETE /api/account-merges/[id] puts it back.
export async function POST(request) {
  const { session, denied } = await requireSuperAdmin();
  if (denied) return denied;

  try {
    const body = await request.json();
    await dismissDuplicatePair({ ids: Array.isArray(body?.ids) ? body.ids : [], actor: session.user });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error('API Error: account-merges/dismissed POST:', error);
    return errorResponse(error, "Couldn't save that. Please try again.");
  }
}
