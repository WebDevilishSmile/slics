import { cache } from 'react';

import { isSuperAdmin } from '@/lib/authz';
import { getFeatures } from '@/lib/db/appSettings';
import { getYearCard } from '@/lib/db/yearCard';
import { yearCardShowing } from '@/lib/yearCard';

// The signed-in driver's year-end card, or null when there's none to show: the
// banner isn't up for them (its dates are YEAR_CARD in constants.js, and only
// the super admin has it until "Year-end card for every driver" is on), they
// have too few lookups, or it couldn't be read. Never throws. /home
// (home/Banner.jsx) and the menu (header/UserMenu.jsx) both ask, so it's read
// once per request.
export const getDriverYearCard = cache(async (session) => {
  const preview = isSuperAdmin(session);
  const { yearCardOpen } = await getFeatures();
  if (!yearCardShowing(new Date(), { open: yearCardOpen, preview })) return null;
  try {
    const card = await getYearCard(session.user.id);
    return card && { ...card, member: Boolean(session.user.bmcMember) };
  } catch (error) {
    console.error('Error loading the year-end card:', error);
    return null;
  }
});
