// Run offline with node --test scripts/price-check.test.mjs (Node 24).
// Include --env-file=.env.local before --test to also exercise read-only RDS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import presentation from '../app/lib/catalog-presentation.json' with { type: 'json' };
import { catalogIndex, rankServices, resolveMatch, suggestions } from '../app/check-quote/matching.ts';
import { historyMonths, parseQuote, priceHistory, position, summarize, verdictMinimum } from '../app/lib/quote-analysis.ts';

const categories = [...presentation.hvacCategories, ...presentation.trades]
  .filter(c => c.visible).map(c => ({ ...c, categoryId: c.sourceId }));
const fixtures = [
  ['33768', '15', 'CONDENSING COILS CLEANING WITH CHEMICALS>'],
  ['33795', '17', 'DRAIN LINE FLUSH & TEST>'],
  ['34266', '17', 'Drain line Cleaning/Flush'],
  ['33800', '17', 'UNCLOG & CLEAR PRIMARY DRAIN LINE>'],
  ['34379', '58', 'Preventative Maintenance'],
  ['33927', '25', 'EMERGENCY SERVICE CALL / TRIP'],
  ['33926', '25', 'PERFORMANCE OPERATION INSPECTION'],
  ['34370', '30', 'Replace outdoor dual capacitor inlcuding capacitor'],
  ['34369', '30', 'Replace Indoor Capacitor including capacitor'],
  ['36402', '30', 'Replace outdoor dual capacitor including capacitor'],
  ['34372', '30', 'Condenser fan motor Replacement including capacitor'],
  ['34377', '30', 'Labor - Replace condenser fan motor'],
  ['40772', '62', 'Replace GFCI Outlet'],
  ['33910', '24', 'REFRIGERANT R-410A PER POUND>'],
  ['33820', '18', 'CIRCUIT BREAKER RESET AND TEST'],
  ['34368', '35', 'Replace Thermostat (including basic thermostat)'],
].map(([id, categoryId, name]) => ({ ids: [id], categoryId, name }));
const index = catalogIndex(fixtures, categories);
const cases = [
  ['DRAIN LINE FLUSH & TEST>', '33795'],
  ['AC check-up', '33926'],
  ['AC maintenance', '34379'],
  ['Emergency trip fee', '33927'],
  ['Replace outdoor dual capacitor parts and labor', '34370'],
  ['Labor only replace condenser fan motor', '34377'],
  ['AC checkup and filter replacement', undefined],
  ['HVAC inspection', '33926'],
  ['Chemical wash of outdoor condenser', '33768'],
  ['condenser coil cleaning with chemicals', '33768'],
  ['clear blocked condensate pipe', '34266'],
  ['outdoor dual capacitor replacement', '34370'],
  ['replace outdoor dual capactior', '34370'],
  ['Replace basic thermostat', '34368'],
  ['R410A refrigerant per lb', '33910'],
  ['Replace GFCI receptacle', '40772', '62'],
  ['Replace faulty capacitor', '34370'],
  ['AC capacitor replacement', '34370'],
  ['replace indoor capacitor', '34369'],
  ['Thermostat replacement', '34368'],
  ['Chemical clean condenser', '33768'],
  ['Replace the capacitor on my AC unit', '34370'],
  ['AC system inspection', '33926'],
  ['R410A recharge', '33910'],
  ['my AC coil cleaning', '33768'],
  ['clear condensate line', '34266'],
  ['Complete AC system replacement', undefined],
  ['Condenser coil replacement', undefined],
  ['Install new electrical receptacle', undefined, '62'],
  ['Replace electrical panel', undefined, '62'],
  ['Single capacitor replacement', undefined],
  ['Labor only replace outdoor dual capacitor', undefined],
  ['Replace GFCI outlet', undefined, '18'],
  ['Replace condenser fan motor including capacitor', '34372'],
  ['Electrical breaker reset', undefined, '62'],
  ['Install a spaceship', undefined],
];
function checkCase(catalog, [query, expected, categoryId]) {
  const scoped = catalog.filter(c => categoryId ? c.categoryId === categoryId : c.categoryId !== '62');
  assert.equal(resolveMatch(rankServices(query, scoped))?.id, expected, query);
}
for (const entry of cases) test(entry[0], () => checkCase(index, entry));

test('prefix suggestions do not price incomplete descriptions', () => {
  for (const [fragment, id] of [['outdoor dual cap', '34370'], ['AC che', '33926'], ['therm', '34368']]) {
    const ranked = rankServices(fragment, index);
    assert.equal(resolveMatch(ranked), undefined);
    assert.ok(suggestions(fragment, index, ranked).some(c => c.id === id));
  }
});

test('manual corrections restricted to plausible choices, duplicate labels collapse within category', () => {
  const choices = rankServices('Replace faulty capacitor', index);
  assert.deepEqual(choices.map(c => c.id).sort(), ['34369', '34370']);
  assert.equal(resolveMatch(choices, '34369').id, '34369');
  assert.equal(resolveMatch(choices, '34372'), undefined);
  assert.deepEqual(index.find(c => c.ids[0] === '34370').ids, ['34370', '36402']);
});

test('server validation rejects partial or malformed input', () => {
  const input = { unitId: '3', categoryId: '', rows: [{ item: 'AC inspection', cost: '$1,234.56', qty: '2' }] };
  assert.equal(parseQuote(input)[0].cost, 123456);
  for (const change of [{ cost: '1e3' }, { cost: '-1' }, { cost: '1.001' }, { qty: '0' }, { qty: '1.5' },
    { item: ' ' }, { item: null }, { serviceId: '1 OR 1=1' }]) {
    assert.equal(parseQuote({ ...input, rows: [...input.rows, { ...input.rows[0], ...change }] }), null);
  }
  for (const change of [{ unitId: 3 }, { state: 'abc' }, { rows: [] }, { rows: Array(31).fill(input.rows[0]) }]) {
    assert.equal(parseQuote({ ...input, ...change }), null);
  }
});

// Synthetic cents only for isolated arithmetic tests. No runtime fallback.
const observations = Array.from({ length: 9 }, (_, i) => ({
  orderId: String(i), unitPrice: 1000 + i * 100, split: 'labor', inState: Number(i < 8), date: '2026-01-0' + (i + 1),
}));
test('deduplicate by order, reject invalid prices, scale quartiles once', () => {
  const range = priceHistory([...observations, observations[0], { orderId: 'bad', unitPrice: -1 }], 2, 8);
  assert.deepEqual([range.count, range.low, range.median, range.high], [9, 2400, 2800, 3200]);
  assert.equal(position(1, range).side, 'below');
  assert.equal(position(2400, range).side, 'within');
  assert.equal(position(3200, range).side, 'within');
  assert.equal(position(99999999999, range).difference, 99999996799);
  assert.equal(priceHistory([...observations, { ...observations[0], unitPrice: 777 }], 1, 8).count, 8);
});
test('missing, limited, mismatched components and geography', () => {
  assert.equal(verdictMinimum('0'), 8);
  assert.equal(verdictMinimum('12'), 12);
  assert.equal(priceHistory([], 1, 8), undefined);
  assert.equal(priceHistory(observations.slice(0, 2), 1, 8), undefined);
  assert.equal(priceHistory(observations.slice(0, 4), 1, 8).limited, true);
  assert.equal(priceHistory([...observations, { orderId: 'other', unitPrice: 1234, split: 'both' }], 1, 8), undefined);
  assert.equal(priceHistory(observations, 1, 8, 'CA').count, 8);
  assert.equal(priceHistory(observations, 1, 10, 'CA').state, undefined);
});
test('partial summary excludes all unmatched and limited totals', () => {
  const history = priceHistory(observations, 1, 8);
  const excluded = [{ cost: 999999 }, { cost: 5000, history: { ...history, limited: true } }];
  assert.equal(summarize(excluded).combined, null);
  assert.deepEqual(summarize([...excluded, { cost: 2000, history }, { cost: 1200, history }]),
    { compared: 2, subtotal: 3200, combined: { low: 2400, high: 3200 } });
});

test('live RDS catalog cases and completed-order histories', { skip: !process.env.RDS_HOST }, async t => {
  t.after(async () => { await globalThis.priceCheckPool?.end(); });
  const { readRds, catalogRows, historyRows } = await import('../app/check-quote/rds.ts');
  await readRds(async db => {
    const hvac = categories.filter(c => c.unitId === '3' && c.slug !== 'hvac');
    const catalog = catalogIndex([
      ...await catalogRows(db, '3', hvac.map(c => c.sourceId)),
      ...await catalogRows(db, '6', ['62']),
    ], categories);
    for (const entry of cases) checkCase(catalog, entry);
    // Some HVAC names recur verbatim in different categories. Test exact
    // identities in their own category, and verify names across all HVAC.
    const pool = catalog.filter(c => c.categoryId !== '62');
    let resolved = 0;
    let repeatedNames = 0;
    for (const c of pool) {
      const match = resolveMatch(rankServices(c.name, pool));
      assert.equal(match?.name, c.name);
      if (match.id !== c.ids[0]) repeatedNames++;
      const scoped = pool.filter(s => s.categoryId === c.categoryId);
      assert.equal(resolveMatch(rankServices(c.name, scoped))?.id, c.ids[0]);
      resolved++;
    }
    t.diagnostic(`HVAC labels: ${resolved} correct in category, ${repeatedNames} duplicate labels across categories`);
    assert.equal((await catalogRows(db, '3', ['62'])).length, 0);
    const services = catalog.filter(c => ['33768', '33926', '34370', '34266', '33910'].includes(c.ids[0]));
    assert.equal(services.length, 5);
    const data = await historyRows(db, services, historyMonths);
    for (const service of services) {
      const history = priceHistory(data.filter(r => service.ids.includes(r.serviceId)), 1, 8);
      assert.ok(history && history.low > 0 && history.median >= history.low && history.high >= history.median, service.name);
    }
  });
});
