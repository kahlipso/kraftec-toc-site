import Link from 'next/link';
import { getFeaturedServicePrices } from '@/app/lib/company-catalog';
import { quoteCheckerEnabled } from '@/app/lib/quote-availability';

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
  trailingZeroDisplay: 'stripIfInteger',
});

function formatRange(low: string, high: string) {
  const minimum = dollars.format(Number(low));
  return Number(low) === Number(high) ? minimum : `${minimum}–${dollars.format(Number(high))}`;
}

export default async function KnowThePrice() {
  const cards = await getFeaturedServicePrices();
  if (!cards.length) return null;

  return (
    <section className="w-full bg-white py-20">
      <div className="mx-auto max-w-5xl px-6">
        <div className="flex flex-col items-center text-center">
          <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#d01111]">
            <span className="size-2 rounded-full bg-[#d01111]" />
            Know the Price
          </p>
          <h2 className="text-4xl font-bold leading-tight tracking-tight text-black sm:text-5xl">
            What we offer
          </h2>
          <p className="mt-5 max-w-xl text-base text-zinc-600">
            Compare current Kraftec catalog prices with line-item prices recorded on completed jobs.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <article key={card.position} className="flex flex-col rounded-xl border border-gray-200 border-l-2 border-l-[#d01111] bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-black">{card.title}</h3>
              <p className="mt-5 text-sm text-zinc-600">Kraftec catalog price</p>
              <p className="text-4xl font-bold tracking-tight text-black">
                {formatRange(card.catalog_low, card.catalog_high)}
              </p>
              {card.recorded_low && card.recorded_high && (
                <p className="mt-2 text-sm text-zinc-600">
                  Recorded line prices {formatRange(card.recorded_low, card.recorded_high)}
                </p>
              )}
              {quoteCheckerEnabled && (
                <div className="mt-auto pt-5">
                  <Link
                    href="/check-quote"
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#d01111]/10 px-4 py-2.5 text-sm font-semibold text-[#d01111] transition-colors hover:bg-[#d01111]/15"
                  >
                    Check your quote →
                  </Link>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
