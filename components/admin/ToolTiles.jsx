'use client';

import Link from '@/components/utility/NextLink';
import {
  AdminPanelSettingsOutlined,
  AltRouteOutlined,
  CalendarMonthOutlined,
  ChatBubbleOutlineOutlined,
  FitnessCenterOutlined,
  FlagOutlined,
  GroupOutlined,
  HandymanOutlined,
  LocalShippingOutlined,
  MailOutlined,
  PhonelinkSetupOutlined,
  PlaceOutlined,
  VerifiedUserOutlined,
} from '@mui/icons-material';
import { Box, ButtonBase, Typography } from '@mui/material';

import { softPressSx, softRaised } from '@/components/utility/soft';

// By path, since the links come from constants.js, which the server reads too.
const ICONS = {
  '/admin/slics': PlaceOutlined,
  '/admin/routes': AltRouteOutlined,
  '/admin/reports': FlagOutlined,
  '/admin/planet-fitness': FitnessCenterOutlined,
  '/admin/driver-claims': VerifiedUserOutlined,
  '/admin/comments': ChatBubbleOutlineOutlined,
  '/admin/users': GroupOutlined,
  '/admin/jobs': LocalShippingOutlined,
  '/admin/cover': CalendarMonthOutlined,
  '/admin/cover/prototype': PhonelinkSetupOutlined,
  '/admin/super/email': MailOutlined,
  '/admin/super': AdminPanelSettingsOutlined,
};

function ToolTile({ href, label, blurb, status, index }) {
  const Icon = ICONS[href] ?? HandymanOutlined;
  return (
    <Box component='li' sx={{ display: 'flex' }}>
      <ButtonBase
        component={Link}
        href={href}
        className='enter'
        sx={[
          softRaised,
          softPressSx,
          {
            '--i': index,
            width: '100%',
            minHeight: '7.5rem',
            borderRadius: 4,
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            justifyContent: 'flex-start',
            gap: 0.5,
            textAlign: 'left',
          },
        ]}
      >
        <Icon aria-hidden='true' sx={{ color: 'primary.main', mb: 0.5 }} />
        <Typography component='span' sx={{ fontWeight: 700, lineHeight: 1.25 }}>
          {label}
        </Typography>
        {blurb && (
          <Typography component='span' variant='body2' color='text.secondary'>
            {blurb}
          </Typography>
        )}
        {status && (
          <Typography component='span' variant='body2' sx={{ color: 'primary.main', fontWeight: 700 }}>
            {status}
          </Typography>
        )}
      </ButtonBase>
    </Box>
  );
}

// A staff hub's tools (admin/StaffHub.jsx): a heading per group and a raised
// tile per tool, two across on a phone, with its icon, what it's for and, in
// brand blue, what's waiting there (`status`, by path). A client component
// because the soft sx helpers are functions, which can't be passed from a
// server page into MUI.
export default function ToolTiles({ groups, status = {}, label = 'Admin sections' }) {
  // Tiles come in one after another across the groups, not each group at once.
  const starts = groups.map((_, at) => groups.slice(0, at).reduce((sum, group) => sum + group.links.length, 0));
  return (
    <Box
      component='nav'
      aria-label={label}
      sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 4 }}
    >
      {groups.map((group, at) => (
        <Box component='section' key={group.key} aria-labelledby={`tools-${group.key}`}>
          <Typography id={`tools-${group.key}`} variant='h6' component='h3' sx={{ fontWeight: 700, mb: 1.5 }}>
            {group.label}
          </Typography>
          <Box
            component='ul'
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
              gap: { xs: 1.5, sm: 2 },
            }}
          >
            {group.links.map((link, index) => (
              <ToolTile key={link.href} {...link} status={status[link.href]} index={starts[at] + index} />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
