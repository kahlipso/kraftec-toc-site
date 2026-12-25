import Link from 'next/link';
import { getCompanyWorkOrders } from '@/app/lib/company-work-orders';
import WorkOrderCard from '@/app/components/WorkOrderCard';

// Render per-request: the list reads the live database (and must not run at
// build time, where no DATABASE_URL exists).
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const raw = (await searchParams).page;
  const page = typeof raw === 'string' && /^[1-9][0-9]{0,3}$/.test(raw) ? Number(raw) : 1;
  const { orders, start, total, hasNext } = await getCompanyWorkOrders(page);

  return (
    <div className="bg-white pb-20">
      <div className="mx-auto max-w-5xl px-6 pt-10">
        {/* Breadcrumb */}
        <p className="text-xs text-zinc-400">
          <Link href="/" className="hover:text-zinc-600">Home</Link> / Recent Work / All work orders
        </p>

        {/* Header */}
        <p className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#d01111]">
          <span className="size-2 rounded-full bg-[#d01111]" />
          Work Order Archive
        </p>
        <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight text-black sm:text-5xl">
          Every job. Out in the open.
        </h1>
        <p className="mt-4 max-w-2xl text-sm text-zinc-500">
          Completed projects across all trades, most recent first.
        </p>

        {orders.length === 0 ? (
          <p className="mt-6 rounded-xl border border-gray-300 p-6 text-sm text-zinc-600">
            {page > 1 ? <Link href="/work" className="font-semibold text-[#b80f0f]">Back to the newest projects</Link> : 'No recent projects to display yet.'}
          </p>
        ) : (
          <>
            <p className="mt-8 text-sm text-zinc-600">Showing {start}–{start + orders.length - 1} of {total} projects</p>
            <div className="mt-4 flex flex-col gap-5">
              {orders.map((order) => <WorkOrderCard key={order.id} order={order} portfolio />)}
            </div>
            <nav aria-label="Project pages" className="mt-4 flex justify-between text-sm font-semibold text-[#b80f0f]">
              {page > 1 && <Link className="py-4 hover:underline" href={page === 2 ? '/work' : `/work?page=${page - 1}`}>← Newer projects</Link>}
              {hasNext && <Link className="ml-auto py-4 hover:underline" href={`/work?page=${page + 1}`}>Older projects →</Link>}
            </nav>
          </>
        )}
      </div>
    </div>
  );
}
