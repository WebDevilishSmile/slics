import { COMPOSE_EMAIL_FROM_NAME, CONTACT_EMAIL } from '@/constants';
import { emailLayout as layout } from '@/lib/emailLayout';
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

// One email per address, so neither account sees the other's. From Tiago, like
// the emails written on /admin/super/email, so a driver who isn't sure about it
// can reply. Never throws (lib/email.js).
export async function sendAccountMergeEmails(addresses, origin) {
  const message = accountMergeEmail({ origin });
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
