'use server';

import { requireQuoteChecker } from '@/app/lib/quote-availability';
import { bookingTrade, catalogHandoff, categoryUrl, hvac } from '../lib/service-browse';
import { historyMonths, parseQuote, priceHistory, summarize, verdictMinimum } from '../lib/quote-analysis';
import { directory } from './store';
import { readRds, catalogRows, historyRows } from './rds';
import { catalogIndex, rankServices, resolveMatch, type Candidate } from './matching';
import type { QuoteInput, QuoteCheckResult, QuoteLine } from '../types/quote';

export async function checkQuote(input: QuoteInput): Promise<QuoteCheckResult> {
  requireQuoteChecker();
  const rows = parseQuote(input);
  if (!rows) return { ok: false, error: 'Enter a description, whole quantity (1–9,999) and positive line total for each item.' };
  try {
    const { categories, options } = await directory();
    const scope = options.filter(c => c.unitId === input.unitId &&
      (input.categoryId ? c.categoryId === input.categoryId : c.unitId === hvac.unitId));
    if (!scope.length) return { ok: false, error: 'Choose an available trade and category.' };

    const minimum = verdictMinimum(process.env.PRICE_CHECK_MIN_ORDERS);
    const lines = await readRds(async db => {
      const catalog = catalogIndex(await catalogRows(db, input.unitId, scope.map(c => c.categoryId)), scope);
      const selected = new Map<string, Candidate>();
      const lines: QuoteLine[] = [];
      for (const { item, qty, cost, serviceId } of rows) {
        const choices = rankServices(item, catalog);
        const confirmed = serviceId && catalog.find(c => c.ids.includes(serviceId));
        const match = resolveMatch(choices, confirmed ? confirmed.ids[0] : serviceId);
        if (serviceId && !match) return null;
        if (match) selected.set(match.id, catalog.find(c => c.ids[0] === match.id)!);
        lines.push({ item, qty, cost, choices, match, selected: !!serviceId });
      }

      const observations = await historyRows(db, [...selected.values()], historyMonths, input.state);
      for (const line of lines) {
        if (!line.match) continue;
        const { ids } = selected.get(line.match.id)!;
        const records = observations.filter(r => ids.includes(r.serviceId));
        line.history = priceHistory(records, line.qty, minimum, input.state);
      }
      return lines;
    });
    if (!lines) return { ok: false, error: 'This selection has changed. Edit the description and check again.' };

    const category = categories.find(c => c.sourceId === input.categoryId);
    const proUrl = category
      ? bookingTrade(category) ? catalogHandoff('/find-pro', category) : categoryUrl(category)
      : '/find-pro?category=' + hvac.bookingTrade;
    return { ok: true, lines, ...summarize(lines), proUrl, minimum, months: historyMonths };
  } catch {
    return { ok: false, error: 'Price history is temporarily unavailable. Please try again.' };
  }
}
