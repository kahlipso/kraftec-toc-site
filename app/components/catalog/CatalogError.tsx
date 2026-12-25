'use client';

export default function CatalogError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-2xl font-bold">The service catalog couldn’t load</h1>
      <button type="button" onClick={reset} className="mt-4 min-h-11 rounded-lg bg-[#d01111] px-4 font-semibold text-white">Try again</button>
    </main>
  );
}
