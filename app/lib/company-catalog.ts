import 'server-only';

import { getSql } from './db';

type Category = { id: string; name: string; trade_slug: string | null };
type Service = { id: string; name: string; kraftec_price: string | null };

export const catalogPageSize = 30;

export async function getCompanyCatalog(categoryId?: string, page = 1) {
  try {
    const sql = getSql();
    const categories = await sql`
      SELECT c.id::text, c.name, m.trade_slug
      FROM company_catalog.service_category c
      JOIN company_catalog.category_trade m ON m.category_id = c.id
      WHERE EXISTS (
        SELECT 1 FROM company_catalog.service s WHERE s.category_id = c.id AND s.status = 'A'
      )
      ORDER BY c.name, c.id
    ` as Category[];
    const selected = categories.find((category) => category.id === categoryId) ?? categories[0];
    if (!selected) return { categories, services: [], selected, hasNext: false };

    const rows = await sql`
      SELECT id::text, name, kraftec_price::text
      FROM company_catalog.service
      WHERE category_id = ${selected.id}::bigint AND status = 'A'
      ORDER BY name, id
      LIMIT ${catalogPageSize + 1} OFFSET ${(page - 1) * catalogPageSize}
    ` as Service[];
    return { categories, selected, services: rows.slice(0, catalogPageSize), hasNext: rows.length > catalogPageSize };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === '42P01' || code === '3F000') return null;
    throw error;
  }
}

const featuredServices = [
  { categoryId: 30, name: 'replace outdoor dual capacitor inlcuding capacitor', title: 'Outdoor dual capacitor replacement' },
  { categoryId: 15, name: 'condensing coils cleaning with chemicals', title: 'Condenser coil cleaning with chemicals' },
  { categoryId: 17, name: 'drain line flush & test', title: 'Drain line flush and test' },
  { categoryId: 17, name: 'drain line cleaning/flush', title: 'Drain line cleaning and flush' },
  { categoryId: 17, name: 'unclog & clear primary drain line', title: 'Unclog and clear primary drain line' },
  { categoryId: 17, name: 'empty out secondary safety catch pan', title: 'Empty secondary drain pan' },
];

type FeaturedPrice = {
  position: number;
  catalog_low: string;
  catalog_high: string;
  recorded_low: string | null;
  recorded_high: string | null;
};

export async function getFeaturedServicePrices() {
  try {
    const sql = getSql();
    const rows = await sql`
      WITH featured AS (
        SELECT * FROM jsonb_to_recordset(${JSON.stringify(featuredServices.map((service, position) => ({
          position, category_id: service.categoryId, name: service.name,
        })))}::jsonb) AS feature(position integer, category_id bigint, name text)
      ), matching_services AS (
        SELECT f.position, s.id, s.status, s.kraftec_price
        FROM featured f
        JOIN company_catalog.service s ON s.category_id = f.category_id
          AND lower(btrim(regexp_replace(regexp_replace(s.name, '[>*]+$', '', 'g'),
                                          '[[:space:]]+', ' ', 'g'))) = f.name
      ), catalog AS (
        SELECT position, min(kraftec_price) AS low, max(kraftec_price) AS high
        FROM matching_services
        WHERE status = 'A' AND kraftec_price > 0
        GROUP BY position
      ), order_prices AS (
        SELECT s.position, l.order_id, avg(l.kraftec_price) AS amount
        FROM matching_services s
        JOIN company_catalog.order_service l ON l.service_id = s.id
        JOIN company_catalog.work_order o ON o.id = l.order_id
        WHERE o.status = 'completed' AND l.quantity = 1 AND l.kraftec_price > 0
          AND upper(coalesce(o.is_recall, '')) IN ('', 'N', 'NO', '0', 'FALSE')
          AND upper(coalesce(l.recall_service, '')) IN ('', 'N', 'NO', '0', 'FALSE')
        GROUP BY s.position, l.order_id
      ), history AS (
        SELECT position, min(amount) AS low, max(amount) AS high
        FROM order_prices GROUP BY position
      )
      SELECT c.position, c.low::text AS catalog_low, c.high::text AS catalog_high,
             round(h.low, 2)::text AS recorded_low, round(h.high, 2)::text AS recorded_high
      FROM catalog c LEFT JOIN history h USING (position)
      ORDER BY c.position
    ` as FeaturedPrice[];

    return rows.map((row) => ({ ...row, title: featuredServices[row.position].title }));
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code !== '42P01' && code !== '3F000') console.error('Could not load featured service prices.');
    return [];
  }
}
