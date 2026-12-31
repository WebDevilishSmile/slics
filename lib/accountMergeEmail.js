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

// To an account the super admin scheduled for deletion because someone says
// it's theirs and they can't get in (lib/db/lockedOut.js). It may not be, so
// this is the owner's chance to stop it. It never says who asked.
// → whether it was sent.
export async function sendDeletionWarning({ email, deleteAt }, origin) {
  const date = deleteAt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
  const subject = 'Your SLICs account will be deleted';
  const what = `We were asked to delete the SLICs account with this email address. It will be deleted after ${date}, with its tips and lookup history.`;
  const keep = 'If this account is yours and you want to keep it, sign in before then and tap Keep this account, or reply to this email.';
  const ignore = 'If you don’t want it, or don’t use SLICs, there’s nothing to do.';
  const [sent] = await sendFromTiago([email], {
    subject,
    text: ['Hi,', what, keep, `${origin}/home`, ignore, `SLICs · ${origin}`].join('\n\n'),
    html: layout({
      subject,
      preview: `Sign in before ${date} to keep it.`,
      heading: subject,
      origin,
      paragraphs: [what, keep],
      button: { href: `${origin}/home`, label: 'Open SLICs' },
      footer: [ignore],
    }),
  });
  return sent === true;
}

// One email per address, so neither account sees the other's. From Tiago, like
// the emails written on /admin/super/email, so a driver who isn't sure about it
// can reply. Never throws (lib/email.js).
async function sendFromTiago(addresses, message) {
  return Promise.all(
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
