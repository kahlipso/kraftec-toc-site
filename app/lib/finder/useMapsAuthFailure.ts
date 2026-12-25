'use client';

import { useSyncExternalStore } from 'react';

type MapsWindow = Window & { gm_authFailure?: () => void };

let failed = false;
let installed = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  const browser = window as MapsWindow;
  if (!installed) {
    installed = true;
    const previous = browser.gm_authFailure;
    browser.gm_authFailure = () => {
      failed = true;
      for (const notify of listeners) notify();
      previous?.();
    };
  }
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useMapsAuthFailure() {
  return useSyncExternalStore(subscribe, () => failed, () => false);
}
