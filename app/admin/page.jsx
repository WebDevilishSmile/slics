import { Typography, Paper } from '@mui/material';
import { redirect } from 'next/navigation';
import { areasOf, getSession, isStaff, isSuperAdmin } from '@/lib/authz';
import StaffHub from '@/components/admin/StaffHub';
import theme from '@/theme';

// The admins' hub: the banners and tiles of the tools their role has
// (docs/archive/STAFF-ROLES.md; every one by default). A dispatcher's hub is
// /dispatch, which the layout's staff check would otherwise let in here. The
// note previews moved to the super admin hub on 2026-10-16.
async function AdminPage() {
  const session = await getSession();
  if (!isStaff(session)) return null;
  if (session.user.role !== 'admin') redirect('/dispatch');

  return (
    <>
      <Typography variant='sectionHeading'>Admin</Typography>

      <Paper variant='panel' sx={{ maxWidth: theme.layout.width.wide, gap: 4 }}>
        <StaffHub
          areas={areasOf(session)}
          userId={session.user.id}
          superAdmin={isSuperAdmin(session)}
          // Admins and Supporters live under the hub (lib/authz.js). Email is
          // its page too, linked here as well so it's one tap from /admin.
          extraLinks={
            isSuperAdmin(session)
              ? [
                  { href: '/admin/super/email', label: 'Email', blurb: 'Write to drivers' },
                  { href: '/admin/super', label: 'Super Admin', blurb: 'Usage, features and health' },
                ]
              : []
          }
        />
      </Paper>
    </>
  );
}

export default AdminPage;
