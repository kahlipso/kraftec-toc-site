import 'server-only';

import { cache } from 'react';
import presentation from './catalog-presentation.json';
import { getSql } from './db';
import { isTrade } from './trades';
import type { BookingCatalogIds } from '@/app/types/booking';

export const publicTrades = presentation.trades.filter((trade) => trade.visible);
export const hvac = publicTrades.find((trade) => trade.slug === 'hvac')!;
export const groups = [...new Set(publicTrades.map((trade) => trade.group))];
export const featuredTrades = publicTrades.filter((trade) => trade.featuredOrder > 0)
  .sort((a, b) => a.featuredOrder - b.featuredOrder);

const publicCategories = [
  ...publicTrades.filter((trade) => trade.slug !== hvac.slug),
  ...presentation.hvacCategories.filter((category) => category.visible),
];

export type Category = typeof publicCategories[number];
export const isHvacCategory = (category: Category) => category.unitId === hvac.unitId;
export const tradeUrl = (slug: string) => `/services/${slug}`;
export const categoryUrl = (category: Category) =>
  tradeUrl(isHvacCategory(category) ? `hvac/${category.slug}` : category.slug);
export const serviceUrl = (id: string) => `/service/${id}`;

export const getBrowseCategories = cache(async () => {
  const sql = getSql();
  const rows = await sql`
    SELECT id::text, business_unit_id::text AS unit_id, name
    FROM company_catalog.service_category
    WHERE id = ANY(${publicCategories.map((category) => category.sourceId)}::bigint[])
  `;
  return publicCategories.filter((category) => rows.some((row) =>
    row.id === category.sourceId && row.unit_id === category.unitId && row.name === category.sourceName,
  ));
});

export const getBrowseHomeCategories = cache(async () => {
  try {
    return await getBrowseCategories();
  } catch {
    return [];
  }
});

export type BrowseQuery = Record<string, string | string[] | undefined>;
export const readQuery = (value: BrowseQuery[string]) =>
  typeof value === 'string' ? value.trim().slice(0, 100) : '';

const words = (value: string) => value.toLowerCase().replace(/[’']/g, '').match(/[a-z0-9]+/g) ?? [];
const normalize = (value: string) => words(value).join(' ');
const stopWords = new Set(['isnt', 'is', 'not', 'stopped', 'working', 'broken', 'my', 'the', 'a', 'and']);
const searchTerms = (value: string) => words(value).filter((word) => !stopWords.has(word)).slice(0, 12);
const validId = (value: string) => /^[1-9][0-9]{0,17}$/.test(value);

type Service = { id: string; category_id: string; name: string; price: string | null };
const searchLimit = 35;

function categoryContext(category: Category) {
  return isHvacCategory(category) ? `${hvac.label} / ${category.label}` : `General Handyman / ${category.label}`;
}

export async function searchBrowseCatalog(query: string, categories: Category[], includeHvac: boolean, includeCategories: boolean) {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const candidates = [
    ...(includeHvac && categories.some(isHvacCategory) ? [hvac] : []),
    ...(includeCategories ? categories : []),
  ];
  const choices = candidates.flatMap((entry) => {
    const values = [entry.label, entry.sourceName, ...entry.aliases].map(normalize);
    const exact = values.includes(normalize(query));
    const tokens = new Set(values.flatMap(words));
    if (!exact && !terms.every((word) => tokens.has(word))) return [];
    return [{
      href: entry === hvac ? tradeUrl(hvac.slug) : categoryUrl(entry),
      name: entry.label,
      context: entry === hvac ? 'HVAC' : categoryContext(entry),
      type: entry === hvac || !isHvacCategory(entry) ? 'Trade' : 'Category',
      rank: exact ? 300 : 130,
    }];
  });
  if (!categories.length) return choices;
  const sql = getSql();
  const rows = await sql`
    WITH eligible AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(categories.map((category) => ({
        id: category.sourceId, label: category.label, source_name: category.sourceName,
      })))}::jsonb) AS c(id bigint, label text, source_name text)
    ), query AS (
      SELECT plainto_tsquery('english', ${terms.join(' ')}) AS tokens,
             ${normalize(query)}::text AS exact
    )
    SELECT s.id::text, s.category_id::text, s.name,
           CASE WHEN lower(trim(regexp_replace(s.name, '[^[:alnum:]]+', ' ', 'g'))) = q.exact THEN 400
                WHEN to_tsvector('english', s.name) @@ q.tokens THEN 200
                ELSE 100 END AS rank
    FROM eligible c JOIN company_catalog.service s ON s.category_id = c.id
    CROSS JOIN query q
    WHERE s.status = 'A' AND numnode(q.tokens) > 0
      AND to_tsvector('english', s.name || ' ' || c.label || ' ' || c.source_name) @@ q.tokens
    ORDER BY rank DESC, ts_rank(to_tsvector('english', s.name), q.tokens) DESC, s.name, s.id
    LIMIT ${searchLimit}
  ` as { id: string; category_id: string; name: string; rank: number }[];
  const services = rows.map((row) => ({
    href: serviceUrl(row.id), name: row.name, type: 'Service', rank: row.rank,
    context: categoryContext(categories.find((category) => category.sourceId === row.category_id)!),
  }));
  return [...choices, ...services].sort((a, b) => b.rank - a.rank).slice(0, searchLimit);
}

export const getBrowseService = cache(async (id: string) => {
  if (!validId(id)) return null;
  const categories = await getBrowseCategories();
  if (!categories.length) return null;
  const sql = getSql();
  const [service] = await sql`
    SELECT s.id::text, s.category_id::text, s.name, s.kraftec_price::text AS price,
           history.low, history.high
    FROM company_catalog.service s
    LEFT JOIN LATERAL (
      SELECT min(amount)::text AS low, max(amount)::text AS high
      FROM (
        SELECT avg(l.kraftec_price) AS amount
        FROM company_catalog.order_service l
        JOIN company_catalog.work_order o ON o.id = l.order_id
        WHERE l.service_id = s.id AND o.status = 'completed' AND l.quantity = 1 AND l.kraftec_price > 0
          AND upper(coalesce(o.is_recall, '')) IN ('', 'N', 'NO', '0', 'FALSE')
          AND upper(coalesce(l.recall_service, '')) IN ('', 'N', 'NO', '0', 'FALSE')
        GROUP BY l.order_id
      ) AS orders
      HAVING count(*) >= 2
    ) history ON true
    WHERE s.id = ${id}::bigint AND s.status = 'A'
      AND s.category_id = ANY(${categories.map((category) => category.sourceId)}::bigint[])
  ` as (Service & { low: string | null; high: string | null })[];
  if (!service) return null;
  return { ...service, category: categories.find((category) => category.sourceId === service.category_id)! };
});

export function catalogHandoff(path: string, category: Category, serviceId?: string, problem?: string) {
  const query = new URLSearchParams({ unitId: category.unitId, categoryId: category.sourceId });
  if (serviceId) query.set('serviceId', serviceId);
  if (problem) query.set('problem', problem);
  return `${path}?${query}`;
}

export async function readCatalogHandoff(query: BrowseQuery) {
  if (!query || typeof query !== 'object' || Array.isArray(query)) return null;
  if (!('unitId' in query || 'categoryId' in query || 'serviceId' in query)) return undefined;
  const unit = readQuery(query.unitId);
  const categoryId = readQuery(query.categoryId);
  const serviceId = readQuery(query.serviceId);
  if (!validId(unit) || !validId(categoryId) || ('serviceId' in query && !validId(serviceId))) return null;
  const category = (await getBrowseCategories()).find((entry) => entry.sourceId === categoryId && entry.unitId === unit);
  if (!category) return null;
  const ids: BookingCatalogIds = { unitId: category.unitId, categoryId: category.sourceId };
  let name = category.label;
  if (serviceId) {
    // The finder needs an active service in this category, not a price history.
    const sql = getSql();
    const [service] = await sql`
      SELECT id::text, name FROM company_catalog.service
      WHERE id = ${serviceId}::bigint AND category_id = ${category.sourceId}::bigint AND status = 'A'
    ` as { id: string; name: string }[];
    if (!service) return null;
    ids.serviceId = service.id;
    name = service.name;
  }
  return {
    category, ids, name, problem: readQuery(query.problem),
    label: ids.serviceId ? `${projectLabel(category)} · ${name}` : projectLabel(category),
    href: ids.serviceId ? serviceUrl(ids.serviceId) : categoryUrl(category),
  };
}

// Match at the pro finder's trade level only. Never treat every category
// in the General Handyman business unit as a handyperson capability.
export function bookingTrade(category: Category) {
  const entry = isHvacCategory(category) ? hvac : category;
  const slug = 'bookingTrade' in entry ? entry.bookingTrade : undefined;
  return typeof slug === 'string' && isTrade(slug) ? slug : null;
}

export function projectLabel(category: Category) {
  return isHvacCategory(category) ? `HVAC / ${category.label}` : category.label;
}

export async function readProSelection(query: BrowseQuery, capabilities: string[]) {
  const selection = await readCatalogHandoff(query);
  if (selection === undefined) return undefined;
  if (!selection) return null;
  const trade = bookingTrade(selection.category);
  return trade && capabilities.includes(trade) ? { ids: selection.ids, label: selection.label } : null;
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', trailingZeroDisplay: 'stripIfInteger' });
export const displayPrice = (value: string) => currency.format(Number(value));
