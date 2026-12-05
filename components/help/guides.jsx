import {
  AddLocationAltOutlined,
  AlarmOutlined,
  ChatBubbleOutline,
  ContentCopy,
  DirectionsOutlined,
  ForumOutlined,
  InstallMobileOutlined,
  LockResetOutlined,
  LoginOutlined,
  MenuOutlined,
  NotificationsActiveOutlined,
  OutlinedFlag,
  PhoneOutlined,
  PlaylistAdd,
  RateReviewOutlined,
  SearchOutlined,
  SignpostOutlined,
  ThumbUpOutlined,
  VerifiedOutlined,
  WorkOutline,
} from '@mui/icons-material';
import { Box, Link } from '@mui/material';

import { CONTACT_EMAIL } from '@/constants';

// The words on a button or label, as the driver sees them on screen. Bold in
// the text color, not brand blue: blue on this page means a link you can tap.
function Tap({ children }) {
  return (
    <Box component='strong' sx={{ color: 'text.primary', fontWeight: 700 }}>
      {children}
    </Box>
  );
}

// The how-to guides on /help, grouped as the page shows them. Each guide's
// `id` is its anchor (/help#navigate), so a link to one guide can be texted
// to a driver. Steps are short, one action each, and name buttons exactly as
// the app labels them, so keep them in step with the UI when a label changes.
// `screen` names the picture the guide shows, with its control lit: a control
// on the example SLIC card (ExampleSlicCard.jsx) or one of HelpScreens.jsx.
// `feature` names a switch on /admin/super/features (lib/db/appSettings.js):
// the guide shows only while it's on, so drivers aren't told about something
// they don't have yet (visibleHelpSections).
// The how-to reels on @slics_app (constants.js INSTAGRAM_URL) that a guide
// covers, by the guide's id. Every reel and where it's linked is listed in
// docs/guides/REELS.md; keep the two in step. Each guide with reels ends its
// steps with a link per reel (HelpGuide.jsx): `label` names a second one, and
// the first says "Watch it on Instagram". A guide behind a `feature` shows its
// reels only while the switch is on, like the guide itself. A link, never an
// embed: the privacy page promises no third-party tracking, and the CSP's
// frame-src is 'none'.
export const GUIDE_VIDEOS = {
  search: [{ url: 'https://www.instagram.com/reel/DfvnFZ1Ag2C/' }], // Look up any SLIC in Seconds
  install: [{ url: 'https://www.instagram.com/reel/Dfvmy2iAjL4/' }], // Add SLICs to Your Home Screen
  'post-tip': [{ url: 'https://www.instagram.com/reel/DfwwtT-Ao3B/' }], // Help the Next Driver
  pdf: [
    { url: 'https://www.instagram.com/reel/DfvncEkgcKn/' }, // NEW: Truck Directions
    { url: 'https://www.instagram.com/reel/DfvqPhOgaJE/', label: 'Watch how to suggest a change' }, // Know a Better Way
  ],
  verify: [{ url: 'https://www.instagram.com/reel/DfvqcIVgOUb/' }], // Get Verified for Covers
  'cover-list': [{ url: 'https://www.instagram.com/reel/DfvrEPagt7g/' }], // Build Your Cover List
};

// The sections with only the guides whose `feature` is on. `features` is
// getFeatures() (lib/db/appSettings.js). A section with none left is dropped.
export function visibleHelpSections(features) {
  return HELP_SECTIONS.map((section) => ({
    ...section,
    guides: section.guides.filter((guide) => !guide.feature || features?.[guide.feature] === true),
  })).filter((section) => section.guides.length > 0);
}

export const HELP_SECTIONS = [
  {
    id: 'getting-started',
    title: 'Getting started',
    guides: [
      {
        id: 'sign-in',
        title: 'Sign in for the first time',
        icon: LoginOutlined,
        steps: [
          <>
            On your phone, go to <strong>www.slics.app</strong> and tap{' '}
            <Tap>Sign in or sign up</Tap>.
          </>,
          <>
            If you use Gmail, tap <Tap>Continue with Google</Tap> and pick your
            account. That&apos;s it. Skip to step 5.
          </>,
          <>
            No Gmail? Under &ldquo;or use your email&rdquo;, tap{' '}
            <Tap>Create one</Tap>.
          </>,
          <>
            Type your first name, last name, email and a password (at least 8
            letters or numbers). Tap the eye to check what you typed, then
            tap <Tap>Create account</Tap>.
          </>,
          <>
            SLICs opens on the lookup page. Type a SLIC code to look one up.
          </>,
        ],
        notes: [
          <>
            Next time, type your email and password and tap <Tap>Sign in</Tap>.
            Most phones stay signed in, so you may not need to.
          </>,
          <>
            Made an account with your email? We send it a link: tap{' '}
            <Tap>Confirm my email</Tap> in it. Nothing waits on it, but it
            keeps anyone else from claiming your address. Lost it? Your profile
            has <Tap>Send link</Tap>.
          </>,
          <>
            Can&apos;t get in? See{' '}
            <Link href='#forgot-password'>Forgot your password</Link>.
          </>,
        ],
      },
      {
        id: 'forgot-password',
        title: 'Forgot your password',
        icon: LockResetOutlined,
        intro: 'You can set a new one yourself from the sign-in page.',
        steps: [
          <>
            On the sign-in page, tap <Tap>Forgot your password?</Tap> under{' '}
            <Tap>Sign in</Tap>.
          </>,
          <>
            Type the email you signed up with and tap{' '}
            <Tap>Send reset link</Tap>.
          </>,
          <>
            Open the email from SLICs and tap the link in it. It works once,
            for 30 minutes.
          </>,
          <>
            Type a new password twice and tap <Tap>Change password</Tap>.
          </>,
          <>Sign in with your new password.</>,
        ],
        notes: [
          <>
            Signed up with Google? You don&apos;t have a SLICs password. Tap{' '}
            <Tap>Continue with Google</Tap> instead.
          </>,
          <>
            No email after a few minutes? Check your spam folder. Still
            nothing? Email{' '}
            <Link href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</Link> and
            the admin will send you a reset link.
          </>,
          <>
            Want a new password while you&apos;re signed in? On your profile,
            tap the gear, then <Tap>Change password</Tap>. It signs you out
            everywhere, so sign in again with the new one.
          </>,
        ],
      },
      {
        id: 'install',
        title: 'Put SLICs on your home screen',
        icon: InstallMobileOutlined,
        intro: 'Then SLICs opens with one tap, like any other app.',
        steps: [
          <>
            <strong>iPhone:</strong> open SLICs in Safari. Tap the{' '}
            <Tap>Share</Tap> button (a square with an arrow pointing up) at the
            bottom of the screen.
          </>,
          <>
            Scroll down and tap <Tap>Add to Home Screen</Tap>, then tap{' '}
            <Tap>Add</Tap>.
          </>,
          <>
            <strong>Android:</strong> when SLICs says &ldquo;Add SLICs to your
            home screen&rdquo;, tap <Tap>Install</Tap>. Or open the menu (
            <MenuOutlined fontSize='inherit' sx={{ verticalAlign: '-0.15em' }} />{' '}
            at the top left) and tap <Tap>Install app</Tap>.
          </>,
          <>Look for the SLICs icon on your home screen and tap it.</>,
        ],
        notes: [
          <>
            The first time you open it from the home screen, you&apos;ll be
            asked to sign in again. That&apos;s normal.
          </>,
        ],
      },
      {
        id: 'menu',
        screen: 'menu',
        title: 'Find your way around',
        icon: MenuOutlined,
        steps: [
          <>
            Tap the menu button (three lines) at the top left of the screen.
          </>,
          <>
            <Tap>Look up a SLIC</Tap> takes you to the search.{' '}
            <Tap>All Hubs</Tap> shows only UPS buildings. <Tap>Places</Tap>{' '}
            has fuel, food and restrooms other drivers have found.
          </>,
          <>
            <Tap>Profile</Tap> shows your account and the tips you&apos;ve
            posted. <Tap>Help</Tap> brings you back to this page.
          </>,
          <>
            Driving at night? Turn on <Tap>Dark mode</Tap> near the bottom of
            the menu.
          </>,
          <>To close the menu, tap the X or anywhere outside it.</>,
        ],
      },
    ],
  },
  {
    id: 'looking-up',
    title: 'Looking up a SLIC',
    guides: [
      {
        id: 'search',
        screen: 'search',
        title: 'Look up a SLIC',
        icon: SearchOutlined,
        steps: [
          <>
            Tap the search bar that says <Tap>SLIC, code or name</Tap>.
          </>,
          <>
            Type the SLIC number dispatch gave you, like 1809. You can also
            type the letter code, the customer&apos;s name or the town.
          </>,
          <>Tap the right one in the list.</>,
          <>
            The card shows the name, the SLIC number and the address. It also
            says <Tap>Center</Tap> for a UPS building or <Tap>Customer</Tap>.
          </>,
        ],
        notes: [
          <>
            Tap the search bar before you type. The SLICs you looked up lately
            show at the top under &ldquo;Recent&rdquo;.
          </>,
        ],
      },
      {
        id: 'navigate',
        screen: 'navigate',
        title: 'Get directions',
        icon: DirectionsOutlined,
        steps: [
          <>Look up the SLIC.</>,
          <>
            Tap the big blue <Tap>Open map</Tap> button. The address opens in
            your maps app.
          </>,
          <>
            Tap <Tap>Start</Tap> in the maps app and drive.
          </>,
        ],
        notes: [
          <>
            A maps app routes you like a car. It doesn&apos;t know about low
            bridges, weight limits or roads trucks can&apos;t use. If you&apos;re
            not sure of the way, ask dispatch for directions.
          </>,
          <>
            On an iPhone, the small button next to Open map picks Google Maps
            or Apple Maps. SLICs remembers your choice.
          </>,
          <>
            Check the driver tips before you leave. They warn about low
            bridges, wrong entrances and roads to avoid.
          </>,
        ],
      },
      {
        id: 'call',
        screen: 'call',
        title: 'Call the building',
        icon: PhoneOutlined,
        steps: [
          <>Look up the SLIC.</>,
          <>
            Tap <Tap>Call</Tap> under the Open map button. Your phone dials
            that building&apos;s dispatch.
          </>,
        ],
        notes: [
          <>
            Only UPS buildings have a Call button. If you need a number for a
            customer, check the driver tips.
          </>,
        ],
      },
      {
        id: 'copy',
        screen: 'copy',
        title: 'Copy the address',
        icon: ContentCopy,
        steps: [
          <>Look up the SLIC.</>,
          <>
            Tap the copy button next to the address. It turns into a check
            mark when it&apos;s copied.
          </>,
          <>
            Open the other app, press and hold where you want the address,
            and tap <Tap>Paste</Tap>.
          </>,
        ],
      },
      {
        // The id stays 'pdf' (it was the PDF guide until 2026-11-12), so
        // links to /help#pdf still land here.
        id: 'pdf',
        screen: 'pdf',
        title: 'Read the directions',
        icon: DirectionsOutlined,
        steps: [
          <>Look up the SLIC.</>,
          <>
            Tap <Tap>Directions</Tap>. The route opens as numbered steps, with
            how to get in at the end.
          </>,
          <>
            If there&apos;s more than one way, tap the one you take at the
            top. The app remembers it.
          </>,
          <>
            Tap <Tap>Step by step</Tap> for one big step at a time, or{' '}
            <Tap>Read aloud</Tap> to hear them. <Tap>Print</Tap> prints the
            directions or saves them as a PDF.
          </>,
        ],
        notes: [
          <>Read the steps before you pull out, or while you&apos;re stopped.</>,
          <>
            Some SLICs have photos or PDFs too, such as a railyard map: a row
            under the card&apos;s buttons, named after it. Tap it to open it,
            a photo full screen.
          </>,
          <>
            Know a better way? Tap <Tap>Suggest a change</Tap> in the
            directions, or <Tap>Add directions</Tap> under a SLIC that has none.
            An admin checks it before drivers see it.
          </>,
          <>
            Some SLICs still show a <Tap>PDF</Tap> button instead, which opens
            the old directions sheet. No button means there are no directions
            yet.
          </>,
        ],
      },
    ],
  },
  {
    id: 'tips',
    title: 'Driver tips & reports',
    guides: [
      {
        id: 'read-tips',
        screen: 'tips',
        title: 'Read driver tips',
        icon: ChatBubbleOutline,
        intro: 'Tips are notes from other drivers who have been there.',
        steps: [
          <>Look up the SLIC.</>,
          <>
            Tap <Tap>Tips</Tap>, or scroll down to &ldquo;Driver tips&rdquo;.
            The number on the button is how many tips there are. A red number
            means there are new ones since you last looked.
          </>,
          <>
            Tap <Tap>Top</Tap> for the most helpful tips first, or{' '}
            <Tap>Newest</Tap> for the latest.
          </>,
        ],
        notes: [
          <>
            Each tip says how long ago it was posted. A gate code from last
            year may not work anymore.
          </>,
        ],
      },
      {
        id: 'post-tip',
        screen: 'post-tip',
        title: 'Post a tip',
        icon: RateReviewOutlined,
        intro: 'Know where the real entrance is, or who to call? Help the next driver.',
        steps: [
          <>Look up the SLIC and scroll down to &ldquo;Driver tips&rdquo;.</>,
          <>
            Under &ldquo;Share a tip with the next driver&rdquo;, tap the box
            and type your tip. Keep it short and clear.
          </>,
          <>
            Tap <Tap>Post tip</Tap>.
          </>,
        ],
        notes: [
          <>
            Want to mark an exact spot, like a hidden gate? Tap{' '}
            <Tap>Add pin</Tap>. If you&apos;re standing there, tap{' '}
            <Tap>Use my location</Tap>.
          </>,
          <>
            Know who to call? Tap <Tap>Add phone</Tap> and type the number.
            Other drivers see it as a button that calls it.
          </>,
          <>
            After you look up a SLIC, the app may ask &ldquo;How was
            it?&rdquo; when you come back. Tap <Tap>Leave a tip</Tap>,{' '}
            <Tap>Not now</Tap>, or <Tap>Don&apos;t ask again for 2 weeks</Tap>.
          </>,
        ],
      },
      {
        id: 'vote',
        title: 'Vote, reply, or change your tip',
        icon: ThumbUpOutlined,
        steps: [
          <>
            Tip helped? Tap the thumbs up. Tip is wrong? Tap the thumbs down.
            Tap it again to take your vote back.
          </>,
          <>
            Tap <Tap>Reply</Tap> to answer a tip, like &ldquo;still true as of
            today.&rdquo;
          </>,
          <>
            On your own tips, tap the pencil to change it, or the trash can to
            delete it.
          </>,
        ],
      },
      {
        id: 'notifications',
        feature: 'pushOpen',
        title: 'Get a notification when someone replies',
        icon: NotificationsActiveOutlined,
        intro: 'Your phone tells you when a driver answers your tip, so you don’t have to check.',
        steps: [
          <>
            Open the menu (three lines at the top left) and tap{' '}
            <Tap>Profile</Tap>.
          </>,
          <>
            Turn on <Tap>Notifications</Tap>. When your phone asks, tap{' '}
            <Tap>Allow</Tap>.
          </>,
          <>
            Tap <Tap>Send a test</Tap>. A notification from SLICs should show
            up in a few seconds.
          </>,
          <>
            Under <Tap>Send me</Tap>, choose what you get: <Tap>Replies</Tap>{' '}
            on your tips, and <Tap>Comments</Tap> on places you added or
            commented on.
          </>,
        ],
        notes: [
          <>
            <strong>iPhone:</strong> notifications only work in SLICs on your
            home screen, not in Safari. See{' '}
            <Link href='#install'>Put SLICs on your home screen</Link> first.
          </>,
          <>
            Right after you post a tip, a reply or a comment on a place, SLICs
            also asks. Tap{' '}
            <Tap>Turn on</Tap> there to skip the steps above.
          </>,
          <>
            A notification only says the SLIC number and that someone replied,
            never who or what they wrote. Tap it to open the tips.
          </>,
          <>
            To stop them, turn <Tap>Notifications</Tap> off. Signing out turns
            them off on that phone too.
          </>,
        ],
      },
      {
        id: 'report',
        screen: 'report',
        title: 'Report a wrong address or phone number',
        icon: OutlinedFlag,
        intro: 'Reports go to the admin, who fixes the SLIC for everyone.',
        steps: [
          <>Look up the SLIC.</>,
          <>
            Under the card, tap <Tap>Something wrong with this SLIC?</Tap>
          </>,
          <>
            Pick what&apos;s wrong: <Tap>Wrong phone number</Tap>,{' '}
            <Tap>Wrong address</Tap>, <Tap>Closed or moved</Tap>, or{' '}
            <Tap>Something else</Tap>.
          </>,
          <>
            Add a note if you can, like the new phone number. For
            &ldquo;Something else&rdquo;, a note is required.
          </>,
          <>
            Tap <Tap>Send report</Tap>. You&apos;ll see &ldquo;Thanks. An admin
            will check it.&rdquo;
          </>,
        ],
        notes: [
          <>
            Tips are for other drivers. Reports are for fixing the address or
            phone number on the card.
          </>,
        ],
      },
    ],
  },
  {
    id: 'covers',
    title: 'Covers & your job',
    guides: [
      {
        id: 'verify',
        feature: 'coversOpen',
        title: 'Verify you’re a driver',
        icon: VerifiedOutlined,
        intro:
          'Covers shows the week’s cover jobs and your place on the pick list. It’s for drivers on the on-call sheet, so you verify once.',
        steps: [
          <>
            Open the menu (three lines at the top left) and tap{' '}
            <Tap>Covers</Tap>.
          </>,
          <>
            Tap <Tap>Verify I&apos;m a driver</Tap>.
          </>,
          <>
            Type your <Tap>Name</Tap> the way the on-call sheet writes it, your{' '}
            <Tap>UPS email</Tap> (your employee ID @ups.com) and your{' '}
            <Tap>Seniority date</Tap>.
          </>,
          <>
            Tap <Tap>Send</Tap>. An admin checks it against the on-call sheet.
          </>,
          <>
            Once you&apos;re verified, <Tap>Covers</Tap> shows your place on
            the pick list, your call-in time and the jobs. A check mark shows
            next to your name.
          </>,
        ],
        notes: [
          <>
            Nothing is sent to your UPS email. Only admins see what you send,
            and your employee ID and seniority date are deleted once an admin
            decides.
          </>,
          <>
            Made a mistake? Tap <Tap>Edit claim</Tap> while it waits. If an
            admin can&apos;t verify you, <Tap>Covers</Tap> says why, and{' '}
            <Tap>Try again</Tap> sends a new one.
          </>,
          <>Not doing covers? Nothing else in SLICs needs this.</>,
        ],
      },
      {
        id: 'cover-list',
        feature: 'coversOpen',
        title: 'Keep a cover list',
        icon: PlaylistAdd,
        intro:
          'Line up the jobs you want, in order, so you’re ready when you call dispatch. Jobs that get taken drop off on their own.',
        steps: [
          <>
            Open <Tap>Covers</Tap>. The top shows your place on the pick list
            and your call-in time for the week.
          </>,
          <>
            In the jobs below <Tap>Your list</Tap>, tap <Tap>+</Tap> next to a
            job you want, or open the job and tap <Tap>Add to my list</Tap>.
            Search by job number or a stop to find one.
          </>,
          <>
            Put your first choice on top: tap a job&apos;s number and pick
            its new place, or hold <Tap>⋮⋮</Tap> and drag it. The{' '}
            <Tap>×</Tap> takes a job off, and <Tap>Undo</Tap> right after puts
            it back. Tap a job on your list to read its description.
          </>,
          <>
            On bid day, at your call-in time, tap <Tap>Call dispatch</Tap>{' '}
            under your list and read off your jobs in order.
          </>,
        ],
        notes: [
          <>
            Covers is for reference only. It&apos;s read from the on-call sheet
            and can be wrong or behind. Calling dispatch at your call-in time
            and asking what&apos;s available is up to you, and so is checking
            your own covers.
          </>,
          <>
            Something doesn&apos;t match the sheet or dispatch? Tap{' '}
            <Tap>Report a problem</Tap> above the jobs to tell an admin.
          </>,
          <>
            Your list isn&apos;t a bid. You still pick by calling dispatch at
            your call-in time.
          </>,
          <>
            Your list saves as you go. Other drivers never see it, and nobody
            sees who took a job. Admins can see lists.
          </>,
          <>
            When a job on your list is taken, it moves under{' '}
            <Tap>Taken since you added it</Tap>. It comes back if it opens up
            again.
          </>,
          <>
            Not a cover or on-call driver that week? The list is read only. If
            that&apos;s wrong, tap <Tap>This is a mistake</Tap> to tell an
            admin.
          </>,
          <>
            Want a nudge before your call-in? See{' '}
            <Link href='#call-in-reminder'>Get a reminder before your call-in</Link>.
          </>,
        ],
      },
      {
        id: 'this-week',
        feature: 'coversOpen',
        title: 'See your job this week',
        icon: WorkOutline,
        intro: 'Your profile shows the job you work this week, or the one you’re covering.',
        steps: [
          <>
            Open the menu (three lines at the top left) and tap{' '}
            <Tap>Profile</Tap>.
          </>,
          <>
            Under <Tap>This week</Tap>, the blue line says what you&apos;re
            on: your own job, the job you&apos;re covering, on call, or off.
          </>,
          <>
            Below it is each day you work, with your start time and the route.
            Days with the same route are shown once, like{' '}
            <Tap>Mon–Thu</Tap>.
          </>,
          <>Tap a stop on the route to open that SLIC&apos;s address and tips.</>,
          <>
            Once next week&apos;s cover list has you on it, tap{' '}
            <Tap>Next</Tap> to see that week.
          </>,
        ],
        notes: [
          <>
            Covering this week? Tap <Tap>Your job</Tap> under the week to see
            your own job too.
          </>,
          <>
            It comes from the on-call sheet, so it&apos;s only as current as
            the sheet. It needs your account verified first: see{' '}
            <Link href='#verify'>Verify you’re a driver</Link>.
          </>,
        ],
      },
      {
        id: 'call-in-reminder',
        feature: 'coversOpen',
        title: 'Get a reminder before your call-in',
        icon: AlarmOutlined,
        intro:
          'On bid day your phone reminds you before your call-in time, with the first jobs on your list.',
        steps: [
          <>
            Open the menu (three lines at the top left) and tap{' '}
            <Tap>Profile</Tap>.
          </>,
          <>
            Turn on <Tap>Notifications</Tap>. When your phone asks, tap{' '}
            <Tap>Allow</Tap>.
          </>,
          <>
            Under <Tap>Covers</Tap>, keep <Tap>Call-in reminder</Tap> on and
            pick how long before: <Tap>15 min</Tap>, <Tap>30 min</Tap>,{' '}
            <Tap>1 hr</Tap> or <Tap>2 hr</Tap>. You can pick more than one.
          </>,
          <>
            On bid day, tap the reminder to open <Tap>Covers</Tap> on that
            week, with <Tap>Call dispatch</Tap> under your list.
          </>,
        ],
        notes: [
          <>
            Bid day is usually the Thursday before the week.{' '}
            <Tap>Covers</Tap> shows the day beside your call-in time.
          </>,
          <>
            Also under <Tap>Covers</Tap>: <Tap>Your turn</Tap> tells you on
            bid day when the driver before you has picked, so you can call;{' '}
            <Tap>Your list</Tap> when a job on your list is taken,{' '}
            <Tap>Your call-in time</Tap> when the pick list names you or your
            time changes, and <Tap>Cover jobs</Tap> when a week&apos;s jobs
            are posted or change. None of them ever says who took a job, or
            who picked.
          </>,
          <>
            <strong>iPhone:</strong> notifications only work in SLICs on your
            home screen, not in Safari. See{' '}
            <Link href='#install'>Put SLICs on your home screen</Link> first.
          </>,
          <>
            A reminder is only a nudge. Your call-in time on the on-call sheet
            is what counts, and <Tap>Covers</Tap> shows it. It needs your
            account verified first: see{' '}
            <Link href='#verify'>Verify you’re a driver</Link>.
          </>,
        ],
      },
    ],
  },
  {
    id: 'places',
    title: 'Places on your run',
    guides: [
      {
        id: 'find-place',
        title: 'Find fuel, food or a restroom',
        icon: SignpostOutlined,
        intro:
          'Whip it in and whip it out: stops other drivers have found, and whether a trailer fits.',
        steps: [
          <>
            Open the menu (three lines at the top left) and tap{' '}
            <Tap>Places</Tap>.
          </>,
          <>
            Tap <Tap>Near me</Tap> to put the closest places first. If your
            phone asks to share your location, allow it.
          </>,
          <>
            Tap a kind of place to narrow the list, like <Tap>Fuel</Tap>,{' '}
            <Tap>Restroom</Tap> or <Tap>Truck parking</Tap>. Tap it again to
            undo.
          </>,
          <>
            Headed to a building? Type its SLIC in{' '}
            <Tap>Coming from / going to</Tap> to see the spots drivers tagged
            on that run.
          </>,
          <>
            Each card says whether a trailer fits and when it&apos;s open. Tap{' '}
            <Tap>Google Maps</Tap> to go there.
          </>,
        ],
        notes: [
          <>
            Distances are a straight line, not the drive. Check the route
            before you count on one.
          </>,
          <>
            When a place has a parking pin, maps take you to where trucks pull
            in, not just the address.
          </>,
        ],
      },
      {
        id: 'add-place',
        title: 'Add a place',
        icon: AddLocationAltOutlined,
        intro: 'Know a stop where a trailer gets in and out? Add it for everyone.',
        steps: [
          <>
            On Places, tap <Tap>Add place</Tap>.
          </>,
          <>
            Type the <Tap>Name</Tap>, like &ldquo;Pilot #312&rdquo;, and tap
            everything that&apos;s there: <Tap>Fuel</Tap>, <Tap>Food</Tap>,{' '}
            <Tap>Restroom</Tap> and so on.
          </>,
          <>
            Under <Tap>Tractor-trailer access</Tap>, pick{' '}
            <Tap>Trailer fits</Tap>, <Tap>Tight for a trailer</Tap> or{' '}
            <Tap>No trailers</Tap>.
          </>,
          <>
            Type the street, city and state. Type the hours, or turn on{' '}
            <Tap>Open 24 hours</Tap>.
          </>,
          <>
            Standing where trucks park? Under <Tap>Parking pin</Tap>, tap{' '}
            <Tap>Use my current location</Tap>. A Google Maps link works too.
          </>,
          <>
            Add the SLICs it&apos;s on the way to under{' '}
            <Tap>On the way to/from (SLICs)</Tap>, then tap{' '}
            <Tap>Add place</Tap>.
          </>,
        ],
        notes: [
          <>
            A rest area with no street address? Leave <Tap>Street</Tap> blank
            and drop a parking pin instead.
          </>,
          <>
            To change a place you added, tap the pencil on its card. Once
            another driver has commented on it, only the admin can delete it.
          </>,
        ],
      },
      {
        id: 'place-comments',
        title: 'Comment on a place',
        icon: ForumOutlined,
        steps: [
          <>
            On a place&apos;s card, tap <Tap>Comments</Tap>. The number is how
            many there are.
          </>,
          <>
            Tell drivers how it went: where to park, which lanes, how clean.
            Tap <Tap>Post</Tap>.
          </>,
          <>
            Tap <Tap>Reply</Tap> under a comment to answer it, like &ldquo;lot
            was full tonight.&rdquo;
          </>,
          <>
            Comment helped? Tap the thumbs up. Wrong? Tap the thumbs down. Tap
            it again to take your vote back.
          </>,
          <>
            On your own comments, tap the pencil to change it, or the trash
            can to delete it.
          </>,
        ],
      },
    ],
  },
];
