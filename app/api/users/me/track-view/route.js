import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/authz';
import { recordSlicView } from '@/lib/db/slicViews';

export const runtime = 'nodejs';

// POST `{ numSlic, restored? }` — /home reports each SLIC it shows. A repeat of
// the driver's latest lookup isn't recorded again within 30 minutes, or at any
// age when `restored` (it came back with a reopened app; see recordSlicView).
// Responds `{ slicViews }`, the lifetime lookup count.
export async function POST(req) {
  try {
    const { session, denied } = await requireUser();
    if (denied) return denied;

    const { numSlic, restored } = await req.json();

    if (!numSlic) {
      return NextResponse.json({ error: 'numSlic is required' }, { status: 400 });
    }

    const { total } = await recordSlicView(session.user.id, numSlic, {
      restored: restored === true,
    });

    return NextResponse.json({ slicViews: total }, { status: 200 });
  } catch (error) {
    console.error('API Error: track-view POST:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
