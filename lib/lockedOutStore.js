'use client';

import { useSyncExternalStore } from 'react';

// How many drivers asked for help with an account they can't get into
// (docs/ACCOUNT-MERGE.md stage 4) and nothing is decided yet, shared between
// the header menu's badge (header/UserMenu.jsx) and the super admin's list on
// /admin/users (admin/users/LockedOutRequests.jsx), which sets it. The
// lib/driverClaimsStore.js pattern: a request counts until it's decided.
let count = 0;
const listeners = new Set();

// Bumped by every local set, so a count fetched before it lands is dropped.
let version = 0;

function emit(next) {
  if (next === count) return;
  count = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useLockedOutCount() {
  return useSyncExternalStore(subscribe, () => count, () => 0);
}

// For lib/adminAlertsStore.js: call before the fetch, then pass it the count.
// A count fetched before a local set lands is dropped. Failures keep the last
// count: a badge is a hint.
export function beginLockedOutRefresh() {
  const started = version;
  return (next) => {
    if (started === version) emit(next);
  };
}

// The list knows the count as soon as one is decided.
export function setLockedOutCount(next) {
  version += 1;
  emit(next);
}
