import { COMPOSE_EMAIL_FROM_NAME, CONTACT_EMAIL } from '@/constants';
import { emailLayout as layout, escapeHtml } from '@/lib/emailLayout';
import { sendEmail } from '@/lib/email';

// The email that asks an account whether it has a second one
// (docs/ACCOUNT-MERGE.md). The address may be a typo that reaches a stranger,
// so it names nobody and says nothing about either account, and its link only
// opens /home: an answer counts only from inside the account.
export function accountMergeEmail({ origin }) {
  const url = `${origin}/home`;
  const subject = 'Do you have two SLICs accounts?';
  const lead =
    'Another SLICs account has a name like the one on yours. If both are you, you can combine them, or delete the one you don’t use.';
  const how = 'Sign in with this email address and answer the question at the top of the page. Nothing changes unless you answer.';
  const ignore = 'If you don’t use SLICs, ignore this email.';
  const text = ['Hi,', lead, how, url, ignore, `SLICs · ${origin}`].join('\n\n');
  const html = layout({
    subject,
    preview: 'If both are you, you can combine them or delete the spare one.',
    heading: subject,
    origin,
    paragraphs: [lead, how],
    button: { href: url, label: 'Open SLICs' },
    footer: [ignore],
  });
  return { subject, text, html };
}

// After a merge: which address to sign in with, and how to undo it. Only for
// a confirmed address, since it names both.
function combinedEmail({ keepEmail, mergedEmail, google, origin }) {
  const subject = 'Your SLICs accounts were combined';
  const what = (keep, other) => `Your two SLICs accounts are now one. It has the tips and lookup history of both. Sign in with ${keep}${google ? ', or Continue with Google' : ''}. ${other} isn’t its own account anymore.`;
  const devices = 'If you had notifications on in the other account, turn them on again from your profile.';
  const undo = 'Not what you wanted? Reply to this email within 30 days and we’ll undo it.';
  const bold = (email) => `<strong>${escapeHtml(email)}</strong>`;
  return {
    subject,
    text: ['Hi,', what(keepEmail, mergedEmail), devices, `${origin}/home`, undo, `SLICs · ${origin}`].join('\n\n'),
    html: layout({
      subject,
      preview: `Sign in with ${keepEmail}.`,
      heading: subject,
      origin,
      paragraphs: [what(bold(keepEmail), bold(mergedEmail)), devices],
      button: { href: `${origin}/home`, label: 'Open SLICs' },
      note: undo,
    }),
  };
}

export async function sendAccountsCombinedEmails({ mergedConfirmed, ...accounts }, origin) {
  const addresses = [accounts.keepEmail, mergedConfirmed && accounts.mergedEmail].filter(Boolean);
  await sendFromTiago(addresses, combinedEmail({ ...accounts, origin }));
}

// One email per address, so neither account sees the other's. From Tiago, like
// the emails written on /admin/super/email, so a driver who isn't sure about it
// can reply. Never throws (lib/email.js).
async function sendFromTiago(addresses, message) {
  await Promise.all(
    addresses.map((to) =>
      sendEmail({
        to,
        ...message,
        from: `${COMPOSE_EMAIL_FROM_NAME} <${CONTACT_EMAIL}>`,
        replyTo: CONTACT_EMAIL,
      }),
    ),
  );
}

export async function sendAccountMergeEmails(addresses, origin) {
  await sendFromTiago(addresses, accountMergeEmail({ origin }));
}
