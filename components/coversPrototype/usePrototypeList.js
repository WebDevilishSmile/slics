'use client';

import { useEffect, useRef, useState } from 'react';

import { COVER_LIST_MAX } from '@/constants';
import { isPicked, jobKey } from '@/lib/coverBidJobRow';
import { coverListStatus, moveToPlace } from '@/lib/coverList';
import { tapHaptic } from '@/lib/haptics';
import { withViewTransition } from '@/lib/viewTransition';

// How long a removed job's Undo stays, as on /covers.
const UNDO_MS = 6000;
const NO_ENTRIES = [];

const placeIn = (list, key) =>
  list.filter((entry) => entry.status === 'open').findIndex((entry) => entry.jobKey === key) + 1;

// The prototype's cover list for the week shown: what covers/CoverBoard.jsx
// does for /covers (add, move, remove with Undo), kept in the page. It never
// calls the server, so nothing here can reach a saved list.
export function usePrototypeList({ week, weekJobs, editable, initialLists }) {
  const [lists, setLists] = useState(initialLists);
  const [announcement, setAnnouncement] = useState('');
  const [lastMoved, setLastMoved] = useState(null);
  const [pendingUndo, setPendingUndo] = useState(null);
  const undoTimer = useRef(null);
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const entries = coverListStatus(lists[week] ?? NO_ENTRIES, weekJobs, week);
  const keys = new Set(entries.map((entry) => entry.jobKey));
  const full = entries.length >= COVER_LIST_MAX;

  const put = (next, message) => {
    setLists((current) => ({ ...current, [week]: next }));
    setAnnouncement(message);
  };
  const glow = (key) => setLastMoved((current) => ({ key, n: (current?.n ?? 0) + 1 }));

  const moveTo = (key, place, { drag = false } = {}) => {
    const next = moveToPlace(entries, key, place);
    if (next === entries) return;
    const entry = entries.find((item) => item.jobKey === key);
    tapHaptic();
    const update = () => {
      glow(key);
      put(next, `${entry.jobNumber} is now choice ${placeIn(next, key)}.`);
    };
    if (drag) update();
    else withViewTransition(update);
  };

  const remove = (key) => {
    const index = entries.findIndex((entry) => entry.jobKey === key);
    if (index < 0) return;
    const entry = entries[index];
    clearTimeout(undoTimer.current);
    setPendingUndo({
      entry,
      index,
      week,
      place: entries.slice(0, index).filter((item) => item.status === 'open').length,
    });
    undoTimer.current = setTimeout(() => setPendingUndo(null), UNDO_MS);
    put(
      entries.filter((item) => item.jobKey !== key),
      `${entry.jobNumber} removed from your list. Undo puts it back.`,
    );
  };

  const undoing = pendingUndo?.week === week && !keys.has(pendingUndo.entry.jobKey) ? pendingUndo : null;
  const undoRemove = () => {
    if (!undoing || full) return;
    clearTimeout(undoTimer.current);
    setPendingUndo(null);
    const next = [...entries];
    next.splice(Math.min(undoing.index, next.length), 0, undoing.entry);
    tapHaptic();
    glow(undoing.entry.jobKey);
    put(next, `${undoing.entry.jobNumber} is back on your list as choice ${placeIn(next, undoing.entry.jobKey)}.`);
  };

  const canAdd = (job) => Boolean(jobKey(job.jobNumber)) && !isPicked(job) && !full;
  // The shape the live add button takes (coverBidJobs/ListToggle.jsx); null
  // when the week's list can't change.
  const controls = editable
    ? {
        has: (job) => keys.has(jobKey(job.jobNumber)),
        canAdd,
        full,
        toggle: (job) => {
          const key = jobKey(job.jobNumber);
          if (keys.has(key)) {
            put(
              entries.filter((entry) => entry.jobKey !== key),
              `${job.jobNumber} removed from your list.`,
            );
          } else if (canAdd(job)) {
            tapHaptic();
            const next = [...entries, { jobKey: key, jobNumber: job.jobNumber.trim(), status: 'open' }];
            put(next, `${job.jobNumber} added to your list as choice ${placeIn(next, key)}.`);
          }
        },
      }
    : null;

  return {
    entries,
    openCount: entries.filter((entry) => entry.status === 'open').length,
    controls,
    announcement,
    lastMoved,
    clearMoved: () => setLastMoved(null),
    moveTo,
    remove,
    undo: undoing ? { jobNumber: undoing.entry.jobNumber, place: undoing.place } : null,
    undoRemove,
  };
}
