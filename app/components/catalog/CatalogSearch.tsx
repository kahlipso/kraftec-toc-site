'use client';

import Image from 'next/image';
import { useState } from 'react';


export default function CatalogSearch({ action, initial = '', placeholder = 'Search by problem or service', group }: {
  action: string; initial?: string; placeholder?: string; group?: string;
}) {
  const [query, setQuery] = useState(initial);

  return (
    <form action={action} method="get" role="search" aria-label="Search services"
      className="mx-auto flex h-14 w-full max-w-[640px] items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 shadow-sm focus-within:border-[#d01111]">
      {group && <input type="hidden" name="group" value={group} />}
      <Image src="/service-icons/search.svg" alt="" width={20} height={20} />
      <input type="search" name="q" aria-label="Search services" value={query} maxLength={100}
        onChange={(event) => setQuery(event.target.value)} placeholder={placeholder}
        className="min-w-0 flex-1 text-base text-zinc-900 outline-none [&::-webkit-search-cancel-button]:hidden" />
      {query && (
        <button type="button" aria-label="Clear search" onClick={(event) => {
          event.currentTarget.form?.querySelector<HTMLInputElement>('input[type=search]')?.focus();
          setQuery('');
        }} className="grid size-11 shrink-0 place-items-center">
          <Image src="/service-icons/close.svg" alt="" width={18} height={18} />
        </button>
      )}
      <button type="submit" aria-label="Search" className="hidden min-h-11 shrink-0 rounded-lg bg-[#d01111] px-4 text-sm font-semibold text-white min-[641px]:block">Search</button>
    </form>
  );
}
