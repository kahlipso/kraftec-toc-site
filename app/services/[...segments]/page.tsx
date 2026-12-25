import TradePortfolio from '@/app/components/catalog/TradePortfolio';
import { notFound } from 'next/navigation';
import CatalogSearch from '@/app/components/catalog/CatalogSearch';
import { CatalogBreadcrumb, catalogShell, SearchResults, TradeCard } from '@/app/components/catalog/CatalogUi';
import {
  categoryUrl, getBrowseCategories, hvac, isHvacCategory,
  readQuery, searchBrowseCatalog, tradeUrl, type BrowseQuery,
} from '@/app/lib/service-browse';

export const dynamic = 'force-dynamic';

export default async function TradePage({ params, searchParams }: {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<BrowseQuery>;
}) {
  const [{ segments }, queryParams, categories] = await Promise.all([params, searchParams, getBrowseCategories()]);
  const [tradeSlug, categorySlug] = segments;
  const hvacLanding = segments.length === 1 && tradeSlug === hvac.slug;
  const category = categories.find((entry) => {
    if (segments.length === 2 && tradeSlug === hvac.slug) return isHvacCategory(entry) && entry.slug === categorySlug;
    return segments.length === 1 && !isHvacCategory(entry) && entry.slug === tradeSlug;
  });
  if (!hvacLanding && !category) notFound();

  const query = readQuery(queryParams.q);
  const problem = query || readQuery(queryParams.problem);
  if (category) {
    const page = readQuery(queryParams.page);
    return <TradePortfolio category={category} problem={problem}
      page={/^[1-9][0-9]{0,3}$/.test(page) ? Number(page) : 1} />;
  }

  const path = tradeUrl(hvac.slug);
  const scoped = categories.filter(isHvacCategory);
  const results = query ? await searchBrowseCatalog(query, scoped, false, true) : [];
  const withProblem = (href: string) => problem ? `${href}?${new URLSearchParams({ problem })}` : href;

  return (
    <main className={catalogShell}>
      <CatalogBreadcrumb items={[{ label: hvac.label }]} />
      <h1 className="mb-5 text-3xl font-bold sm:text-4xl">Heating &amp; Cooling (HVAC)</h1>
      <CatalogSearch key={path + query} action={path} initial={query} placeholder="Search heating and cooling" />
      {query ? <SearchResults results={results} clear={path} query={query} /> : scoped.length ? (
        <div className="mt-8 grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4">
          {scoped.map((entry) => <TradeCard key={entry.sourceId} {...entry} href={withProblem(categoryUrl(entry))} />)}
        </div>
      ) : <p className="mt-8 text-zinc-600">No heating and cooling categories are currently listed.</p>}
    </main>
  );
}
