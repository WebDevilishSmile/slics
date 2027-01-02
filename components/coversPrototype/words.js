import { DAY_FIELDS, DAY_LABELS, formatDayValue } from '@/lib/dayFormat';
import { routesByDay } from '@/lib/jobRoutes';

// "Mon–Fri 6:00 AM" when every day starts at the same time, otherwise each
// day with its time. The list on /covers words it the same way
// (covers/CoverListRow.jsx), copied here so the live page isn't touched; if
// the short rows ship, the two should share one.
export function daysSummary(job) {
  const days = DAY_FIELDS.filter((day) => job[day]);
  if (days.length === 0) return '';
  if (new Set(days.map((day) => job[day])).size > 1) {
    return days.map((day) => `${DAY_LABELS[day]} ${formatDayValue(job[day])}`).join(' · ');
  }
  const unbroken = DAY_FIELDS.indexOf(days.at(-1)) - DAY_FIELDS.indexOf(days[0]) === days.length - 1;
  const span =
    days.length > 2 && unbroken
      ? `${DAY_LABELS[days[0]]}–${DAY_LABELS[days.at(-1)]}`
      : days.map((day) => DAY_LABELS[day]).join(' ');
  return `${span} ${formatDayValue(job[days[0]])}`;
}

// A row's one line of route: the route itself when it's the same every day,
// else the description as written, which names the days.
export function routeLine(job) {
  const routes = new Set(Object.values(routesByDay(job.description) ?? {}));
  return routes.size === 1 ? [...routes][0] : String(job.description ?? '').trim();
}
