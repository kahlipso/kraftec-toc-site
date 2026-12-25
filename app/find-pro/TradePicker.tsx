'use client';

import { useState } from 'react';
import Link from 'next/link';
import { APIProvider } from '@vis.gl/react-google-maps';
import { useMapsAuthFailure } from '@/app/lib/finder/useMapsAuthFailure';
import { usePlacesAutocomplete } from '@/app/lib/finder/usePlacesAutocomplete';
import type { Trade } from '@/app/lib/trades';
import type { BookingCatalogIds } from '@/app/types/booking';
import MatchOverlay from './MatchOverlay';

const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

type Picked = { lat: number; lng: number; label: string; streetAddress?: string };

// The find-pro address bar: same engine as the hero (usePlacesAutocomplete),
// different body. Reports a confirmed pick up to TradePicker via onPick.
function AddressSearch({ onPick }: { onPick: (p: Picked | null) => void }) {
  const { containerRef, value, setValue, suggestions, open, setOpen, choose } =
    usePlacesAutocomplete(({ location, label, streetAddress }) => onPick({ ...location, label, streetAddress }));

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1">
      <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-5 py-3 focus-within:border-gray-400">
        <svg className="size-5 shrink-0 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
        </svg>
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            onPick(null); // typing again invalidates the previous pick
          }}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder="Enter your address or ZIP"
          aria-label="Search address"
          className="min-w-0 flex-1 bg-transparent text-sm text-black placeholder:text-gray-400 focus:outline-none"
        />
      </div>

      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-gray-200 bg-white py-1 text-left shadow-lg">
          {suggestions.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => choose(s)}
                className="flex w-full items-center gap-2 px-5 py-2.5 text-left text-sm text-zinc-700 hover:bg-gray-50"
              >
                <svg className="size-4 shrink-0 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                </svg>
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function TradePicker({ trade, catalog, label, problem }: {
  trade: Trade;
  catalog?: BookingCatalogIds;
  label?: string;
  problem?: string;
}) {
  const mapsAuthFailed = useMapsAuthFailure();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [searching, setSearching] = useState(false);

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-center gap-x-4 text-center">
        <h2 className="min-w-0 break-words text-lg font-bold">{label ?? trade.name}</h2>
        <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-[#b80f0f] hover:underline" href="/services">
          Change selection
        </Link>
      </div>
      {problem && <p className="break-words text-center text-sm text-zinc-700">Search: {problem}</p>}

      {apiKey && !mapsAuthFailed ? (
        <APIProvider apiKey={apiKey}>
          <div className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row">
            <AddressSearch onPick={setPicked} />
            <button
              type="button"
              disabled={!picked}
              onClick={() => setSearching(true)}
              className="shrink-0 rounded-full bg-[#d01111] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#d01111]/90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Find pros →
            </button>
          </div>
        </APIProvider>
      ) : (
        <div className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row">
          <div className="flex flex-1 items-center gap-2 rounded-full border border-gray-200 bg-white px-5 py-3">
            <input
              placeholder="Address search is currently unavailable"
              disabled
              aria-label="Search address"
              className="min-w-0 flex-1 bg-transparent text-sm text-black placeholder:text-gray-400"
            />
          </div>
          <button disabled className="shrink-0 rounded-full bg-[#d01111] px-6 py-3 text-sm font-semibold text-white opacity-40">
            Find pros →
          </button>
        </div>
      )}

      {searching && picked && (
        <MatchOverlay
          trade={trade}
          catalog={catalog}
          location={picked}
          onClose={() => setSearching(false)}
        />
      )}
    </section>
  );
}
