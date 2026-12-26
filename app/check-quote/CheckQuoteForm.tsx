'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import type { Comparison, QuoteCategory, QuoteRow } from '../types/quote';
import { maxRows, parseTotal } from '../lib/quote-analysis';
import ServiceInput from './ServiceInput';
import { catalogIndex, type CatalogRow } from './matching';
import { checkQuote } from './actions';
import QuoteResult, { money } from './QuoteResult';

const field = 'block mt-1.5 min-h-12 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-normal text-black focus:outline-2 focus:outline-offset-1 focus:outline-black';
const label = 'block min-w-0 text-sm font-medium text-zinc-700';
const empty: QuoteRow = { item: '', qty: '1', cost: '' };
type Initial = { unitId: string; categoryId: string; item: string; serviceId?: string };

export default function CheckQuoteForm({ trades, hvacCategories, initial, catalog }: {
  catalog: CatalogRow[];
  trades: QuoteCategory[];
  hvacCategories: QuoteCategory[];
  initial?: Initial | null;
}) {
  const initialTrade = trades.find(t => t.unitId === initial?.unitId && (!t.categoryId || t.categoryId === initial.categoryId));
  const [trade, setTrade] = useState(initialTrade);
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? '');
  const candidates = useMemo(() => {
    if (!trade) return [];
    const categories = trade.categoryId ? [trade] : hvacCategories.filter(c => !categoryId || c.categoryId === categoryId);
    return catalogIndex(catalog, categories);
  }, [catalog, trade, categoryId, hvacCategories]);
  const [state, setState] = useState('');
  const [rows, setRows] = useState<QuoteRow[]>([{ ...empty, item: initial?.item ?? '', serviceId: initial?.serviceId }]);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [result, setResult] = useState<Comparison>();
  const container = useRef<HTMLDivElement>(null);

  function changeScope(next: QuoteCategory, id: string) {
    setTrade(next);
    setCategoryId(id);
    setRows(rows.map(row => ({ ...row, serviceId: undefined })));
    setError('');
  }

  function update(i: number, changes: Partial<QuoteRow>) {
    setRows(rows.map((row, index) => index === i ? { ...row, ...changes } : row));
    setError('');
  }

  function focusEntry() {
    requestAnimationFrame(() => {
      container.current?.focus({ preventScroll: true });
      container.current?.scrollIntoView({ block: 'start' });
    });
  }

  function submit(items: QuoteRow[], reviewIndex?: number) {
    if (!trade || pending) return;
    setError('');
    startTransition(async () => {
      try {
        const response = await checkQuote({ unitId: trade.unitId, categoryId, state, rows: items });
        if (!response.ok) return setError(response.error);
        setRows(items);
        setResult(response);
        if (reviewIndex === undefined) focusEntry();
        else requestAnimationFrame(() => document.getElementById('quote-line-' + reviewIndex)?.focus());
      } catch {
        setError('We couldn’t reach Price Check. Your entries are still here. Please try again.');
      }
    });
  }

  const total = rows.reduce((sum, row) => sum + (parseTotal(row.cost) ?? 0), 0);
  const tradeValue = (t: QuoteCategory) => t.unitId + '/' + t.categoryId;
  return (
    <div ref={container} tabIndex={-1} className="mt-8 scroll-mt-24 outline-none">
      {error && <p className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p>}
      {result ? (
        <QuoteResult result={result} pending={pending}
          onEdit={() => { setResult(undefined); setError(''); focusEntry(); }}
          onConfirm={(index, serviceId) => submit(rows.map((r, i) => i === index ? { ...r, serviceId } : r), index)} />
      ) : (
        <form onSubmit={event => { event.preventDefault(); submit(rows); }}>
          <fieldset disabled={pending}>
            <legend className="text-xl font-bold"><span className="mr-3 text-sm text-[#c51010]">01</span>Select a trade</legend>
            {initial === null && <p className="mt-2 text-sm">That directory selection is unavailable. Please choose a trade.</p>}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={label}>Trade
                <select className={field} required value={trade ? tradeValue(trade) : ''}
                  onChange={e => {
                    const next = trades.find(t => tradeValue(t) === e.target.value)!;
                    changeScope(next, next.categoryId);
                  }}>
                  <option value="" disabled>Choose a trade</option>
                  {trades.map(t => <option key={tradeValue(t)} value={tradeValue(t)}>{t.label}</option>)}
                </select>
              </label>
              {trade?.categoryId === '' && (
                <label className={label}>HVAC category (optional)
                  <select className={field} value={categoryId} onChange={e => changeScope(trade, e.target.value)}>
                    <option value="">All HVAC categories</option>
                    {hvacCategories.map(c => <option key={c.categoryId} value={c.categoryId}>{c.label}</option>)}
                  </select>
                </label>
              )}
              <label className={label}>State code (optional)
                <input className={field} placeholder="e.g. CA" value={state} maxLength={2} autoComplete="address-level1"
                  pattern="[A-Z]{2}" title="Two-letter state code" onChange={e => setState(e.target.value.toUpperCase())} />
              </label>
            </div>
          </fieldset>
          <fieldset disabled={pending} className="mt-9 min-w-0">
            <legend className="text-xl font-bold"><span className="mr-3 text-sm text-[#c51010]">02</span>Enter your quote items</legend>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              Type each item as it appears on your quote. We’ll find the closest match automatically.
              Suggestions are optional. Enter the <strong>total for all units</strong> before tax.
            </p>
            <div className="mt-4 divide-y divide-zinc-200 rounded-xl border border-zinc-200">
              {rows.map((row, i) => (
                <div key={i} className="grid grid-cols-[5rem_minmax(0,1fr)_2.75rem] items-end gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_5rem_9rem_2.75rem] sm:p-4">
                  <ServiceInput row={row} index={i} field={field} catalog={candidates}
                    onChange={(item, serviceId) => update(i, { item, serviceId })} />
                  <label className={label}>Quantity <span className="sr-only">item {i + 1}</span>
                    <input className={field} required inputMode="numeric" pattern="[1-9][0-9]{0,3}" title="1 to 9,999"
                      maxLength={4} value={row.qty} onChange={e => update(i, { qty: e.target.value })} />
                  </label>
                  <label className={label}>Line total ($) <span className="sr-only">item {i + 1}</span>
                    <input className={field + ' text-right tabular-nums'} required inputMode="decimal" placeholder="0.00"
                      maxLength={20} value={row.cost} onChange={e => update(i, { cost: e.target.value })} />
                  </label>
                  <button type="button" aria-label={'Remove item ' + (i + 1)} className="h-12 rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-700"
                    onClick={() => { setRows(rows.length === 1 ? [empty] : rows.filter((_, j) => j !== i)); setError(''); }}>
                    <svg aria-hidden="true" className="mx-auto size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                      <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <button type="button" disabled={rows.length >= maxRows} className="min-h-11 text-sm font-semibold text-[#c51010] hover:underline disabled:text-zinc-500"
                onClick={() => setRows([...rows, empty])}>{rows.length >= maxRows ? '30 item limit' : '+ Add another item'}</button>
              <p className="text-sm text-zinc-600">Quote total <strong className="ml-2 text-lg text-black tabular-nums">{money(total)}</strong></p>
            </div>
            <button className="mt-5 w-full rounded-full bg-[#d01111] py-4 font-semibold text-white hover:bg-red-800 disabled:opacity-60">
              {pending ? 'Checking your quote…' : 'Check my quote →'}
            </button>
          </fieldset>
        </form>
      )}
    </div>
  );
}
