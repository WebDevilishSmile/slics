// Whether the SLIC on screen came with the page load instead of a tap. The
// lookup screen keeps its SLIC in the URL (`?slic=`), so a phone reopening the
// app reloads that address and shows the last SLIC again without the driver
// looking anything up. home/Main.jsx asks this for each SLIC it reports, and
// recordSlicView (lib/db/slicViews.js) decides whether it counts.
//
// Only the first SLIC reported after a load can have come with it. The browser's
// navigation entry keeps the address the page was loaded with, so arriving from
// History or a recent chip (no page load) isn't mistaken for a reopen.
let asked = false;

export function cameWithPageLoad(numSlic) {
  if (asked) return false;
  asked = true;
  try {
    const [load] = performance.getEntriesByType('navigation');
    return new URL(load.name).searchParams.get('slic') === String(numSlic);
  } catch {
    return false; // Not known: count it, as before.
  }
}
