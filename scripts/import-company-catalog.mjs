import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

const priceColumns = ['partner_price', 'kraftec_price', 'custom_price']
  .flatMap((name) => [name, `${name}_material`, `${name}_labor`]);

const tables = [
  ['service_category', 'service_category', ['id', 'name', 'business_unit_id', 'sort_id']],
  ['service', 'service', ['id', 'category_id', 'name', 'code', 'status', ...priceColumns]],
  ['order', 'work_order', ['id', 'status', 'pay_status', 'finish_time', 'is_recall', 'pay_amount', 'app_visible']],
  ['order_service', 'order_service', ['id', 'order_id', 'service_id', 'quantity', 'recall_service', ...priceColumns]],
];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let position = 0;
  // Match a whole field, including quoted commas, escaped quotes and newlines.
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|$)/gy;
  while (position < text.length) {
    const match = field.exec(text);
    if (!match || field.lastIndex === position) throw new Error('Malformed CSV');
    position = field.lastIndex;
    row.push(match[1]?.replaceAll('""', '"') ?? (match[2] || null));
    if (match[3] !== ',') {
      rows.push(row);
      row = [];
    }
  }
  if (row.length) throw new Error('Incomplete CSV record');
  return rows;
}

async function prepare(folder) {
  const manifest = JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8'));
  return Promise.all(tables.map(async ([file, target, columns]) => {
    const [header, ...records] = parseCsv((await readFile(join(folder, file + '.csv'), 'utf8')).replace(/^\uFEFF/, ''));
    const indexes = columns.map((column) => header?.indexOf(column) ?? -1);
    if (indexes.includes(-1) || records.some((row) => row.length !== header.length)) {
      throw new Error(`Unexpected columns in ${file}.csv`);
    }
    if (!records.length || manifest.files.find((entry) => entry.file === file + '.csv')?.rows !== records.length) {
      throw new Error(`Row count does not match manifest for ${file}.csv`);
    }
    const rows = records.map((record) => Object.fromEntries(columns.map((column, i) => {
      const value = record[indexes[i]];
      if (column === 'app_visible') return [column, value === '1'];
      return [column, column === 'finish_time' && value?.startsWith('0000-00-00') ? null : value];
    })));
    if (new Set(rows.map((row) => row.id)).size !== rows.length || rows.some((row) => !/^\d+$/.test(row.id ?? ''))) {
      throw new Error(`Missing or duplicate IDs in ${file}.csv`);
    }
    return { target, columns, rows };
  }));
}

async function main() {
  const [folder, mode = '--check'] = process.argv.slice(2);
  if (!folder || !['--check', '--apply'].includes(mode)) {
    throw new Error('Usage: node scripts/import-company-catalog.mjs <export folder> [--check|--apply]');
  }
  const data = await prepare(folder);
  const categories = new Set(data[0].rows.map((row) => row.id));
  if (data[1].rows.some((row) => !categories.has(row.category_id))) {
    throw new Error('Service category references are incomplete');
  }
  console.table(data.map(({ target, rows }) => ({ table: target, rows: rows.length })));
  if (mode === '--check') return;

  const connectionString = process.env.CATALOG_IMPORT_DATABASE_URL;
  if (!connectionString) throw new Error('Set CATALOG_IMPORT_DATABASE_URL to the intended staging database');
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(88213716)');
    await client.query(await readFile(new URL('./company-catalog.sql', import.meta.url), 'utf8'));
    for (const { target } of [...data].reverse()) {
      await client.query(`DELETE FROM company_catalog.${target}`);
    }
    for (const { target, columns, rows } of data) {
      const fields = columns.join(', ');
      for (let start = 0; start < rows.length; start += 500) {
        await client.query(
          `INSERT INTO company_catalog.${target} (${fields})
           SELECT ${fields} FROM jsonb_populate_recordset(NULL::company_catalog.${target}, $1::jsonb)`,
          [JSON.stringify(rows.slice(start, start + 500))],
        );
      }
      const count = await client.query(`SELECT count(*) FROM company_catalog.${target}`);
      if (Number(count.rows[0].count) !== rows.length) throw new Error(`Row count mismatch for ${target}`);
    }
    await client.query('COMMIT');
    console.log('Catalog snapshot committed.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error.code ? `Import failed (${error.code})` : error.message);
  process.exitCode = 1;
});
