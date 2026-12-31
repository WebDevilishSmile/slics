'use client';

import Link from '@/components/utility/NextLink';
import { ChevronRightOutlined, LockPersonOutlined } from '@mui/icons-material';
import { Button } from '@mui/material';

import SoftNotice from '@/components/utility/SoftNotice';
import { softPressSx, softRaisedSmall } from '@/components/utility/soft';

// The super admin's /admin banner for drivers who can't get into their other
// account (docs/ACCOUNT-MERGE.md stage 4). `count` comes from countLockedOut.
// Renders nothing when none wait.
export default function LockedOutNotice({ count }) {
  if (!count) return null;

  return (
    <SoftNotice
      icon={<LockPersonOutlined />}
      actions={
        <Button
          component={Link}
          href='/admin/users'
          endIcon={<ChevronRightOutlined />}
          sx={[softRaisedSmall, softPressSx, { px: 2.5, minHeight: '2.75rem', ml: 1 }]}
        >
          Review
        </Button>
      }
    >
      <strong>
        {count} driver{count === 1 ? '' : 's'}
      </strong>{' '}
      can&apos;t get into their other account
    </SoftNotice>
  );
}
