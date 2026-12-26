import Link from 'next/link';
import { notFound } from 'next/navigation';
import { quoteCheckerEnabled } from '@/app/lib/quote-availability';
import { CatalogBreadcrumb, catalogShell, primaryAction } from '@/app/components/catalog/CatalogUi';
import {
  bookingTrade, catalogHandoff, categoryUrl, displayPrice, getBrowseService, hvac, isHvacCategory, readQuery, tradeUrl, type BrowseQuery,
} from '@/app/lib/service-browse';

export const dynamic = 'force-dynamic';

export default async function ServiceDetail({ params, searchParams }: {
  params: Promise<{ serviceId: string }>;
  searchParams: Promise<BrowseQuery>;
}) {
  const [{ serviceId }, query] = await Promise.all([params, searchParams]);
  const service = await getBrowseService(serviceId);
  if (!service) notFound();
  const { category } = service;
  const problem = readQuery(query.problem);
  const price = service.price && Number(service.price) > 0 ? displayPrice(service.price) : null;
  const low = service.low && displayPrice(service.low);
  const high = service.high && displayPrice(service.high);

  return (
    <main className={catalogShell}>
      <CatalogBreadcrumb items={[
        ...(isHvacCategory(category) ? [{ label: hvac.label, href: tradeUrl(hvac.slug) }] : []),
        { label: category.label, href: categoryUrl(category) },
        { label: service.name },
      ]} />
      <h1 className="max-w-3xl break-words text-3xl font-bold sm:text-4xl">{service.name}</h1>
      <div className="my-6 max-w-lg rounded-xl border border-zinc-200 p-5">
        <dl className="space-y-4">
          {price && <div><dt className="text-sm text-zinc-600">Catalog price</dt><dd className="text-2xl font-bold">{price}</dd></div>}
          {low && high && <div><dt className="text-sm text-zinc-600">Historical line-item range</dt><dd className="text-lg font-semibold">{low === high ? low : `${low}–${high}`}</dd></div>}
        </dl>
        {!price && !low && <p className="text-zinc-600">Price not listed</p>}
        {(price || low) && <p className="mt-3 text-sm text-zinc-600">Reference pricing. Your quote depends on the work required.</p>}
      </div>
      <div className="flex flex-wrap gap-3">
        {bookingTrade(category) ? (
          <Link href={catalogHandoff('/find-pro', category, service.id, problem)} className={primaryAction}>Book an appointment</Link>
        ) : (
          <p className="w-full text-sm text-zinc-600">
            Online booking is currently unavailable for {category.label}.{' '}
            <Link href="/services" className="font-semibold text-[#b80f0f] hover:underline">Browse other trades</Link>
          </p>
        )}
        {quoteCheckerEnabled && (
          <Link href={catalogHandoff('/check-quote', category, service.id, problem)}
            className="inline-flex min-h-12 items-center rounded-xl border border-zinc-300 px-5 font-semibold hover:bg-zinc-50">Check my quote</Link>
        )}
      </div>
    </main>
  );
}
