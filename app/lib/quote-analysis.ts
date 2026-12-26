import type { History, QuoteInput, QuoteLine, QuoteRow, Range } from '../types/quote';

export const maxRows = 30;
export const historyMonths = 36;
export const referenceMinimum = 3;

export function verdictMinimum(value?: string) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= referenceMinimum ? n : 8;
}

export function parseTotal(value: string) {
  if (typeof value !== 'string' || value.length > 20) return null;
  const text = value.trim();
  if (!/^\$?\s*(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text.replace(/[$,\s]/g, '')) * 100);
  return cents > 0 ? cents : null;
}

const validId = (id: unknown) => typeof id === 'string' && /^[1-9]\d{0,17}$/.test(id);

export function parseQuote(input: QuoteInput) {
  if (!input || !validId(input.unitId) || (input.categoryId !== '' && !validId(input.categoryId))
    || (input.state !== undefined && (typeof input.state !== 'string' || !/^(?:[A-Z]{2})?$/.test(input.state)))
    || !Array.isArray(input.rows) || !input.rows.length || input.rows.length > maxRows) return null;

  const rows = [];
  for (const row of input.rows as QuoteRow[]) {
    if (!row || typeof row.item !== 'string' || !row.item.trim() || row.item.length > 200
      || typeof row.qty !== 'string' || !/^[1-9]\d{0,3}$/.test(row.qty)
      || (row.serviceId !== undefined && !validId(row.serviceId))) return null;
    const cost = parseTotal(row.cost);
    if (!cost) return null;
    rows.push({ item: row.item.trim(), qty: Number(row.qty), cost, serviceId: row.serviceId });
  }
  return rows;
}

export type Observation = {
  orderId: string;
  serviceId: string;
  date: string;
  unitPrice: number;
  split: string;
  inState?: number;
};

export function priceHistory(records: Observation[], quantity: number, minimum: number, state?: string): History | undefined {
  // Count an order once even across duplicate service IDs. Conflicting rows
  // within one order cannot establish an unambiguous unit price.
  const orders = new Map<string, Observation | null>();
  for (const row of records) {
    if (!Number.isSafeInteger(row.unitPrice) || row.unitPrice <= 0) continue;
    const prior = orders.get(row.orderId);
    if (prior === undefined) orders.set(row.orderId, row);
    else if (prior && (prior.unitPrice !== row.unitPrice || prior.split !== row.split)) {
      orders.set(row.orderId, null);
    }
  }
  const all = [...orders.values()].filter((row): row is Observation => !!row);
  const local = state ? all.filter(row => row.inState === 1) : [];
  const sample = local.length >= minimum ? local : all;
  if (new Set(sample.map(row => row.split)).size > 1) return;
  const count = sample.length;
  if (count < referenceMinimum) return;
  const dates = sample.map(row => row.date).sort();
  const prices = sample.map(row => row.unitPrice).sort((a, b) => a - b);
  // Continuous percentiles. Round only after extending the per-unit amount.
  function percentile(p: number) {
    const index = (count - 1) * p;
    const a = prices[Math.floor(index)];
    const b = prices[Math.ceil(index)];
    return Math.round((a + (b - a) * (index % 1)) * quantity);
  }
  return {
    low: percentile(0.25), median: percentile(0.5), high: percentile(0.75),
    count, from: dates[0], to: dates[count - 1], limited: count < minimum, state: sample === local ? state : undefined,
  };
}

export function position(cost: number, range: Range) {
  if (cost < range.low) return { label: 'Below historical range', difference: range.low - cost, side: 'below' };
  if (cost > range.high) return { label: 'Above historical range', difference: cost - range.high, side: 'above' };
  return { label: 'Within historical range', difference: 0, side: 'within' };
}

export function summarize(lines: QuoteLine[]) {
  let compared = 0;
  let subtotal = 0;
  const combined = { low: 0, high: 0 };
  for (const { cost, history } of lines) {
    if (!history || history.limited) continue;
    compared++;
    subtotal += cost;
    combined.low += history.low;
    combined.high += history.high;
  }
  return { compared, subtotal, combined: compared ? combined : null };
}
