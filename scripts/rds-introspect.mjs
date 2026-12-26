// Read-only RDS diagnostics and schema inspection. Never prints customer rows.
// Run: node --env-file=.env.local scripts/rds-introspect.mjs --login-only
// Omit --login-only to also list tables and columns after a successful login.
import { lookup } from 'node:dns/promises';
import net from 'node:net';
import pg from 'pg';

const TIMEOUT_MS = 15_000;

function checkTcp(host, port) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const finish = (error) => {
      socket.destroy();
      if (error) reject(error);
      else resolve();
    };
    socket.setTimeout(TIMEOUT_MS);
    socket.once('connect', () => finish());
    socket.once('error', finish);
    socket.once('timeout', () => finish(Object.assign(
      new Error('Database port did not respond within 15 seconds.'),
      { code: 'ETIMEDOUT' },
    )));
  });
}

async function main() {
  let stage = 'configuration';
  let client;
  try {
    const missing = ['RDS_HOST', 'RDS_USER', 'RDS_PASSWORD', 'RDS_DATABASE']
      .filter((name) => !process.env[name]);
    if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
    const host = process.env.RDS_HOST.trim();
    const port = Number(process.env.RDS_PORT ?? 5432);
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('RDS_HOST must be set and RDS_PORT must be an integer from 1 to 65535.');
    }
    console.log('Configuration loaded. Credentials are not logged.');

    stage = 'DNS';
    await lookup(host);
    console.log('DNS: endpoint resolved.');

    stage = 'TCP';
    await checkTcp(host, port);
    console.log(`TCP: port ${port} is reachable.`);

    stage = 'PostgreSQL TLS/login';
    client = new pg.Client({
      host,
      port,
      user: process.env.RDS_USER,
      password: process.env.RDS_PASSWORD,
      database: process.env.RDS_DATABASE,
      // Preserve the existing TLS configuration; use the supplied CA when set.
      ssl: process.env.RDS_CA_CERT
        ? { ca: process.env.RDS_CA_CERT }
        : { rejectUnauthorized: false },
      options: '-c default_transaction_read_only=on -c statement_timeout=10000',
      connectionTimeoutMillis: TIMEOUT_MS,
      query_timeout: 10_000,
    });
    await client.connect();
    console.log('PostgreSQL: login succeeded.');

    stage = 'read-only query';
    await client.query('SELECT 1');
    console.log('Read-only test query succeeded.');
    if (process.argv.includes('--login-only')) return;

    stage = 'schema inspection';
    const { rows } = await client.query(`
      SELECT c.table_schema, c.table_name, c.column_name, c.data_type, c.is_nullable
      FROM information_schema.columns c
      JOIN information_schema.tables t
        ON t.table_schema = c.table_schema AND t.table_name = c.table_name
      WHERE c.table_schema NOT IN ('pg_catalog', 'information_schema')
        AND t.table_type = 'BASE TABLE'
      ORDER BY c.table_schema, c.table_name, c.ordinal_position
    `);
    console.table(rows);
  } catch (error) {
    // Server errors may contain identifiers; keep login diagnostics credential-free.
    const detail = stage === 'configuration' ? error.message : (error.code ?? 'connection/query timeout or failure');
    console.error(`${stage} failed: ${detail}`);
    if (stage === 'TCP') {
      console.error('The database port is unreachable; password authentication has not started.');
      console.error('Check the RDS security group, network routing, and any required VPN.');
    }
    process.exitCode = 1;
  } finally {
    if (client) await client.end().catch(() => {});
  }
}

await main();
