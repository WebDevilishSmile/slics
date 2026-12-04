import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { NextResponse } from 'next/server';

import { requireSuperAdmin } from '@/lib/authz';
import { flyerByKey } from '@/lib/flyers';

// GET a printed flyer (lib/flyers.js) as its PDF, opened in the browser so the
// super admin can print or share it from a phone: the Flyers section on
// /admin/super. Super admin only, like the email route that attaches the
// same files; the PDFs stay off the public web. `[key]` is a FLYERS key. The
// PDFs are bundled with this route (`outputFileTracingIncludes` in
// next.config.mjs), so a flyer re-made in docs/print opens from the next
// deploy.
export async function GET(_request, { params }) {
  const { denied } = await requireSuperAdmin();
  if (denied) return denied;

  const { key } = await params;
  const flyer = flyerByKey(key);
  if (!flyer) return NextResponse.json({ error: 'There’s no flyer by that name.' }, { status: 404 });

  let content;
  try {
    // The folder is written out, not imported: Next's file tracer follows
    // only literal paths (the same note as readFlyers in /api/emails).
    content = await readFile(path.join(process.cwd(), 'docs', 'print', flyer.file));
  } catch (error) {
    console.error(`Flyer missing from the deploy: ${flyer.file}`, error);
    return NextResponse.json({ error: 'That flyer isn’t in this version of the app.' }, { status: 404 });
  }

  return new NextResponse(content, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(content.length),
      'Content-Disposition': `inline; filename="${flyer.file}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
