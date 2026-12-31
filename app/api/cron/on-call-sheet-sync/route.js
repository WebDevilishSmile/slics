import { NextResponse } from 'next/server';
import { secretsMatch } from '@/lib/secretsMatch';
import { syncFromSheet } from '@/lib/onCallSheetSync';
import { snapshotCoverListTotals } from '@/lib/db/coverListTotals';
import { runDueDeletions } from '@/lib/db/lockedOut';
import { deleteStaleBlobs } from '@/lib/blob';
import { EMAIL_ATTACHMENT_PREFIX } from '@/lib/emailAttachments';

// Email attachments are deleted once their email is sent; one left a day
// was removed from the form or never sent (lib/emailAttachments.js).
const STALE_ATTACHMENT_MS = 24 * 60 * 60 * 1000;

export const runtime = 'nodejs';
// Reads Jobs plus every current week.
export const maxDuration = 60;

// The daily backstop (docs/ON-CALL-SHEET-SYNC.md, stage 3): Vercel Cron calls
// this once a day (vercel.json) and it does the same full re-read as a ping
// with no tab. It catches what the sheet's notifier misses: a lost ping, a day
// the script is off, or edits made by other scripts, which fire no trigger.
//
// Vercel sends `Authorization: Bearer ${CRON_SECRET}` on its own once
// CRON_SECRET is set on the project.
// 200 done · 401 no or wrong token · 502 Google failed.
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error('CRON_SECRET is not set.');
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
  }
  const header = request.headers.get('authorization') ?? '';
  if (!secretsMatch(header, `Bearer ${secret}`)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Accounts whose 7 days are up (lib/db/lockedOut.js). First, and in its own
  // try, so a sheet that can't be read doesn't hold them up.
  let deletions = null;
  try {
    deletions = await runDueDeletions();
  } catch (error) {
    console.error('Error running the scheduled account deletions in the cron:', error);
  }

  try {
    const { results } = await syncFromSheet({}, { source: 'cron' });
    const failed = results.filter((result) => result.status === 'error');
    if (failed.length) {
      console.error('On-call sheet cron sync had errors:', failed);
    }
    // Save the cover lists' anonymous weekly totals before the TTL deletes
    // the lists (lib/db/coverListTotals.js). Its own try: it never fails the
    // sync.
    let listTotals = null;
    try {
      listTotals = await snapshotCoverListTotals();
    } catch (error) {
      console.error('Error saving cover list totals in the cron:', error);
    }
    let staleAttachments = null;
    try {
      staleAttachments = await deleteStaleBlobs(EMAIL_ATTACHMENT_PREFIX, STALE_ATTACHMENT_MS);
    } catch (error) {
      console.error('Error deleting stale email attachments in the cron:', error?.name ?? 'Error');
    }
    return NextResponse.json({ success: true, data: { results, listTotals, staleAttachments, deletions } });
  } catch (error) {
    console.error('Error in the on-call sheet cron sync:', error);
    return NextResponse.json({ error: "Couldn't read the sheet." }, { status: 502 });
  }
}
