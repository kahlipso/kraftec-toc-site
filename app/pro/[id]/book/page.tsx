import { notFound } from 'next/navigation';
import { getAuthenticatedCustomer } from '@/app/lib/auth';
import { readProSelection, type BrowseQuery } from '@/app/lib/service-browse';
import { getPro } from '@/app/lib/pros';
import { getAvailability } from '@/app/lib/bookings';
import BookingFlow from './BookingFlow';

export default async function Page({
  params,
  searchParams,
}: {
  searchParams: Promise<BrowseQuery>;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pro = await getPro(id);
  if (!pro) notFound();
  const selection = await readProSelection(await searchParams, pro.trades);
  if (selection === null) notFound();

  // The week grid is computed fresh on every load: fixed times minus booked rows.
  const [availability, customer] = await Promise.all([getAvailability(pro.id), getAuthenticatedCustomer()]);

  return (
    <div className="bg-white pb-20">
      <div className="mx-auto max-w-5xl px-6 pt-10">
        <BookingFlow
          key={`${pro.id}/${selection ? new URLSearchParams(selection.ids) : 'general'}`}
          catalog={selection}
          initialCustomer={customer && { name: customer.name, phone: customer.phone }}
          proId={pro.id}
          proName={pro.name}
          proInitials={pro.initials}
          contactName={pro.contactName}
          availability={availability}
        />
      </div>
    </div>
  );
}
