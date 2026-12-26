'use client';

import Link from 'next/link';
import { position, referenceMinimum } from '../lib/quote-analysis';
import type { Comparison, QuoteLine, Range } from '../types/quote';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', trailingZeroDisplay: 'stripIfInteger' });
export const money = (cents: number) => dollars.format(cents / 100);
const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function PriceRange({ cost, range, limited = false, combined = false }: {
  cost: number; range: Range; limited?: boolean; combined?: boolean;
}) {
  const { side, label, difference } = position(cost, range);
  const padding = Math.max(range.high * 0.12, (range.high - range.low) * 0.4);
  const min = Math.max(0, Math.min(cost, range.low - padding));
  const max = Math.max(cost, range.high + padding);
  const pct = (n: number) => max === min ? 50 : 6 + (n - min) / (max - min) * 88;
  const left = pct(range.low);
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-zinc-600">{limited ? 'Limited reference' : 'Historical range'}</p>
        <p className="text-xl font-bold tabular-nums">
          {money(range.low)}{range.low !== range.high && ' – ' + money(range.high)}
        </p>
      </div>
      <div className="relative my-5 h-2 rounded-full bg-zinc-200" aria-hidden="true">
        <div className={'absolute min-w-1 rounded-full bg-black ' + (range.low === range.high ? '-top-2 h-6 -translate-x-1/2' : 'h-full')}
          style={{ left: left + '%', width: pct(range.high) - left + '%' }} />
        <div className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#d01111] ring-1 ring-[#d01111]"
          style={{ left: pct(cost) + '%' }} />
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-zinc-600">
        <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-[#d01111]" />Your quote</span>
        <span className="flex items-center gap-2"><span className="h-1.5 w-4 rounded-full bg-black" />{combined ? 'Combined range' : 'Middle 50% of prices'}</span>
      </div>
      {!limited && (
        <div className="mt-4 text-sm">
          <span className={'inline-block rounded-md px-2.5 py-1 font-semibold ' + (side === 'above' ? 'bg-red-50 text-red-800' : 'bg-zinc-100 text-black')}>
            {label}
          </span>
          {difference > 0 && <p className="mt-2">Your quote is <strong>{money(difference)} {side}</strong> the {side === 'above' ? 'upper' : 'lower'} end of the range.</p>}
        </div>
      )}
    </div>
  );
}

type Props = {
  result: Comparison;
  pending: boolean;
  onEdit: () => void;
  onConfirm: (index: number, id: string) => void;
};

function MatchReview({ line, index, onConfirm, pending, onEdit }: Pick<Props, 'onConfirm' | 'pending' | 'onEdit'> & {
  line: QuoteLine; index: number;
}) {
  const options = line.choices.filter(c => c.id !== line.match?.id);
  return (
    <details className="mt-4 border-t border-zinc-200 pt-3 text-sm">
      <summary className="cursor-pointer py-2 font-semibold text-[#be1010]">
        {line.match ? 'Change match' : options.length ? 'Other possible services' : 'Revise this item'}
      </summary>
      {options.length > 0 && <p className="my-2 text-zinc-600">Choose only if the scope and units agree with your quote.</p>}
      {options.map(c => (
        <button key={c.id} disabled={pending} type="button" onClick={() => onConfirm(index, c.id)}
          className="mt-2 block w-full rounded-lg border border-zinc-300 p-3 text-left hover:border-black disabled:opacity-50">
          <span className="block text-xs text-zinc-600">{c.category}</span>
          <span className="font-semibold">{c.name}</span>
        </button>
      ))}
      <button type="button" disabled={pending} onClick={onEdit} className="mt-1 min-h-11 font-medium underline">Edit quote details</button>
    </details>
  );
}

export default function QuoteResult({ result, pending, onEdit, onConfirm }: Props) {
  const { lines, compared, subtotal, combined, minimum } = result;
  const complete = lines.length === compared;
  return (
    <section aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold">Your comparison</h2>
        <button type="button" disabled={pending} onClick={onEdit} className="min-h-11 text-sm font-semibold underline">Edit quote</button>
      </div>
      {lines.length > 1 && (
        <div className="mt-4 rounded-2xl bg-zinc-50 p-5">
          <h3 className="font-semibold">{compared} of {lines.length} items compared</h3>
          {!complete && <p className="mt-2 text-sm text-zinc-600">
            Excluded from the comparison — {lines.filter(l => !l.history || l.history.limited).map(l => l.item).join(' · ')}
          </p>}
          {combined && <>
            <p className="mt-4 flex flex-wrap justify-between gap-2 font-semibold">
              <span>{complete ? 'Quote total' : 'Compared items only'}</span><span>{money(subtotal)}</span>
            </p>
            <PriceRange cost={subtotal} range={combined} combined />
            <p className="mt-3 text-xs text-zinc-600">This range adds the lower and upper prices for the compared items.</p>
          </>}
        </div>
      )}
      <p role="status" className="text-sm text-zinc-600">{pending && 'Updating your comparison…'}</p>
      {lines.map((line, i) => {
        const { history, match } = line;
        return (
          <article key={i} id={'quote-line-' + i} tabIndex={-1}
            className="mt-5 scroll-mt-24 rounded-2xl border border-zinc-200 p-4 outline-none sm:p-6">
            <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Item {i + 1} · Quantity {line.qty}</p>
            <h3 className="mt-1 text-xl font-bold">{line.item}</h3>
            {match && <p className="mt-1 text-sm text-zinc-600">{!line.selected && match.confidence < 95 ? 'Closest match' : 'Kraftec match'} · {match.category} · <strong>{match.name}</strong></p>}
            <p className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-600">
              Your quote <strong className="text-xl text-black tabular-nums">{money(line.cost)}</strong>
            </p>
            {line.qty > 1 && line.cost % line.qty === 0 && (
              <p className="mt-1 text-right text-sm text-zinc-600">
                {money(line.cost / line.qty)} per unit
              </p>
            )}
            {history ? (
              <>
                <PriceRange range={history} cost={line.cost} limited={history.limited} />
                <p className="mt-3 text-sm">Median for this quantity <strong>{money(history.median)}</strong></p>
                <p className="mt-1 text-sm text-zinc-600">
                  {history.count} completed jobs · {history.state ?? 'All locations'} · {date.format(new Date(history.from))} – {date.format(new Date(history.to))}
                </p>
                {history.limited && <p className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm">
                  Reference only. We need at least {minimum} comparable jobs for a reliable comparison.
                </p>}
              </>
            ) : (
              <p className="mt-4 rounded-lg bg-zinc-50 p-3 text-sm">
                <strong className="block">{match ? 'Too little price history' : 'No close match'}</strong>
                We couldn&apos;t find enough comparable records for this service.
              </p>
            )}
            <MatchReview key={match?.id ?? 'review'} line={line} index={i} onConfirm={onConfirm} pending={pending} onEdit={onEdit} />
          </article>
        );
      })}
      <div className="mt-6 text-sm leading-relaxed text-zinc-600">
        <h3 className="font-semibold text-black">How we compare prices</h3>
        <p className="mt-1">
          Short descriptions use the closest matching service. When several fit equally well, we favor the one recorded more often.
          We use recorded Kraftec line prices from the past {result.months} months across all available locations.
          We count each job once per service and scale the middle 50% of unit prices to your quantity.
          Fewer than {referenceMinimum} jobs means no range. Below {minimum}, we show a reference only.
        </p>
        <p className="mt-2">Check what each price includes. Parts, taxes and discounts may be recorded differently. We use your state when at least {minimum} jobs qualify there. Otherwise, we use all locations.</p>
      </div>
      <Link href={result.proUrl} className="mt-6 block rounded-full border border-black px-4 py-3.5 text-center font-semibold hover:bg-zinc-50">
        Find a Kraftec professional
      </Link>
    </section>
  );
}
