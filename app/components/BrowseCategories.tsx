import Link from 'next/link';
import { featuredTrades, getBrowseHomeCategories, hvac, tradeUrl } from '@/app/lib/service-browse';
import CatalogSearch from './catalog/CatalogSearch';
import { primaryAction, TradeCard } from './catalog/CatalogUi';

const exampleQueries = ['AC isn’t cooling', 'Outlet stopped working', 'Garage door spring'];

export default async function BrowseCategories() {
  const categories = await getBrowseHomeCategories();

  return (
    <section aria-labelledby="home-services" className="bg-white px-4 pb-8 pt-[33px] min-[641px]:px-6 min-[641px]:pb-12 min-[641px]:pt-[58px]">
      <div className="mx-auto max-w-[1120px]">
        <div className="mb-5 min-[641px]:text-center">
          <h2 id="home-services" className="text-[27px] font-bold leading-tight text-zinc-900 min-[641px]:text-[32px]">How can we help?</h2>
          <p className="mt-2 text-zinc-600">Find a service for your home.</p>
        </div>

        <CatalogSearch action="/services" />
        <div className="mx-auto mb-6 mt-3 flex max-w-[640px] flex-wrap gap-2">
          {exampleQueries.map((query) => (
            <Link key={query} href={`/services?${new URLSearchParams({ q: query })}`}
              className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-700 hover:border-[#d01111]">
              {query}
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 min-[641px]:grid-cols-3 min-[641px]:gap-3.5 min-[951px]:grid-cols-6">
          {featuredTrades.map((trade) => {
            const available = categories.some((category) =>
              trade.slug === hvac.slug ? category.unitId === hvac.unitId : category.sourceId === trade.sourceId,
            );
            return available ? <TradeCard key={trade.slug} href={tradeUrl(trade.slug)} {...trade} /> : null;
          })}
        </div>
        {!categories.length && <p className="text-center text-sm text-zinc-600">The service catalog is temporarily unavailable.</p>}
        <div className="mt-6 text-center">
          <Link href="/services" className={`${primaryAction} w-full min-[641px]:w-auto`}>View all services →</Link>
        </div>
      </div>
    </section>
  );
}
