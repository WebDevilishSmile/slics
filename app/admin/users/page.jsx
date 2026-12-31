import { toAdminUser } from '@/lib/serializers';
import { getPasswordUserIds, getSlicViewCounts, getUsers } from '@/lib/db/users';
import NoAccess from '@/components/admin/NoAccess';
import { getAreaSession, isSuperAdmin } from '@/lib/authz';
import { getAccountMerges, getConfirmedUserIds } from '@/lib/db/accountMerges';

import UserList from '@/components/admin/users/UserList';
import { Typography } from '@mui/material';
import HydrationGuard from '@/components/utility/HydrationGuard';

async function UsersPage() {
  const session = await getAreaSession('users');
  if (!session) return <NoAccess />;

  const [users, viewCounts, passwordIds, merges, confirmedIds] = await Promise.all([
    getUsers(),
    getSlicViewCounts(),
    getPasswordUserIds(),
    // What was decided about possible duplicates (docs/ACCOUNT-MERGE.md).
    getAccountMerges(),
    getConfirmedUserIds(),
  ]);
  // `hasPassword` puts "Reset password" on the card (docs/archive/PASSWORD-RESET.md);
  // only the flag, never the hash.
  const rows = users.map((user) => ({
    ...toAdminUser(user),
    hasPassword: passwordIds.has(user._id.toString()),
  }));

  return (
    <>
      <Typography variant='sectionHeading'>Users</Typography>

      <HydrationGuard>
        <UserList
          users={rows}
          viewCounts={viewCounts}
          merges={merges}
          confirmedIds={[...confirmedIds]}
          canMerge={isSuperAdmin(session)}
        />
      </HydrationGuard>
    </>
  );
}

export default UsersPage;
