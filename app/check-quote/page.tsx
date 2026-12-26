import { requireQuoteChecker } from '@/app/lib/quote-availability';
import Link from 'next/link';
import { hvac, readCatalogHandoff, type BrowseQuery } from '../lib/service-browse';
import CheckQuoteForm from './CheckQuoteForm';
import { directory, suggestionCatalog } from './store';

export const metadata = { title: 'Price Check | Kraftec' };

async function QuoteEntry({ query }: { query: BrowseQuery }) {
  const data = await Promise.all([directory(), readCatalogHandoff(query)]).catch(() => null);
  if (!data?.[0].trades.length) {
    return (
      <p role="alert" className="mt-8 rounded-xl border border-zinc-200 p-5">
        The service directory is temporarily unavailable. <Link href="/check-quote" className="underline">Try again</Link>
      </p>
    );
  }
  const [{ trades, options }, selection] = data;
  const catalog = await suggestionCatalog(options).catch(() => []);
  return (
    <CheckQuoteForm catalog={catalog} key={selection?.href ?? 'new'} trades={trades}
      hvacCategories={options.filter(c => c.unitId === hvac.unitId)}
      initial={selection && {
        ...selection.ids, item: selection.ids.serviceId ? selection.name : selection.problem,
      }} />
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<BrowseQuery> }) {
  requireQuoteChecker();
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 pb-20 text-black sm:px-6 sm:pt-12">
      <p className="flex items-center gap-2 text-xs font-bold tracking-widest text-[#c51010] uppercase">
        <span className="size-2 rounded-full bg-[#d01111]" /> Price Check
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Check your quote</h1>
      <p className="mt-3 max-w-xl leading-relaxed text-zinc-600">
        Compare each item with prices recorded on completed Kraftec jobs. No account needed.
      </p>
      <QuoteEntry query={await searchParams} />
    </div>
  );
}
