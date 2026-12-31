import { areasOf, getCreatorMode, getSession } from '@/lib/authz';
import { STAFF_ROLES } from '@/constants';
import { Typography } from '@mui/material';

import { ObjectId } from 'mongodb';

import { getMyAccountMerge } from '@/lib/db/accountMerges';
import { getUnthankedSupport } from '@/lib/db/bmcEvents';
import { getAllSlics } from '@/lib/db/slics';
import { CREATOR_SLICS, creatorUser } from '@/lib/creatorData';
import { getRoleNotice, isIconNoticeDue } from '@/lib/db/users';
import { getHomeBase } from '@/lib/db/homeBase';
import { getDriverYearCard } from '@/lib/driverYearCard';
import { homeBaseIsFixed } from '@/lib/homeBase';

import CommentPrompt from '@/components/comments/CommentPrompt';
import AccountMergeCard from '@/components/home/AccountMergeCard';
import Banner from '@/components/home/Banner';
import HomeBaseCard from '@/components/home/HomeBaseCard';
import InstallNudge from '@/components/install/InstallNudge';
import NewIconNotice from '@/components/install/NewIconNotice';
import RedirectMessage from '@/components/layout/RedirectMessage';
import SlicLookupPage from '@/components/slic/SlicLookupPage';
import WelcomeCard from '@/components/staff/WelcomeCard';
import SupportThanks from '@/components/support/SupportThanks';

// A thank-you waiting for this driver (docs/archive/BMC-SUPPORT.md stage 3). Never
// worth failing the lookup page over.
async function unthankedSupport(userId) {
  try {
    return await getUnthankedSupport(new ObjectId(userId));
  } catch (error) {
    console.error('Error loading thank-you for /home:', error);
    return null;
  }
}

// Whether the "new app icon" notice is still due (install/NewIconNotice.jsx).
// Never worth failing the lookup page over either.
async function iconNoticeDue(userId) {
  try {
    return await isIconNoticeDue(userId);
  } catch (error) {
    console.error('Error loading icon notice for /home:', error);
    return false;
  }
}

// The welcome note waiting for someone just made an admin or a dispatcher
// (staff/WelcomeCard.jsx). Never worth failing the lookup page over.
async function roleNotice(userId) {
  try {
    return await getRoleNotice(userId);
  } catch (error) {
    console.error('Error loading the welcome note for /home:', error);
    return null;
  }
}

// Whether to ask which building this driver works out of
// (home/HomeBaseCard.jsx, docs/MULTI-HUB.md "Home base"): only an account with
// none that may set it itself. A failure skips the card.
async function homeBaseMissing(user) {
  if (homeBaseIsFixed(user)) return false;
  try {
    return !(await getHomeBase(user.id));
  } catch (error) {
    console.error('Error loading the home base for /home:', error);
    return false;
  }
}

// "Do you have two accounts?", while the super admin's question is open
// (home/AccountMergeCard.jsx, docs/ACCOUNT-MERGE.md). A failure skips it.
async function accountMerge(userId) {
  try {
    return await getMyAccountMerge(userId);
  } catch (error) {
    console.error('Error loading the two-accounts question for /home:', error);
    return null;
  }
}

export default async function Home({ searchParams }) {
  const session = await getSession();

  if (!session) {
    return (
      <RedirectMessage
        heading='You must be logged in to view SLICs.'
        redirect='/sign-in'
      />
    );
  }

  // Creator mode (docs/CREATOR-MODE.md): made-up SLICs and tips for a video,
  // with none of the notes and nudges below.
  if (await getCreatorMode(session)) {
    return (
      <SlicLookupPage
        creator
        searchParams={searchParams}
        slics={CREATOR_SLICS}
        user={creatorUser(session.user)}
        heading={<Typography variant='h1'>SLICs</Typography>}
      />
    );
  }

  const user = session.user;
  const firstName = user.name?.split(' ')[0];
  const [slics, support, iconDue, welcome, askHomeBase, year, twoAccounts] = await Promise.all([
    getAllSlics(),
    unthankedSupport(user.id),
    iconNoticeDue(user.id),
    // Only staff can have one, so a driver's /home doesn't ask.
    STAFF_ROLES.includes(user.role) ? roleNotice(user.id) : null,
    homeBaseMissing(user),
    getDriverYearCard(session),
    accountMerge(user.id),
  ]);

  return (
    <SlicLookupPage
      searchParams={searchParams}
      slics={slics}
      user={user}
      heading={
        <>
          {year && <Banner card={year} />}
          <Typography variant='h1'>SLICs</Typography>
        </>
      }
    >
      {twoAccounts && (
        <AccountMergeCard
          question={twoAccounts}
          user={{
            id: user.id,
            email: user.email,
            driverVerified: user.driverVerified === true,
            bmcMember: user.bmcMember === true,
          }}
        />
      )}
      {welcome && <WelcomeCard notice={welcome} areas={areasOf(session)} firstName={firstName} />}
      {support && <SupportThanks support={support} firstName={firstName} />}
      <InstallNudge />
      <NewIconNotice due={iconDue} />
      {askHomeBase && <HomeBaseCard profileHref={`/profile/${user.id}`} />}
      <CommentPrompt user={user} />
    </SlicLookupPage>
  );
}
