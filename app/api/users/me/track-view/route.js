import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/authz';
import { countSlicViews, recordSlicView } from '@/lib/db/slicViews';
import { checkRateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';

// The SLIC tag rule (places, gyms, reports, route suggestions): every SLIC on
// production is a string of 1–7 letters and digits (2026-12-31).
const NUM_SLIC = /^[A-Za-z0-9]{1,12}$/;

// Far more lookups than a driver makes in an hour, so only a script reaches it
// (SECURITY.md #24: open sign-up, and each call was a row).
const LOOKUP_LIMIT = 300;
const LOOKUP_WINDOW_MS = 60 * 60 * 1000;

// POST `{ numSlic, restored? }` — /home reports each SLIC it shows. A repeat of
// the driver's latest lookup isn't recorded again within 30 minutes, or at any
// age when `restored` (it came back with a reopened app; see recordSlicView).
// Over the limit nothing is recorded and the answer is the same, so the
// counter never shows an error. Responds `{ slicViews }`, the lifetime lookup
// count.
export async function POST(req) {
  try {
    const { session, denied } = await requireUser();
    if (denied) return denied;

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    // Stored as a string, like `slics.numSlic`, which the History page joins on.
    const raw = body?.numSlic;
    const numSlic =
      typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim() : '';
    if (!NUM_SLIC.test(numSlic)) {
      return NextResponse.json({ error: 'numSlic is required' }, { status: 400 });
    }

    const rate = await checkRateLimit({
      key: `track-view:${session.user.id}`,
      limit: LOOKUP_LIMIT,
      windowMs: LOOKUP_WINDOW_MS,
    });
    if (!rate.ok) {
      const total = await countSlicViews(session.user.id);
      return NextResponse.json({ slicViews: total }, { status: 200 });
    }

    const { total } = await recordSlicView(session.user.id, numSlic, {
      restored: body.restored === true,
    });

    return NextResponse.json({ slicViews: total }, { status: 200 });
  } catch (error) {
    console.error('API Error: track-view POST:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
