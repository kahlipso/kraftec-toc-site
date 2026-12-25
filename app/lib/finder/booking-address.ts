'use client';

import type { BookingCatalogIds } from '@/app/types/booking';

// One editable address for the current match. Never put it in URLs or storage.
let pending: { key: string; address: string } | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;

function matchKey(proId: string, ids?: BookingCatalogIds) {
  return JSON.stringify([proId, ids?.unitId, ids?.categoryId, ids?.serviceId]);
}

export function rememberAddress(proId: string, ids: BookingCatalogIds | undefined, address?: string) {
  clearTimeout(expiry);
  pending = address ? { key: matchKey(proId, ids), address } : undefined;
  if (pending) expiry = setTimeout(() => { pending = undefined; }, 15 * 60 * 1000);
}

export function takeAddress(proId: string, ids?: BookingCatalogIds) {
  const address = pending?.key === matchKey(proId, ids) ? pending.address : undefined;
  pending = undefined;
  clearTimeout(expiry);
  return address;
}
