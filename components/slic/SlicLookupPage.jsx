import { getCommentsBySlic } from '@/lib/db/comments';
import { countSlicViews } from '@/lib/db/slicViews';
import { getRouteNumSlics } from '@/lib/db/slicRoutes';
import { getDocumentSummaries } from '@/lib/db/slicDocuments';
import { toDriverSlics } from '@/lib/serializers';
import { CREATOR_VIEW_COUNT, countCreatorTips, creatorTips } from '@/lib/creatorData';

import Comments from '@/components/comments/Comments';
import CreatorMode from '@/components/creator/CreatorMode';
import LookupSkeleton from '@/components/home/LookupSkeleton';
import Main from '@/components/home/Main';
import PageContainer from '@/components/layout/PageContainer';
import HydrationGuard from '@/components/utility/HydrationGuard';

// The SLIC lookup screen, shared by /home (every SLIC) and /hubs (the UPS hubs
// only): the search, the looked-up SLIC's card (`?slic=`) and its Driver tips.
// The routes check the session and load `slics`; they differ only in the
// list, the `heading`, and what they put under it (`children`).
//
// With `creator` (creator mode, docs/CREATOR-MODE.md) `slics` and `user` are
// the made-up ones from lib/creatorData.js, already in the driver's shape, and
// nothing is read from the database: the counts are made up too, and
// CreatorMode answers the page's API calls in the browser.

// Which SLICs have directions as text (docs/SLIC-DIRECTIONS.md), so the card
// shows Directions without a call per lookup. Without them the card shows
// the PDF, so a failure here never breaks the lookup screen.
async function routeNumSlics() {
  try {
    return await getRouteNumSlics();
  } catch (error) {
    console.error('Error listing routes for the lookup page:', error);
    return new Set();
  }
}

// Which SLICs have photos or PDFs, and the first one's title (docs/SLIC-DIRECTIONS.md,
// stage 3), for the row under the card's tiles. Same rule: without them the
// card just doesn't offer them.
async function documentSummaries() {
  try {
    return await getDocumentSummaries();
  } catch (error) {
    console.error('Error listing documents for the lookup page:', error);
    return new Map();
  }
}

// The driver's lifetime lookup count, read with the page instead of by a call
// of its own. A counter is never worth failing the lookup screen over.
async function lookupCount(userId) {
  try {
    return await countSlicViews(userId);
  } catch (error) {
    console.error('Error counting lookups for the lookup page:', error);
    return 0;
  }
}

export default async function SlicLookupPage({
  searchParams,
  slics,
  user,
  heading,
  children,
  creator = false,
}) {
  const { slic } = await searchParams;

  if (creator) {
    return (
      <PageContainer>
        <CreatorMode />
        {heading}
        {children}

        <HydrationGuard fallback={<LookupSkeleton hasSlic={Boolean(slic)} />}>
          <Main
            slics={slics}
            commentsCount={slic ? countCreatorTips(creatorTips(), slic) : 0}
            viewCount={CREATOR_VIEW_COUNT}
            user={user}
          />
        </HydrationGuard>

        <Comments user={user} />
      </PageContainer>
    );
  }

  const [commentsCount, viewCount, withRoutes, withDocuments] = await Promise.all([
    slic ? getCommentsBySlic(slic).then((comments) => comments.length) : 0,
    lookupCount(user.id),
    routeNumSlics(),
    documentSummaries(),
  ]);

  return (
    <PageContainer>
      {heading}
      {children}

      <HydrationGuard fallback={<LookupSkeleton hasSlic={Boolean(slic)} />}>
        <Main
          slics={toDriverSlics(slics, withRoutes, withDocuments)}
          commentsCount={commentsCount}
          viewCount={viewCount}
          user={user}
        />
      </HydrationGuard>

      <Comments user={user} />
    </PageContainer>
  );
}
