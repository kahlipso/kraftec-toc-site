import Link from 'next/link';
import { Suspense } from 'react';
import { getTradeProjects } from '@/app/lib/company-work-orders';
import {
  bookingTrade, catalogHandoff, categoryUrl, hvac, isHvacCategory, tradeUrl, type Category,
} from '@/app/lib/service-browse';
import WorkOrderCard from '../WorkOrderCard';
import { CatalogBreadcrumb, primaryAction, textAction } from './CatalogUi';

type PortfolioProps = { category: Category; page: number; problem: string };

function portfolioTitle(category: Category) {
  // Many labels are already complete headings (e.g. Garage Doors & Openers).
  if (isHvacCategory(category)) {
    if (category.slug === 'hvac-electrical') return 'HVAC electrical services';
    if (category.slug === 'coils') return 'HVAC coil services';
    return category.label;
  }
  return ['plumbing', 'electrical', 'handyman', 'roof', 'landscape', 'maintenance'].includes(category.slug)
    ? `${category.label} services` : category.label;
}

function BookingPanel({ category, problem }: Omit<PortfolioProps, 'page'>) {
  const trade = bookingTrade(category);
  const heading = trade === 'electrical' ? 'Need an electrician?'
    : trade === 'plumbing' ? 'Need a plumber?'
    : trade === 'hvac' ? 'Need an HVAC technician?'
    : 'Need help with your project?';
  const project = trade === 'hvac' ? 'HVAC' : category.label.toLowerCase();
  const scope = trade === 'handyperson' || trade === 'landscaping' ? 'project' : 'repair or project';

  if (!trade) {
    return (
      <aside className="mx-4 mb-6 rounded-2xl border border-gray-200 bg-white p-5 text-sm text-zinc-600 lg:sticky lg:top-6 lg:mx-0 lg:self-start">
        <p>Online booking is currently unavailable for {category.label}.</p>
        <Link className={`mt-2 inline-flex min-h-11 items-center ${textAction}`} href="/services">Browse other trades</Link>
      </aside>
    );
  }

  return (
    <aside aria-label="Book an appointment" className="sticky bottom-0 z-10 mt-auto border-t border-gray-200 bg-white px-4 pt-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] lg:top-6 lg:bottom-auto lg:mt-0 lg:self-start lg:rounded-2xl lg:border lg:p-5">
      <div className="mb-5 hidden lg:block">
        <h2 className="text-xl font-bold tracking-tight">{heading}</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          Connect with a Kraftec professional for your next {project} {scope}.
        </p>
      </div>
      <Link className={`${primaryAction} w-full px-2 text-center text-sm`}
        href={catalogHandoff('/find-pro', category, undefined, problem)}>
        Book an appointment
      </Link>
    </aside>
  );
}

async function Projects({ category, page, problem }: PortfolioProps) {
  const path = categoryUrl(category);
  function pageUrl(number: number) {
    const query = new URLSearchParams();
    if (number > 1) query.set('page', String(number));
    if (problem) query.set('problem', problem);
    return query.size ? `${path}?${query}` : path;
  }

  let projects;
  try {
    projects = await getTradeProjects({ unitId: category.unitId, sourceId: category.sourceId, page });
  } catch {
    return (
      <div role="alert" className="rounded-2xl border border-gray-200 bg-white p-5">
        <p>We couldn’t load recent projects.</p>
        <a className={`inline-flex min-h-11 items-center ${textAction}`} href={pageUrl(page)}>Try again</a>
      </div>
    );
  }

  const { orders, hasNext, start, total } = projects;
  if (!orders.length) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 text-zinc-600">
        {page === 1 ? 'No recent projects to display yet.' : (
          <Link href={pageUrl(1)} className={textAction}>Back to the newest projects</Link>
        )}
      </div>
    );
  }

  return (
    <>
      <p className="mb-3 text-sm text-zinc-600">
        {total > orders.length ? `Showing ${start}–${start + orders.length - 1} of ${total} projects` : `${total} ${total === 1 ? 'project' : 'projects'}`}
      </p>
      <div className="flex flex-col gap-5">
        {orders.map((order) => <WorkOrderCard key={order.id} order={order} portfolio />)}
      </div>
      {(page > 1 || hasNext) && (
        <nav aria-label="Project pages" className="mt-4 flex items-center justify-between text-sm">
          {page > 1 && <Link className={`py-4 ${textAction}`} href={pageUrl(page - 1)}>← Newer projects</Link>}
          {hasNext && <Link className={`ml-auto py-4 ${textAction}`} href={pageUrl(page + 1)}>Older projects →</Link>}
        </nav>
      )}
    </>
  );
}

export default function TradePortfolio(props: PortfolioProps) {
  const { category, page } = props;
  return (
    <main className="bg-[#f7f7f7] text-zinc-900">
      <div className={`mx-auto flex max-w-[1168px] flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,2fr)] lg:gap-8 lg:px-6 lg:py-10 ${bookingTrade(category) ? 'max-lg:min-h-[calc(100svh-7rem)]' : ''}`}>
        <section aria-labelledby="portfolio-title" className="min-w-0 px-4 py-7 [overflow-wrap:anywhere] [&_a]:scroll-mb-24 sm:px-6 lg:p-0">
          <CatalogBreadcrumb items={[
            ...(isHvacCategory(category) ? [{ label: hvac.label, href: tradeUrl(hvac.slug) }] : []),
            { label: category.label },
          ]} />
          <h1 id="portfolio-title" className="text-[27px] leading-tight font-bold tracking-tight sm:text-3xl">{portfolioTitle(category)}</h1>
          <p className="mt-2 mb-6 text-sm leading-relaxed text-zinc-600 sm:text-base">
            Explore completed projects and see what each job involved.
          </p>
          <Suspense key={`${category.sourceId}-${page}`} fallback={<p role="status">Loading recent projects…</p>}>
            <Projects {...props} />
          </Suspense>
        </section>
        <BookingPanel category={category} problem={props.problem} />
      </div>
    </main>
  );
}
