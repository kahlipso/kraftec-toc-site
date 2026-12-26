import 'server-only';

import { getBrowseCategories, hvac, isHvacCategory } from '../lib/service-browse';
import { catalogRows, readRds } from './rds';
import { catalogIndex } from './matching';
import type { QuoteCategory } from '../types/quote';

export async function directory() {
  const categories = await getBrowseCategories();
  const options: QuoteCategory[] = categories.map(c => ({
    unitId: c.unitId, categoryId: c.sourceId, label: c.label,
  }));
  const trades = options.filter(c => c.unitId !== hvac.unitId);
  if (categories.some(isHvacCategory)) {
    trades.unshift({ unitId: hvac.unitId, categoryId: '', label: 'HVAC · ' + hvac.label });
  }
  return { categories, trades, options };
}

// Only public service names and canonical IDs reach the browser. Ranking ties
// retain RDS catalog order. No keystrokes need to leave the entry form.
export function suggestionCatalog(options: QuoteCategory[]) {
  return readRds(async db => {
    const entries = [];
    for (const unitId of new Set(options.map(c => c.unitId))) {
      const ids = options.filter(c => c.unitId === unitId).map(c => c.categoryId);
      const catalog = catalogIndex(await catalogRows(db, unitId, ids), options);
      for (const { ids, categoryId, name } of catalog) {
        entries.push({ categoryId, name, ids: [ids[0]] });
      }
    }
    return entries;
  });
}
