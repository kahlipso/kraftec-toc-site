import 'server-only';

import { getSql } from './db';
import { getBrowseCategories, projectLabel } from './service-browse';
import photoManifest from './work-photos.json';

// Only reviewed local copies from the matching completed RDS order. A new
// order or a changed completion date stays text-only until reviewed.
const reviewedPhotos: Record<string, { date: string; beforeAfter?: boolean }> = photoManifest;

function projectPhotos(id: string, date: string): string[] {
  const entry = reviewedPhotos[id];
  if (entry?.date !== date) return [];
  const cover = `/work-photos/${id}.webp`;
  return entry.beforeAfter ? [`/work-photos/${id}-before.webp`, cover] : [cover];
}

// Editorial copy and locations only for the four homepage features.
const featuredOrders = [
  { id: '3861', city: 'Rancho Cordova', state: 'CA', title: 'Zone control and thermostat repair', description: 'Zone control board, thermostat, and vent damper work.' },
  { id: '3746', city: 'Denver', state: 'CO', title: 'Refrigerant system repair', description: 'Refrigerant recharge and replacement of refrigerant system components.' },
  { id: '3531', city: 'Stone Mountain', state: 'GA', title: 'Condenser coil cleaning and thermostat work', description: 'Chemical coil cleaning, filter replacement, and thermostat work.' },
  { id: '3526', city: 'Orland Park', state: 'IL', title: 'Low-voltage HVAC repair', description: 'Low-voltage rewiring, fuse replacement, and transformer replacement.' },
];

export type CompanyWorkOrder = {
  id: string;
  title: string;
  description: string;
  location: { city: string; state: string } | null;
  category: string;
  completedDate: string;
  recordedAmount: number | null;
  services: string[];
  photos: string[];
};

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});

export const formatWorkOrderAmount = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', trailingZeroDisplay: 'stripIfInteger',
});

type OrderFilter = {
  page: number;
  trade?: { unitId: string; sourceId: string };
  ids?: string[];
};
type OrderRow = {
  id: string;
  date: string;
  amount: string | null;
  total: number;
  items: { categoryId: string; name: string | null }[];
};

const pageSize = 8;

// Historical links remain valid when a service is retired. Only active catalog
// names from public categories can be used as copy. Never read job notes here.
async function loadOrders({ page, trade, ids }: OrderFilter) {
  const categories = await getBrowseCategories();
  const byId = new Map(categories.map((category) => [category.sourceId, category]));
  const eligible = categories.map(({ sourceId, unitId }) => ({ id: sourceId, unit_id: unitId }));
  const offset = (page - 1) * pageSize;
  const sql = getSql();
  const rows = await sql`
    WITH public_categories AS (
      SELECT c.id, c.business_unit_id
      FROM company_catalog.service_category c
      JOIN jsonb_to_recordset(${JSON.stringify(eligible)}::jsonb) AS allowed(id bigint, unit_id bigint)
        ON c.id = allowed.id AND c.business_unit_id = allowed.unit_id
    )
    SELECT o.id::text AS id, o.finish_time::date::text AS date,
           o.pay_amount::text AS amount, count(*) OVER ()::int AS total,
           jsonb_agg(jsonb_build_object(
             'categoryId', c.id::text,
             'name', CASE WHEN s.status = 'A' THEN nullif(btrim(s.name, ' >*'), '') END
           ) ORDER BY l.id) AS items
    FROM company_catalog.work_order o
    JOIN company_catalog.order_service l ON l.order_id = o.id
    JOIN company_catalog.service s ON s.id = l.service_id
    JOIN public_categories c ON c.id = s.category_id
    WHERE o.status = 'completed' AND o.finish_time IS NOT NULL
      -- The original, visibility-checked Neon snapshot predates this column.
      AND coalesce((to_jsonb(o)->'app_visible') = 'true'::jsonb, true)
      AND (${!ids}::boolean OR o.id = ANY(${ids ?? []}::bigint[]))
    GROUP BY o.id
    HAVING ${!trade}::boolean OR bool_or(
      c.id = ${trade?.sourceId ?? null}::bigint AND c.business_unit_id = ${trade?.unitId ?? null}::bigint
    )
    ORDER BY o.finish_time DESC, o.id DESC
    LIMIT ${pageSize} OFFSET ${offset}
  ` as OrderRow[];

  const orders: CompanyWorkOrder[] = rows.map((row) => {
    const feature = featuredOrders.find((order) => order.id === row.id);
    const categoryId = trade?.sourceId ?? row.items[0].categoryId;
    const category = projectLabel(byId.get(categoryId)!);
    const services = [...new Set(row.items.flatMap((item) =>
      item.name ? [item.name.replace(/\s+/g, ' ').trim()] : []
    ))];
    const first = row.items.find((item) => item.categoryId === categoryId && item.name);
    const title = first?.name?.replace(/\s+/g, ' ').trim() || category;
    const others = services.filter((name) => name !== title);
    return {
      id: `company-${row.id}`,
      title: feature?.title ?? title,
      description: feature?.description ?? others.slice(0, 2).join(' · '),
      location: feature ? { city: feature.city, state: feature.state } : null,
      category,
      completedDate: dateFormat.format(new Date(`${row.date}T00:00:00Z`)),
      recordedAmount: Number(row.amount) > 0 ? Number(row.amount) : null,
      services,
      photos: projectPhotos(row.id, row.date),
    };
  });
  const total = rows[0]?.total ?? 0;
  return { orders, total, start: offset + 1, hasNext: offset + orders.length < total };
}

export function getTradeProjects({ page, ...trade }: { unitId: string; sourceId: string; page: number }) {
  return loadOrders({ page, trade });
}

export function getCompanyWorkOrders(page: number) {
  return loadOrders({ page });
}

export async function getCompanyWorkOrder(id: string) {
  if (!/^company-[1-9][0-9]{0,17}$/.test(id)) return undefined;
  const { orders } = await loadOrders({ page: 1, ids: [id.slice('company-'.length)] });
  return orders[0];
}

export async function getFeaturedCompanyWorkOrders(): Promise<CompanyWorkOrder[]> {
  try {
    const { orders } = await loadOrders({ page: 1, ids: featuredOrders.map((order) => order.id) });
    return orders;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === '42P01' || code === '3F000') return [];
    throw error;
  }
}
