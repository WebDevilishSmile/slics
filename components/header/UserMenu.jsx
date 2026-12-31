'use client';

import { Suspense, use, useEffect, useState } from 'react';
import Link from '@/components/utility/NextLink';
import { usePathname } from 'next/navigation';
import {
  AdminPanelSettingsOutlined,
  BadgeOutlined,
  CelebrationOutlined,
  CheckroomOutlined,
  CloseOutlined,
  EventAvailableOutlined,
  HelpOutline,
  HistoryOutlined,
  HubOutlined,
  InfoOutlined,
  LocalCafeOutlined,
  LocalShippingOutlined,
  LoginOutlined,
  LogoutOutlined,
  MenuOutlined,
  OpenInNew,
  PersonOutline,
  SearchOutlined,
  SignpostOutlined,
  WorkOutline,
} from '@mui/icons-material';
import {
  Badge,
  Box,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  SwipeableDrawer,
  Typography,
  useMediaQuery,
} from '@mui/material';

import {
  BMC_URL,
  COVERS_NEW_DAYS,
  COVERS_OPEN,
  JOBS_NEW_DAYS,
  JOBS_OPEN,
  PLACES_NEW_UNTIL,
  YEAR_CARD,
} from '@/constants';
import { refreshAdminAlerts } from '@/lib/adminAlertsStore';
import { useOpenDisputesCount } from '@/lib/coverDisputesStore';
import { usePendingClaimsCount } from '@/lib/driverClaimsStore';
import { useJobChangesCount } from '@/lib/jobChangesStore';
import { useCoverJobChangesCount } from '@/lib/coverJobChangesStore';
import { coversAllowed, jobsAllowed } from '@/lib/featureAccess';
import { turnOffThisDevice } from '@/lib/pushDevice';
import { useOpenReportsCount } from '@/lib/slicReportsStore';
import { useOpenRouteSuggestionsCount } from '@/lib/routeSuggestionsStore';
import { useHomeBaseRequestsCount } from '@/lib/homeBaseRequestsStore';
import { useLockedOutCount } from '@/lib/lockedOutStore';
import { useOpenCoverReportsCount } from '@/lib/coverReportsStore';
import { userHasArea } from '@/lib/staffAreas';

import CreatorModeSwitch from '@/components/creator/CreatorModeSwitch';
import InstallMenuItem from '@/components/install/InstallMenuItem';
import ModeSwitch from '@/components/layout/ModeSwitch';
import SlicsMark from '@/components/utility/SlicsMark';
import { softListItemSx } from '@/components/utility/soft';
import VerifiedBadge from '@/components/utility/VerifiedBadge';

const MENU_ID = 'app-menu';

// The tools whose counts are in the menu's alerts (GET /api/admin-alerts):
// jobs, cover jobs and cover reports, SLIC reports, claims with disputes,
// route suggestions, and home building changes drivers asked for (Users).
const ALERT_AREAS = ['jobs', 'covers', 'reports', 'driverClaims', 'slics', 'users'];

// Every row is at least 48px tall — a driver's thumb, maybe gloved, in a cab
// (UI-SUGGESTIONS.md "Design target"). Soft rows (utility/soft.js): the
// current page is pressed in, with a bold label and a brand-colored icon.
// primary.main is picked per scheme to read on that scheme's surface (#31).
const rowSx = [
  softListItemSx,
  {
    minHeight: '3rem',
    '&.Mui-selected .MuiListItemText-primary': { fontWeight: 700 },
    '&.Mui-selected .MuiListItemIcon-root': { color: 'primary.main' },
  },
];

// The menu's groups are told apart by space, not divider lines.
const groupSx = { display: 'flex', flexDirection: 'column', gap: 0.5, py: 1.5 };

// An internal page. next/link makes it a client-side navigation instead of a
// full reload (#53). `onClick` closes the drawer on the tap itself, so it's
// out of the way while the page loads and also closes for the page that's
// already open (which has no route change to close it).
function NavItem({ href, label, secondary, icon, current, onClick }) {
  return (
    <ListItem disablePadding>
      <ListItemButton
        component={Link}
        href={href}
        onClick={onClick}
        selected={current}
        aria-current={current ? 'page' : undefined}
        sx={rowSx}
      >
        <ListItemIcon>{icon}</ListItemIcon>
        <ListItemText primary={label} secondary={secondary} />
      </ListItemButton>
    </ListItem>
  );
}

function ExternalItem({ href, label, icon }) {
  return (
    <ListItem disablePadding>
      <ListItemButton
        component='a'
        href={href}
        target='_blank'
        rel='noopener noreferrer'
        sx={rowSx}
      >
        <ListItemIcon>{icon}</ListItemIcon>
        <ListItemText primary={label} />
        <OpenInNew
          fontSize='small'
          color='action'
          titleAccess='opens in a new tab'
        />
      </ListItemButton>
    </ListItem>
  );
}

// The driver's year-end card (yearCard/YearCardDialog.jsx), for as long as the
// banner on /home is up, so dismissing the banner doesn't lose the card.
// `ready` is a promise of whether this driver has one (Header.jsx); the row
// waits for it, the rest of the menu doesn't. /home opens the card
// (home/Banner.jsx).
function YearCardItem({ ready, onClick }) {
  if (!use(ready)) return null;
  return (
    <NavItem
      onClick={onClick}
      href='/home?card=year'
      label={`Your ${YEAR_CARD.year}`}
      secondary='Your year in SLICs'
      icon={<CelebrationOutlined />}
    />
  );
}

// The header menu: a drawer from the left, grouped as UI-SUGGESTIONS.md #50
// lays out — where you go every day, your account, outside links, then
// settings. Swipe it left, tap outside or press Escape to close it.
// `signOutAction` is a server action from Header.jsx; signing out first turns
// this device's notifications off (lib/pushDevice.js), so the next driver to
// use it isn't sent this account's. `features` is the
// session's feature switches (auth.js, lib/db/appSettings.js); the constants
// are the defaults when there's none. `creatorMode` is null unless the
// account can use creator mode (the super admin, docs/CREATOR-MODE.md), else
// whether it's on; while it is, `user` is the made-up driver. `hasYearCard`
// is for YearCardItem above, or null.
function UserMenu({ user, features, creatorMode = null, hasYearCard = null, signOutAction }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // The push row is deleted while the session still exists.
  const signOut = async () => {
    await turnOffThisDevice();
    await signOutAction();
  };
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  // Staff (admins and dispatch, docs/archive/STAFF-ROLES.md): Jobs-tab and cover-tab
  // changes they haven't seen (alerts, docs/ON-CALL-SHEET-SYNC.md;
  // /admin/jobs and /admin/cover/jobs clear them), open SLIC reports
  // (RECOMMENDATIONS.md #5; they count until closed on /admin/reports) and
  // driver claims waiting for a decision and open cover list disputes
  // (docs/COVER-BIDDING.md), rechecked on route changes with one call, at
  // most once a minute (lib/adminAlertsStore.js). Each count is 0 outside the
  // account's tools, so a dispatcher with SLICs alone never has a badge.
  const isAdmin = user?.role === 'admin';
  // Only the tools with alerts: a dispatcher with SLICs alone makes no call.
  const hasAlerts = ALERT_AREAS.some((key) => userHasArea(user, key));
  // The Dispatch row: dispatchers, and super admins to see what Dispatch sees.
  const isDispatch = user?.role === 'dispatch';
  const showDispatch = isDispatch || (isAdmin && user?.superAdmin === true);
  const jobChanges = useJobChangesCount();
  const coverJobChanges = useCoverJobChangesCount();
  const openReports = useOpenReportsCount();
  const pendingClaims = usePendingClaimsCount();
  const openDisputes = useOpenDisputesCount();
  const openCoverReports = useOpenCoverReportsCount();
  const openRouteSuggestions = useOpenRouteSuggestionsCount();
  const homeBaseRequests = useHomeBaseRequestsCount();
  const lockedOut = useLockedOutCount();
  const alerts =
    jobChanges +
    coverJobChanges +
    openReports +
    pendingClaims +
    openDisputes +
    openCoverReports +
    openRouteSuggestions +
    homeBaseRequests +
    lockedOut;
  const alertsText = [
    jobChanges && `${jobChanges} job change${jobChanges === 1 ? '' : 's'}`,
    coverJobChanges && `${coverJobChanges} cover job change${coverJobChanges === 1 ? '' : 's'}`,
    openReports && `${openReports} SLIC report${openReports === 1 ? '' : 's'}`,
    pendingClaims && `${pendingClaims} driver claim${pendingClaims === 1 ? '' : 's'}`,
    openDisputes && `${openDisputes} cover list dispute${openDisputes === 1 ? '' : 's'}`,
    openCoverReports && `${openCoverReports} cover report${openCoverReports === 1 ? '' : 's'}`,
    openRouteSuggestions &&
      `${openRouteSuggestions} route suggestion${openRouteSuggestions === 1 ? '' : 's'}`,
    homeBaseRequests &&
      `${homeBaseRequests} building change${homeBaseRequests === 1 ? '' : 's'}`,
    lockedOut && `${lockedOut} locked-out driver${lockedOut === 1 ? '' : 's'}`,
  ]
    .filter(Boolean)
    .join(', ');
  useEffect(() => {
    if (!hasAlerts) return;
    refreshAdminAlerts();
  }, [hasAlerts, pathname]);
  // Covers is for staff with the Covers area while it's tested, until the
  // super admin's switch opens it (coversAllowed, the rule canUseCovers in
  // lib/authz.js uses too).
  const coversOpen = features?.coversOpen ?? COVERS_OPEN;
  const canUseCovers = coversAllowed(user, features);
  // Once it's open, the row says "New" for COVERS_NEW_DAYS after the switch.
  const coversOpenedAt = coversOpen ? Date.parse(features?.coversOpenedAt ?? '') : NaN;
  const coversIsNew = Date.now() < coversOpenedAt + COVERS_NEW_DAYS * 24 * 60 * 60 * 1000;
  // Jobs (/jobs, docs/JOBS-PAGE.md) is for staff with the Jobs tool while
  // it's tested, then every verified driver once the super admin's switch
  // opens it (jobsAllowed, the rule canUseJobs in lib/authz.js uses too). Its
  // row says "New" for JOBS_NEW_DAYS after the switch.
  const jobsOpen = features?.jobsOpen ?? JOBS_OPEN;
  const canUseJobs = jobsAllowed(user, features);
  const jobsOpenedAt = jobsOpen ? Date.parse(features?.jobsOpenedAt ?? '') : NaN;
  const jobsIsNew = Date.now() < jobsOpenedAt + JOBS_NEW_DAYS * 24 * 60 * 60 * 1000;
  // Places opened to everyone on 2026-10-12; its row says "New" until the
  // date the super admin set.
  const placesIsNew = new Date().toISOString() < (features?.placesNewUntil ?? PLACES_NEW_UNTIL);

  const handleOpen = () => setOpen(true);
  const handleClose = () => setOpen(false);

  // Close on sign-out, and on any route change (a menu tap, back/forward).
  useEffect(() => {
    if (!user) setOpen(false);
  }, [user]);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // `section` also marks the row on that route's sub-pages (/admin/slics).
  const isCurrent = (href, section = false) =>
    pathname === href || (section && pathname.startsWith(`${href}/`));
  const firstName = user?.name?.split(' ').at(0);

  return (
    <>
      <IconButton
        // On the blue header the focus outline takes the icon's color.
        sx={{ color: 'text.light', '&.Mui-focusVisible': { outlineColor: 'currentColor' } }}
        onClick={handleOpen}
        aria-label={hasAlerts && alerts ? `Open menu, ${alertsText}` : 'Open menu'}
        aria-expanded={open}
        aria-controls={MENU_ID}
      >
        <Badge variant='dot' color='error' invisible={!hasAlerts || !alerts}>
          <MenuOutlined />
        </Badge>
      </IconButton>

      <SwipeableDrawer
        anchor='left'
        open={open}
        onOpen={handleOpen}
        onClose={handleClose}
        // Opening is the button's job: an edge swipe fights iOS's back gesture.
        disableSwipeToOpen
        // Mounted only while open. SwipeableDrawer keeps a closed menu in the
        // page just off-screen, where every page load prefetched its links.
        ModalProps={{ keepMounted: false }}
        transitionDuration={reduceMotion ? 0 : undefined}
        slotProps={{
          paper: {
            id: MENU_ID,
            component: 'nav',
            'aria-label': 'Main menu',
            sx: { width: 'min(20rem, 80vw)' },
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            px: 2,
            py: 2,
            bgcolor: 'primary.dark',
            color: 'common.white',
          }}
        >
          <SlicsMark sx={{ fontSize: '2.4rem', flexShrink: 0 }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              variant='h6'
              component='p'
              sx={{ fontWeight: 800, lineHeight: 1.2 }}
            >
              SLICs
            </Typography>
            <Typography variant='body2' noWrap>
              {firstName ? `Hi, ${firstName}` : 'Not signed in'}
              {firstName && user.driverVerified && <VerifiedBadge color='inherit' />}
            </Typography>
          </Box>
          <IconButton
            onClick={handleClose}
            aria-label='Close menu'
            sx={{ color: 'inherit', '&.Mui-focusVisible': { outlineColor: 'currentColor' } }}
          >
            <CloseOutlined />
          </IconButton>
        </Box>

        {user && (
          <>
            <List sx={groupSx}>
              <NavItem
                onClick={handleClose}
                href='/home'
                label='Look up a SLIC'
                icon={<SearchOutlined />}
                current={isCurrent('/home', true)}
              />
              <NavItem
                onClick={handleClose}
                href='/hubs'
                label='All Hubs'
                icon={<HubOutlined />}
                current={isCurrent('/hubs')}
              />
              {/* Its name doesn't say what's there, so the row does. */}
              <NavItem
                onClick={handleClose}
                href='/places'
                label='Places'
                secondary={
                  placesIsNew ? 'New · Fuel, food, restrooms' : 'Fuel, food, restrooms'
                }
                icon={<SignpostOutlined />}
                current={isCurrent('/places')}
              />
              {user.bmcMember && (
                <NavItem
                  onClick={handleClose}
                  href='/history'
                  label='My History'
                  secondary='Member only'
                  icon={<HistoryOutlined />}
                  current={isCurrent('/history')}
                />
              )}
              {hasYearCard && (
                <Suspense fallback={null}>
                  <YearCardItem ready={hasYearCard} onClick={handleClose} />
                </Suspense>
              )}
              {canUseCovers && (
                <NavItem
                  onClick={handleClose}
                  href='/covers'
                  label='Covers'
                  secondary={
                    coversOpen
                      ? coversIsNew
                        ? 'New · Cover jobs and your call-in'
                        : undefined
                      : 'Admin only for now'
                  }
                  icon={<EventAvailableOutlined />}
                  current={isCurrent('/covers')}
                />
              )}
              {canUseJobs && (
                <NavItem
                  onClick={handleClose}
                  href='/jobs'
                  label='Jobs'
                  secondary={
                    jobsOpen
                      ? jobsIsNew
                        ? 'New · Every bid job and its times'
                        : undefined
                      : 'Admin only for now'
                  }
                  icon={<WorkOutline />}
                  current={isCurrent('/jobs')}
                />
              )}
            </List>
          </>
        )}

        <List sx={groupSx}>
          {user && (
            <NavItem
              onClick={handleClose}
              href={`/profile/${user.id}`}
              label='Profile'
              icon={<PersonOutline />}
              current={isCurrent(`/profile/${user.id}`)}
            />
          )}
          <NavItem
            onClick={handleClose}
            href='/about'
            label='About'
            icon={<InfoOutlined />}
            current={isCurrent('/about')}
          />
          <NavItem
            onClick={handleClose}
            href='/help'
            label='Help'
            icon={<HelpOutline />}
            current={isCurrent('/help')}
          />
          {user?.role === 'admin' && (
            <NavItem
              onClick={handleClose}
              href='/admin'
              label='Admin'
              secondary={alerts ? alertsText : 'Admin only'}
              icon={
                <Badge badgeContent={alerts} color='error' max={99}>
                  <AdminPanelSettingsOutlined />
                </Badge>
              }
              current={isCurrent('/admin', true)}
            />
          )}
          {showDispatch && (
            <NavItem
              onClick={handleClose}
              href='/dispatch'
              label='Dispatch'
              secondary={!isDispatch ? 'What Dispatch sees' : alerts ? alertsText : 'Dispatch only'}
              icon={
                // A super admin's alerts are on the Admin row.
                <Badge badgeContent={isDispatch ? alerts : 0} color='error' max={99}>
                  <LocalShippingOutlined />
                </Badge>
              }
              current={isCurrent('/dispatch')}
            />
          )}
          <InstallMenuItem />
        </List>

        {user && (
          <List
            sx={groupSx}
            subheader={
              <ListSubheader disableSticky sx={{ bgcolor: 'transparent' }}>
                Links
              </ListSubheader>
            }
          >
            <ExternalItem
              href='https://www.upsers.com'
              label='UPSers'
              icon={<BadgeOutlined />}
            />
            <ExternalItem
              href='https://vestisuniforms.com/ups/'
              label='Socks'
              icon={<CheckroomOutlined />}
            />
            <ExternalItem
              href={BMC_URL}
              label='Buy me a Coffee'
              icon={<LocalCafeOutlined />}
            />
          </List>
        )}

        <List sx={groupSx}>
          <ModeSwitch />
          {creatorMode !== null && <CreatorModeSwitch on={creatorMode} />}
          {user ? (
            <ListItem disablePadding>
              {/* A flex row, so the button grows to fill it inside its
                  margins. `width: 100%` plus the row's mx overflowed the
                  drawer and made it scroll sideways on a phone. */}
              <Box
                component='form'
                action={signOut}
                sx={{ display: 'flex', width: '100%' }}
              >
                <ListItemButton
                  component='button'
                  type='submit'
                  sx={rowSx}
                >
                  <ListItemIcon>
                    <LogoutOutlined />
                  </ListItemIcon>
                  <ListItemText primary='Sign out' />
                </ListItemButton>
              </Box>
            </ListItem>
          ) : (
            <NavItem
              onClick={handleClose}
              href='/sign-in'
              label='Sign in'
              icon={<LoginOutlined />}
              current={isCurrent('/sign-in')}
            />
          )}
        </List>
      </SwipeableDrawer>
    </>
  );
}

export default UserMenu;
