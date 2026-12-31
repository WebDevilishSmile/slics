import { cache } from 'react';

import { isSuperAdmin } from '@/lib/authz';
import { getFeatures } from '@/lib/db/appSettings';
import { getYearLeaders } from '@/lib/db/yearBadges';
import { getYearCard } from '@/lib/db/yearCard';
import { pickBadges, yearCardShowing } from '@/lib/yearCard';

// The ranked badges this driver placed for. Losing them never costs a driver
// the card.
async function placedIn(userId) {
  try {
    const top = await getYearLeaders();
    return Object.keys(top).filter((badge) => top[badge].includes(String(userId)));
  } catch (error) {
    console.error("Error ranking the year-end card's badges:", error);
    return [];
  }
}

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
    const [year, placed] = await Promise.all([getYearCard(session.user.id), placedIn(session.user.id)]);
    if (!year) return null;
    // The counts behind the badges stay here; the card only names the badges.
    const { routes, fixes, places, ...card } = year;
    return {
      ...card,
      member: Boolean(session.user.bmcMember),
      badges: pickBadges(placed, { slics: card.slics, routes, fixes, places }),
    };
  } catch (error) {
    console.error('Error loading the year-end card:', error);
    return null;
  }
});
