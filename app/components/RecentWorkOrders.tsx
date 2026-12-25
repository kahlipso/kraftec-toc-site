import Link from 'next/link';
import WorkOrderCard from './WorkOrderCard';
import { getFeaturedCompanyWorkOrders } from '@/app/lib/company-work-orders';

export default async function RecentWorkOrders() {
  const orders = await getFeaturedCompanyWorkOrders();
  if (!orders.length) return null;

  return (
    <section className="w-full bg-[#f7f7f7] py-20">
      <div className="max-w-5xl mx-auto px-6">
        {/* Header */}
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#d01111] mb-4">
              <span className="size-2 rounded-full bg-[#d01111]" />
              Recent Work
            </p>
            <h2 className="text-4xl sm:text-5xl font-bold tracking-tight text-black leading-tight">
              Real jobs. Real prices.
            </h2>
            <p className="mt-4 text-sm text-zinc-500">
              Browse completed jobs, the services recorded on each order, and the recorded order amounts.
            </p>
          </div>
          <Link
            href="/work"
            className="mt-1 shrink-0 text-sm font-medium text-zinc-600 transition-colors hover:text-black"
          >
            See all work →
          </Link>
        </div>

        {/* Vertical list */}
        <div className="mt-10 flex flex-col gap-5">
          {orders.map((order) => (
            <WorkOrderCard key={order.id} order={order} />
          ))}
        </div>
      </div>
    </section>
  );
}
