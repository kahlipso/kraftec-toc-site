import CatalogSelection from '@/app/components/catalog/CatalogSelection';
import type { BrowseQuery } from '@/app/lib/service-browse';
import TradePicker from './TradePicker';
import { trades } from '@/app/lib/trades';
import { redirect } from 'next/navigation';

const steps = [
  {
    icon: '📍',
    n: '01',
    title: 'Tell us where you are',
    body: "Enter your address so we can find the closest verified pros to your home. That's all we need to start.",
  },
  {
    icon: '🔗',
    n: '02',
    title: 'We match you to one pro',
    body: 'We surface the closest, best-value verified pro for your job. No paid placement.',
  },
  {
    icon: '🔒',
    n: '03',
    title: 'Book — your number stays private',
    body: 'Only the pro you choose gets contacted, and only after you confirm. We never sell your number.',
  },
];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<BrowseQuery>;
}) {
  // Keep legacy /find-pro?category= links working alongside the directory's IDs.
  const query = await searchParams;
  const { category } = query;
  const catalogSelection = 'unitId' in query || 'categoryId' in query || 'serviceId' in query;
  const legacyTrade = !catalogSelection && trades.find((trade) => trade.slug === category);
  if (!legacyTrade && !catalogSelection) redirect('/services');

  return (
    <div className="bg-white pb-20">
      <div className="mx-auto max-w-5xl px-6 pt-10">
        {/* Header */}
        <h1 className="text-3xl font-bold tracking-tight text-black">Find an honest pro near you.</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Find a verified pro near you. No paid placement.
        </p>

        {legacyTrade ? (
          <TradePicker key={legacyTrade.slug} trade={legacyTrade} />
        ) : (
          <CatalogSelection query={query} workflow="pro" />
        )}

        {/* How it works */}
        <section className="mt-20">
          <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#d01111]">
            <span className="size-2 rounded-full bg-[#d01111]" />
            How it works
          </p>
          <h2 className="mt-4 text-center text-3xl font-bold tracking-tight text-black sm:text-4xl">
            Enter your address to <span className="italic text-[#d01111]">get started</span>.
          </h2>
          <p className="mt-3 text-center text-base text-zinc-500">
            Three steps, no spam calls, and your number stays private until you decide to book.
          </p>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((step) => (
              <div key={step.n} className="rounded-2xl border border-gray-200 bg-white p-6">
                <div className="flex items-start justify-between">
                  <span className="flex size-14 items-center justify-center rounded-full bg-[#d01111]/10 text-2xl">
                    {step.icon}
                  </span>
                  <span className="text-4xl font-bold text-[#d01111]/15">{step.n}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-black">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-500">{step.body}</p>
              </div>
            ))}
          </div>

          <p className="mt-8 text-center text-sm text-zinc-500">
            🔒 Free to use · No shared leads · Verified pros only
          </p>
        </section>
      </div>
    </div>
  );
}
