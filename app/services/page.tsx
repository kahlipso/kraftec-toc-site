import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import CatalogSearch from '@/app/components/catalog/CatalogSearch';
import { catalogShell, SearchResults, TradeCard } from '@/app/components/catalog/CatalogUi';
import {
  categoryUrl, getBrowseCategories, groups, hvac, publicTrades, readQuery, searchBrowseCatalog, tradeUrl, type BrowseQuery,
} from '@/app/lib/service-browse';

export const dynamic = 'force-dynamic';

export default async function ServicesPage({ searchParams }: { searchParams: Promise<BrowseQuery> }) {
  const params = await searchParams;
  const query = readQuery(params.q);
  const group = groups.find((entry) => entry === readQuery(params.group));
  const categories = await getBrowseCategories();
  const oldCategory = readQuery(params.category);
  if (oldCategory) {
    const category = categories.find((entry) => entry.sourceId === oldCategory);
    if (!category) notFound();
    const forwarded = new URLSearchParams();
    if (query) forwarded.set('q', query);
    if (readQuery(params.page)) forwarded.set('page', readQuery(params.page));
    redirect(categoryUrl(category) + (forwarded.size ? `?${forwarded}` : ''));
  }

  const allowed = publicTrades.filter((trade) => !group || trade.group === group);
  const showHvac = allowed.includes(hvac);
  const scoped = categories.filter((category) => category.unitId === hvac.unitId
    ? showHvac
    : allowed.some((trade) => trade.sourceId === category.sourceId));
  const results = query ? await searchBrowseCatalog(query, scoped, showHvac, true) : [];

  function filterUrl(value?: string) {
    const filters = new URLSearchParams();
    if (value) filters.set('group', value);
    if (query) filters.set('q', query);
    return filters.size ? `/services?${filters}` : '/services';
  }

  return (
    <main className={catalogShell}>
      <h1 className="mb-5 text-3xl font-bold sm:text-4xl">Home maintenance services</h1>
      <CatalogSearch key={query + (group ?? '')} action="/services" initial={query} group={group} />
      <div className="mt-8 grid min-w-0 gap-5 md:grid-cols-[12rem_minmax(0,1fr)]">
        <nav aria-label="Filter by service group" className="flex min-w-0 gap-2 overflow-x-auto pb-2 md:flex-col">
          {[undefined, ...groups].map((entry) => (
            <Link key={entry ?? 'all'} href={filterUrl(entry)} aria-current={entry === group ? 'page' : undefined}
              className={`shrink-0 rounded-lg border px-3 py-2 text-sm ${entry === group ? 'border-[#d01111] bg-red-50 font-semibold text-[#b80f0f]' : 'border-zinc-200 hover:bg-zinc-50'}`}>
              {entry ?? 'All trades'}
            </Link>
          ))}
        </nav>
        {query ? <SearchResults results={results} clear={group ? `/services?${new URLSearchParams({ group })}` : '/services'} query={query} /> : (
          <div className="grid min-w-0 grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3.5 xl:grid-cols-4">
            {allowed.filter((trade) => scoped.some((category) => trade === hvac
              ? category.unitId === hvac.unitId : category.sourceId === trade.sourceId))
              .map((trade) => <TradeCard key={trade.slug} {...trade} href={tradeUrl(trade.slug)} />)}
            {!scoped.length && <p className="col-span-full text-zinc-600">No service categories are currently listed.</p>}
          </div>
        )}
      </div>
    </main>
  );
}
