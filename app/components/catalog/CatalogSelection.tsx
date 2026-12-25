import Link from 'next/link';
import { trades } from '@/app/lib/trades';
import TradePicker from '@/app/find-pro/TradePicker';
import { bookingTrade, readCatalogHandoff, type BrowseQuery } from '@/app/lib/service-browse';
import { textAction } from './CatalogUi';

export default async function CatalogSelection({ query, workflow }: {
  query: BrowseQuery; workflow: 'pro' | 'quote';
}) {
  const selection = await readCatalogHandoff(query);
  const pro = workflow === 'pro';
  if (pro && selection) {
    const slug = bookingTrade(selection.category);
    const trade = trades.find((entry) => entry.slug === slug);
    if (trade) {
      return (
        <TradePicker key={selection.href} trade={trade} catalog={selection.ids}
          label={selection.label} problem={selection.problem} />
      );
    }
  }
  return (
    <section aria-labelledby="catalog-selection" className="mt-8 rounded-xl border border-zinc-200 bg-zinc-50 p-5">
      <h2 id="catalog-selection" className="text-lg font-bold">{selection?.name ?? 'Service selection unavailable'}</h2>
      {selection?.problem && <p className="mt-2 break-words text-sm text-zinc-700">Search: {selection.problem}</p>}
      <p className="mt-2 text-sm text-zinc-700">
        {selection
          ? pro ? 'We don’t have a verified pro match for this catalog selection.' : 'No reliable quote comparison is available for this catalog selection.'
          : 'Choose an available service from the directory.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        <Link href={selection?.href ?? '/services'} className={textAction}>{selection ? 'Back to service' : 'Browse services'}</Link>
        {pro ? selection && <Link href="/services" className={textAction}>Change selection</Link> : (
          <Link href="/check-quote" className={textAction}>Open general Price Check</Link>
        )}
      </div>
    </section>
  );
}
