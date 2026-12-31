import { BMC_COFFEE_PRICE, YEAR_BADGES, YEAR_CARD } from '@/constants';

// The year-end card (home/Banner.jsx, components/yearCard/): what goes on it
// and how it's worked out. Pure, so the server (lib/db/yearCard.js), the card
// on screen (yearCard/YearCardFace.jsx) and the picture a driver shares
// (lib/yearCardImage.js) all use the same numbers, words and sizes.

// The card's own colors, the same in light and dark, because the picture that
// gets shared is the same for everyone: the app icon's blues
// (public/slics-icon.svg), dark enough for white text at any size.
export const YEAR_CARD_COLORS = {
  from: '#0379bb',
  mid: '#0172b5',
  to: '#01579b',
  mark: 'rgba(1, 66, 122, 0.45)', // the big S behind the numbers
  rule: 'rgba(255, 255, 255, 0.4)',
  // The light under a pointer, as r, g, b: its middle and its glow.
  lightCore: '176, 228, 255',
  light: '79, 195, 247',
  ink: '#ffffff',
  // A badge's pill and its words: gold for a place in the top, white for one
  // that's earned.
  ranked: '#ffd166',
  rankedInk: '#013a6b',
  earned: '#ffffff',
  earnedInk: '#01579b',
  page: '#edf3fc', // around the card in the shared picture
};

// The S route and its dot (utility/SlicsMark.jsx), in a 66-unit box from 17,15.
export const MARK = {
  viewBox: '17 15 66 66',
  origin: [17, 15],
  size: 66,
  path: 'M60.09 25.92A12.8 12.8 0 1 0 50 46.6A14 14 0 1 1 49.51 74.59',
  dot: { x: 37.64, y: 67.17, r: 6.4 },
  stroke: 9.5,
};

// Line icons for the thank-you lines and the badges, 24-unit boxes, drawn on
// both the card and the picture.
export const LINE_ICONS = {
  tip: 'M4 5h16v11H9l-5 4z',
  coffee: 'M5 9h12v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM17 11h1.5a2.5 2.5 0 0 1 0 5H17M9 3v3M13 3v3',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM15.4 15.4L20 20',
  thumb: 'M7.5 11v9H4v-9zM7.5 11l3.6-7.2a2.1 2.1 0 0 1 2.7 2.6L12.8 10h5.3a2 2 0 0 1 2 2.4l-1.2 6a2 2 0 0 1-2 1.6H7.5',
  route: 'M6 15.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4zM18 3.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4zM8.4 18h7.1a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6h7.1',
  wrench: 'M20.4 7.2a5 5 0 0 1-6.8 4.6l-6.7 6.7a2 2 0 0 1-2.8-2.8l6.7-6.7A5 5 0 0 1 16.8 3.6L14 6.4V10h3.6z',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.6a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 1 0 0-4.8z',
  compass: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z',
};

// The badges, hardest to get first: a driver with more than the card holds gets
// the first ones. `why` is said under the card (yearCard/YearCardDialog.jsx).
// The ones marked `ranked` compare drivers (lib/db/yearBadges.js); the rest go
// by what the driver did, however many others did it too.
const BADGES = [
  { key: 'topLookups', label: `Top ${YEAR_BADGES.topLookups} lookups`, icon: 'search', ranked: true, why: 'among every driver' },
  { key: 'topTips', label: `Top ${YEAR_BADGES.topTips} tips`, icon: 'tip', ranked: true, why: 'among every driver' },
  { key: 'topHelpful', label: 'Most helpful', icon: 'thumb', ranked: true, why: `top ${YEAR_BADGES.topHelpful} for thumbs-ups` },
  { key: 'pathfinder', label: 'Pathfinder', icon: 'route', why: "wrote a SLIC's directions" },
  { key: 'fixer', label: 'Fixer', icon: 'wrench', why: 'reported a mistake we fixed' },
  { key: 'scout', label: 'Scout', icon: 'pin', why: 'added a spot to Places' },
  { key: 'explorer', label: 'Explorer', icon: 'compass', why: `${YEAR_BADGES.explorerSlics}+ different SLICs` },
];

// Whether the banner is up for someone. Drivers have it between its dates while
// the switch is on (`open`, `yearCardOpen` in lib/db/appSettings.js). `preview`
// (the super admin) has it before that too; after it closes it's gone for
// everyone.
export function yearCardShowing(now, { open = false, preview = false } = {}) {
  const time = now.getTime();
  return time < Date.parse(YEAR_CARD.showUntil) && (preview || (open && time >= Date.parse(YEAR_CARD.showFrom)));
}

// A driver's lookups, oldest first ({ numSlic, viewedAt, hidden }), without the
// repeats: a lookup of the SLIC just looked up, within `repeatWindowMs`, is
// skipped, as recordSlicView does since 2026-10-08. Before that a phone
// reloading the page logged it again, so a total here can be lower than the
// /home counter. The Top lookups badge counts everyone's this way too.
export function withoutRepeats(views, repeatWindowMs) {
  const kept = [];
  for (const view of views) {
    const numSlic = String(view.numSlic);
    const at = new Date(view.viewedAt).getTime();
    const last = kept[kept.length - 1];
    if (last && last.numSlic === numSlic && at - last.at < repeatWindowMs) continue;
    kept.push({ numSlic, at, hidden: Boolean(view.hidden) });
  }
  return kept;
}

// A driver's lookups (as withoutRepeats takes them) → what the card says about
// them, or null when there are too few for a card.
//
// `stateOf` is a Map of numSlic → state. A lookup the driver removed from
// their history still counts, as it does in the /home counter, but never
// makes its SLIC the top one.
export function summarizeLookups(views, { stateOf, repeatWindowMs, timeZone }) {
  const kept = withoutRepeats(views, repeatWindowMs);
  if (kept.length < YEAR_CARD.minLookups) return null;

  const dayOf = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric' });
  const bySlic = new Map();
  const byDay = new Map();
  const seen = new Set();
  const states = new Set();
  for (const { numSlic, at, hidden } of kept) {
    seen.add(numSlic);
    if (!hidden) bySlic.set(numSlic, (bySlic.get(numSlic) ?? 0) + 1);
    const day = dayOf.format(at);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
    const state = stateOf.get(numSlic);
    if (state) states.add(state);
  }

  // The most; a tie goes to whichever came first in the year.
  const most = (counts) => [...counts].reduce((best, entry) => (!best || entry[1] > best[1] ? entry : best), null);
  const top = most(bySlic);
  const busiest = most(byDay);
  return {
    lookups: kept.length,
    // Once isn't a favorite.
    topSlic: top && top[1] > 1 ? { numSlic: top[0], times: top[1] } : null,
    slics: seen.size,
    states: states.size,
    busiestDay: busiest && busiest[1] > 1 ? busiest[0] : null,
  };
}

// One-time coffees from `bmc-events` rows. Imported rows have the count; the
// webhook's have only what was paid, so it's worked out from the price.
export function countCoffees(events) {
  const total = events.reduce((sum, { type, coffees, amount }) => {
    const count = coffees || (amount ? Math.max(1, Math.round(amount / BMC_COFFEE_PRICE)) : 0);
    return type === 'donation.refunded' ? sum - count : sum + count;
  }, 0);
  return Math.max(0, total);
}

// Everyone's counts ([userId, count] pairs) → the ids in the first `places`,
// from `min` up. A tie shares its place, so there can be more ids than places.
export function leaders(counts, { places, min = 1 }) {
  const enough = counts.filter(([, count]) => count >= min).sort((a, b) => b[1] - a[1]);
  const last = enough[places - 1]?.[1] ?? 0;
  return enough.filter(([, count]) => count >= last).map(([id]) => id);
}

// The badges a driver has, as keys, no more than the card holds. `placed` is
// the ranked ones they're in the top of; `done` is what they did this year:
// { slics, routes, fixes, places }.
export function pickBadges(placed, { slics = 0, routes = 0, fixes = 0, places = 0 }) {
  const has = new Set(placed);
  if (routes > 0) has.add('pathfinder');
  if (fixes > 0) has.add('fixer');
  if (places > 0) has.add('scout');
  if (slics >= YEAR_BADGES.explorerSlics) has.add('explorer');
  return BADGES.filter(({ key }) => has.has(key))
    .slice(0, YEAR_BADGES.shown)
    .map(({ key }) => key);
}

const formatNumber = (value) => new Intl.NumberFormat('en-US').format(value);
const plural = (count, one, many = `${one}s`) => (count === 1 ? one : many);

// A card's numbers → its words, in the order they're shown. A driver who
// shared no tips or bought no coffee just doesn't have that line: a zero
// would read as a reproach.
export function yearCardWords(card, { showTop = true } = {}) {
  const { lookups, topSlic, slics, states, busiestDay, tips = 0, coffees = 0, member = false, badges = [] } = card;
  const top = showTop && topSlic ? topSlic : null;
  const thanks = [
    tips > 0 && { icon: 'tip', text: `${formatNumber(tips)} ${plural(tips, 'tip')} shared` },
    coffees > 0 && { icon: 'coffee', text: `${formatNumber(coffees)} ${plural(coffees, 'coffee')} bought. Thank you!` },
    coffees === 0 && member && { icon: 'coffee', text: 'SLICs member. Thank you!' },
  ].filter(Boolean);
  const number = formatNumber(lookups);
  return {
    number,
    caption: `lookups${YEAR_CARD.since ? ` since ${YEAR_CARD.since}` : ''}`,
    top: top && { label: 'Most looked up', numSlic: top.numSlic, times: `${formatNumber(top.times)} times` },
    stats: [
      { value: formatNumber(slics), label: `different ${plural(slics, 'SLIC')}` },
      states > 0 && { value: String(states), label: plural(states, 'state') },
      busiestDay && { value: busiestDay, label: 'busiest day' },
    ].filter(Boolean),
    thanks,
    badges: BADGES.filter(({ key }) => badges.includes(key)),
    // The number's size, in the card's 300-unit width: as big as it fits, and
    // bigger still when little else is on the card.
    numberSize: numberSize(number.length, !top && thanks.length === 0),
    captionGap: number.includes(',') ? 12 : 6, // clear of the comma's tail
  };
}

function numberSize(length, sparse) {
  if (length > 5) return 66; // 12,345
  if (length > 3) return 84; // 1,234
  if (!sparse) return 104;
  return length === 3 ? 122 : 156;
}

// The card in one sentence, for screen readers.
export function yearCardLabel(card, options) {
  const { number, caption, top, stats, thanks, badges } = yearCardWords(card, options);
  return [
    `Your ${YEAR_CARD.year} in SLICs: ${number} ${caption}.`,
    top && `${top.label}: ${top.numSlic}, ${top.times}.`,
    `${stats.map(({ value, label }) => (label === 'busiest day' ? `${label} ${value}` : `${value} ${label}`)).join(', ')}.`,
    ...thanks.map(({ text }) => (/[.!]$/.test(text) ? text : `${text}.`)),
    badges.length > 0 && `${plural(badges.length, 'Badge')}: ${badges.map(({ label }) => label).join(', ')}.`,
  ]
    .filter(Boolean)
    .join(' ');
}
