import mysql, { type Pool, type PoolConnection, type RowDataPacket } from 'mysql2/promise';
import aws from 'aws-ssl-profiles';
import type { Observation } from '../lib/quote-analysis';
import type { CatalogRow, Candidate } from './matching';

const globalPools = globalThis as typeof globalThis & { priceCheckPool?: Pool };

function pool() {
  const { RDS_HOST, RDS_PORT, RDS_USER, RDS_PASSWORD, RDS_CA_CERT } = process.env;
  if (!RDS_HOST || !RDS_USER || !RDS_PASSWORD) throw new Error('Missing Price Check database settings');
  return globalPools.priceCheckPool ??= mysql.createPool({
    host: RDS_HOST, port: Number(RDS_PORT || 3306), user: RDS_USER, password: RDS_PASSWORD,
    ssl: { ca: RDS_CA_CERT || aws.ca, rejectUnauthorized: true, verifyIdentity: true },
    connectTimeout: 8000, connectionLimit: 4, queueLimit: 20, idleTimeout: 10000, maxIdle: 2,
    supportBigNumbers: true, bigNumberStrings: true, dateStrings: true,
  });
}

// The shared pg helper targets a different protocol. Pin the MySQL schema
// explicitly when multiple schemas are visible. Never guess between tenants.
export async function readRds<T>(read: (connection: PoolConnection) => Promise<T>) {
  const db = await pool().getConnection();
  try {
    const [schemas] = await db.execute<RowDataPacket[]>(`
      SELECT table_schema AS dbName FROM information_schema.tables
      WHERE table_name IN ('order','order_service','service','service_category','business_unit','house')
      GROUP BY table_schema HAVING count(*) = 6
    `);
    const configured = process.env.PRICE_CHECK_RDS_DATABASE;
    const schema = configured ?? (schemas.length === 1 ? schemas[0].dbName : process.env.RDS_DATABASE);
    if (!schema || !schemas.some(row => row.dbName === schema)) throw new Error('Unknown Price Check schema');
    await db.query('USE ??', [schema]);
    await db.query('START TRANSACTION READ ONLY');
    const result = await read(db);
    await db.rollback();
    db.release();
    return result;
  } catch (error) {
    db.destroy();
    throw error;
  }
}

export async function catalogRows(db: PoolConnection, unitId: string, categories: string[]) {
  const [rows] = await db.execute<RowDataPacket[]>({
    sql: `
      SELECT CAST(c.id AS CHAR) AS categoryId, s.name, JSON_ARRAYAGG(CAST(s.id AS CHAR)) AS ids
      FROM business_unit b
      JOIN service_category c ON c.business_unit_id = b.id
      JOIN service s ON s.category_id = c.id
      LEFT JOIN (
        SELECT l.service_id, count(DISTINCT l.order_id) AS jobs
        FROM order_service l JOIN \`order\` o ON o.id = l.order_id
        WHERE o.status = 'completed' AND o.app_visible = 1 AND o.cancel_status = 'A'
          AND o.is_recall = 'N' AND l.recall_service = 'N' AND l.kraftec_price > 0
          AND l.service_id > 0 AND l.quantity > 0
        GROUP BY l.service_id
      ) usage_counts ON usage_counts.service_id = s.id
      WHERE b.id = ? AND c.id IN (${categories.map(() => '?').join(',')})
        AND s.status = 'A' AND trim(s.name) <> ''
      GROUP BY c.id, s.name
      ORDER BY sum(coalesce(usage_counts.jobs, 0)) DESC, min(s.id)
    `, timeout: 8000,
  }, [unitId, ...categories]);
  return rows as CatalogRow[];
}

// These older rows have no service FK. Allow only reviewed, fully qualified
// historical labels for the exact active service. Exclude emergency inspections.
function legacyNames(service: Candidate) {
  if (service.categoryId === '25' && service.name.toLowerCase() === 'performance operation inspection') {
    return ['HVAC | Inspection | HVAC Inspection', 'HVAC - Inspection - HVAC Inspection'];
  }
  if (service.categoryId === '15' && service.name.toLowerCase() === 'condensing coils cleaning with chemicals') {
    return ['HVAC | HVAC | HVAC Coil Cleaning Condenser (Chemically Clean)'];
  }
  return [];
}

export async function historyRows(db: PoolConnection, selected: Candidate[], months: number, state = '') {
  if (!selected.length) return [];
  const ids = selected.flatMap(c => c.ids);
  const legacy = selected.flatMap(c => legacyNames(c).map(name => ({ id: c.ids[0], name })));
  // Match the original line label as well as the FK to guard against reused
  // service IDs. For flat fees, even included parts can be booked as labor.
  // Require the recorded allocation to agree with the catalog scope flags.
  const [rows] = await db.execute<RowDataPacket[]>({
    sql: `
      WITH eligible AS (
        SELECT o.id, o.finish_time, o.house_id
        FROM \`order\` o JOIN order_service a ON a.order_id = o.id
        WHERE o.status = 'completed' AND o.cancel_status = 'A' AND o.app_visible = 1
          AND o.finish_time BETWEEN date_sub(now(), INTERVAL ? MONTH) AND now()
          AND o.is_recall = 'N'
        GROUP BY o.id, o.pay_amount
        HAVING min(coalesce(a.quantity, 0)) > 0 AND min(coalesce(a.kraftec_price, -1)) >= 0
          AND sum(a.quantity * a.kraftec_price) = o.pay_amount
          AND max(lower(a.service_name) REGEXP 'discount|(^|[^a-z])tax([^a-z]|$)|coupon|surcharge|bundle|package|credit') = 0
      )
      SELECT CAST(o.id AS CHAR) AS orderId, CAST(s.id AS CHAR) AS serviceId,
             date(o.finish_time) AS date, CAST(l.kraftec_price * 100 AS DOUBLE) AS unitPrice,
             IF(h.state = ? AND ? <> '', 1, 0) AS inState,
             CASE WHEN l.kraftec_price_material = 0 THEN 'labor'
                  WHEN l.kraftec_price_labor = 0 THEN 'material' ELSE 'both' END AS split
      FROM eligible o JOIN order_service l ON l.order_id = o.id
      LEFT JOIN house h ON h.id = o.house_id
      LEFT JOIN JSON_TABLE(?, '$[*]' COLUMNS (
        id BIGINT PATH '$.id', name VARCHAR(150) PATH '$.name'
      )) old ON l.service_id = 0 AND CAST(l.service_name AS BINARY) = CAST(old.name AS BINARY)
      JOIN service s ON s.id = coalesce(old.id, l.service_id)
      WHERE s.id IN (${ids.map(() => '?').join(',')}) AND s.status = 'A'
        AND (old.id IS NOT NULL OR trim(l.service_name) = trim(s.name))
        AND l.recall_service = 'N' AND l.kraftec_price > 0
        AND l.kraftec_price_material >= 0 AND l.kraftec_price_labor >= 0
        AND l.kraftec_price_labor + l.kraftec_price_material = l.kraftec_price
        AND (l.kraftec_price_material > 0) = (s.kraftec_price_material > 0)
        AND (l.kraftec_price_labor > 0) = (s.kraftec_price_labor > 0)
    `, timeout: 10000,
  }, [months, state, state, JSON.stringify(legacy), ...ids]);
  return rows as Observation[];
}
