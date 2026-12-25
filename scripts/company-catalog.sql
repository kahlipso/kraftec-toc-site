CREATE SCHEMA IF NOT EXISTS company_catalog;

CREATE TABLE IF NOT EXISTS company_catalog.service_category (
  id bigint PRIMARY KEY,
  name text NOT NULL,
  business_unit_id bigint,
  sort_id integer
);

CREATE TABLE IF NOT EXISTS company_catalog.service (
  id bigint PRIMARY KEY,
  category_id bigint NOT NULL REFERENCES company_catalog.service_category(id),
  name text NOT NULL,
  code text,
  status text,
  partner_price numeric,
  partner_price_material numeric,
  partner_price_labor numeric,
  kraftec_price numeric,
  kraftec_price_material numeric,
  kraftec_price_labor numeric,
  custom_price numeric,
  custom_price_material numeric,
  custom_price_labor numeric
);
CREATE INDEX IF NOT EXISTS company_service_category_idx ON company_catalog.service(category_id);

CREATE TABLE IF NOT EXISTS company_catalog.work_order (
  id bigint PRIMARY KEY,
  status text,
  pay_status text,
  finish_time timestamp,
  is_recall text,
  pay_amount numeric
);

ALTER TABLE company_catalog.work_order
  ADD COLUMN IF NOT EXISTS app_visible boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS company_catalog.order_service (
  id bigint PRIMARY KEY,
  order_id bigint,
  service_id bigint,
  quantity numeric,
  recall_service text,
  partner_price numeric,
  partner_price_material numeric,
  partner_price_labor numeric,
  kraftec_price numeric,
  kraftec_price_material numeric,
  kraftec_price_labor numeric,
  custom_price numeric,
  custom_price_material numeric,
  custom_price_labor numeric
);

-- Mappings are website editorial data and survive snapshot refreshes.
CREATE TABLE IF NOT EXISTS company_catalog.category_trade (
  category_id bigint PRIMARY KEY,
  trade_slug text NOT NULL
);

INSERT INTO company_catalog.category_trade (category_id, trade_slug)
VALUES (15, 'hvac')
ON CONFLICT DO NOTHING;

-- Draft ranges keep each candidate price field separate. Quantity one avoids
-- mixing unit and extended prices while the source semantics are reviewed.
CREATE OR REPLACE VIEW company_catalog.draft_line_price_range AS
WITH order_prices AS (
  SELECT l.order_id, s.id AS service_id, s.category_id, m.trade_slug,
         price.source, avg(price.amount) AS amount
  FROM company_catalog.order_service l
  JOIN company_catalog.work_order o ON o.id = l.order_id
  JOIN company_catalog.service s ON s.id = l.service_id
  LEFT JOIN company_catalog.category_trade m ON m.category_id = s.category_id
  CROSS JOIN LATERAL (VALUES ('kraftec_price', l.kraftec_price),
                             ('partner_price', l.partner_price),
                             ('custom_price', l.custom_price)) price(source, amount)
  WHERE o.status = 'completed' AND l.quantity = 1 AND price.amount > 0
    AND upper(coalesce(o.is_recall, '')) IN ('', 'N', 'NO', '0', 'FALSE')
    AND upper(coalesce(l.recall_service, '')) IN ('', 'N', 'NO', '0', 'FALSE')
  GROUP BY l.order_id, s.id, s.category_id, m.trade_slug, price.source
)
SELECT service_id, category_id, trade_slug, source, count(*) AS sample_orders,
       round(percentile_cont(0.25) WITHIN GROUP (ORDER BY amount)::numeric, 2) AS low,
       round(percentile_cont(0.50) WITHIN GROUP (ORDER BY amount)::numeric, 2) AS median,
       round(percentile_cont(0.75) WITHIN GROUP (ORDER BY amount)::numeric, 2) AS high
FROM order_prices
GROUP BY service_id, category_id, trade_slug, source;
