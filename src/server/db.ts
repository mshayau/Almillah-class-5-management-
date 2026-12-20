import { Pool } from 'pg';
import type { PoolConfig, QueryResult, QueryResultRow } from 'pg';

export interface DatabaseSslOption {
  rejectUnauthorized: boolean;
}

export interface DatabaseHealthResult {
  status: 'healthy' | 'unconfigured' | 'unavailable';
  configured: boolean;
  connected: boolean;
  sslEnabled: boolean;
  latencyMs?: number;
  serverTime?: string;
  message: string;
  timestamp: string;
}

export interface QueryableClient {
  query: <T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[]
  ) => Promise<QueryResult<T>>;
  release: (err?: Error | boolean) => void;
}

export interface QueryablePool {
  query: <T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[]
  ) => Promise<QueryResult<T>>;
  connect?: () => Promise<QueryableClient>;
  end: () => Promise<void>;
  on?: (event: 'error', listener: (err: Error) => void) => unknown;
}

let activePool: QueryablePool | null = null;
let poolInitializing = false;

/**
 * Redacts connection URIs, passwords, and credentials from database error strings
 * so sensitive connection details never leak into logs or HTTP responses.
 */
export function sanitizeDbErrorMessage(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : 'Database connection error.';

  return raw
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]')
    .replace(/password=[^\s&'"]+/gi, 'password=[REDACTED]')
    .trim();
}

/**
 * Detects Render PostgreSQL internal service hostnames (e.g. `dpg-xxxxxxxxxxxxxxxxxxxx-a`),
 * which communicate over Render's private regional network without TLS by default.
 */
export function isRenderInternalHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  return /^dpg-[a-z0-9-]+-a$/i.test(clean);
}

/**
 * Detects Render PostgreSQL external public hostnames (e.g. `*.oregon-postgres.render.com`),
 * which require TLS.
 */
export function isRenderExternalHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  return clean.endsWith('.render.com');
}

/**
 * Detects Neon PostgreSQL hostnames (e.g. `ep-cool-forest-123456-pooler.us-east-2.aws.neon.tech`),
 * which always require TLS/SSL.
 */
export function isNeonHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  return clean === 'neon.tech' || clean.endsWith('.neon.tech');
}

/**
 * Resolves TLS/SSL configuration for Neon, Render PostgreSQL (Internal & External), and other PostgreSQL hosts.
 * - `sslmode=disable`, `ssl=false`, or `PGSSLMODE=disable` -> `false`
 * - `sslmode=verify-ca|verify-full` or `DATABASE_SSL_REJECT_UNAUTHORIZED=true` -> `{ rejectUnauthorized: true }`
 * - `sslmode=no-verify` or `DATABASE_SSL_REJECT_UNAUTHORIZED=false` -> `{ rejectUnauthorized: false }`
 * - Neon hosts (`*.neon.tech`) -> `{ rejectUnauthorized: true }`
 * - Render Internal Database URL (`dpg-...-a`) without explicit SSL flags -> `false` (private VPC network)
 * - Render External Database URL (`*.render.com`) -> `{ rejectUnauthorized: false }` unless strict CA verification is requested
 * - Localhost (`localhost`, `127.0.0.1`, `::1`) without explicit SSL flags -> `false`
 * - Other remote hosts with `sslmode=require|prefer`, `ssl=true`, or `NODE_ENV=production` -> `{ rejectUnauthorized: true }`
 */
export function resolveDatabaseSslConfig(connectionString: string): false | DatabaseSslOption {
  const envSslMode = process.env.PGSSLMODE?.trim().toLowerCase() || '';
  const rejectOverride = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED?.trim().toLowerCase() || '';

  let urlSslMode = '';
  let urlSslFlag = '';
  let hostname = '';

  try {
    const parsed = new URL(connectionString);
    hostname = parsed.hostname.toLowerCase();
    urlSslMode = (parsed.searchParams.get('sslmode') || '').trim().toLowerCase();
    urlSslFlag = (parsed.searchParams.get('ssl') || '').trim().toLowerCase();
  } catch {
    const modeMatch = connectionString.match(/sslmode=([a-z-]+)/i);
    if (modeMatch?.[1]) {
      urlSslMode = modeMatch[1].toLowerCase();
    }
    const sslMatch = connectionString.match(/(?:^|[?&])ssl=(true|false)/i);
    if (sslMatch?.[1]) {
      urlSslFlag = sslMatch[1].toLowerCase();
    }
  }

  const effectiveMode = urlSslMode || envSslMode;

  if (effectiveMode === 'disable' || urlSslFlag === 'false') {
    return false;
  }

  if (
    effectiveMode === 'verify-ca' ||
    effectiveMode === 'verify-full' ||
    rejectOverride === 'true'
  ) {
    return { rejectUnauthorized: true };
  }

  if (effectiveMode === 'no-verify' || rejectOverride === 'false') {
    return { rejectUnauthorized: false };
  }

  const isNeonHost = isNeonHostname(hostname);
  const isRenderInternal = isRenderInternalHostname(hostname);
  const isRenderExternal = isRenderExternalHostname(hostname);
  const isLocalHost =
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';

  if (isNeonHost) {
    return { rejectUnauthorized: true };
  }

  if (effectiveMode === 'require' || effectiveMode === 'prefer' || urlSslFlag === 'true') {
    return isRenderExternal ? { rejectUnauthorized: false } : { rejectUnauthorized: true };
  }

  if (isRenderInternal || isLocalHost) {
    return false;
  }

  if (isRenderExternal) {
    return { rejectUnauthorized: false };
  }

  if (process.env.NODE_ENV === 'production') {
    return { rejectUnauthorized: true };
  }

  return false;
}

export function buildPoolConfig(connectionString: string): PoolConfig {
  const ssl = resolveDatabaseSslConfig(connectionString);
  const maxConnections = Number.parseInt(process.env.PGPOOL_MAX || '10', 10);

  return {
    connectionString,
    ssl,
    max: Number.isFinite(maxConnections) && maxConnections > 0 ? maxConnections : 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    allowExitOnIdle: true
  };
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * Returns a shared server-side PostgreSQL connection pool, lazily initialized
 * from `process.env.DATABASE_URL`. Throws a clear error if `DATABASE_URL` is missing.
 */
export function getDbPool(): QueryablePool {
  if (activePool) {
    return activePool;
  }

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      'Database configuration error: DATABASE_URL environment variable is not configured.'
    );
  }

  if (poolInitializing) {
    throw new Error('Database pool is currently initializing.');
  }

  poolInitializing = true;
  try {
    const pool = new Pool(buildPoolConfig(connectionString));
    pool.on('error', (err) => {
      console.error('[Al-Millah DB Pool Error]', sanitizeDbErrorMessage(err));
    });
    activePool = pool;
    return pool;
  } finally {
    poolInitializing = false;
  }
}

/**
 * Executes a parameterized PostgreSQL query using the shared server pool.
 */
export async function queryDb<T extends QueryResultRow = QueryResultRow>(
  sqlText: string,
  params: readonly unknown[] = []
): Promise<QueryResult<T>> {
  const pool = getDbPool();
  return pool.query<T>(sqlText, params);
}

/**
 * Performs a safe, read-only database connectivity check suitable for `/api/health/db`.
 * Never returns connection strings, credentials, or stack traces.
 */
export async function checkDatabaseHealth(
  poolOverride?: QueryablePool
): Promise<DatabaseHealthResult> {
  const timestamp = new Date().toISOString();
  const connectionString = process.env.DATABASE_URL?.trim() || '';

  if (!poolOverride && !connectionString) {
    return {
      status: 'unconfigured',
      configured: false,
      connected: false,
      sslEnabled: false,
      message: 'PostgreSQL is not configured yet (DATABASE_URL is unset).',
      timestamp
    };
  }

  const sslEnabled = connectionString ? Boolean(resolveDatabaseSslConfig(connectionString)) : true;
  const startedAt = Date.now();

  try {
    const pool = poolOverride || getDbPool();
    const result = await pool.query<{ ok: number; server_time: Date | string }>(
      'SELECT 1 AS ok, NOW() AS server_time'
    );
    const latencyMs = Date.now() - startedAt;
    const rawTime = result.rows?.[0]?.server_time;
    const serverTime =
      rawTime instanceof Date ? rawTime.toISOString() : rawTime ? String(rawTime) : undefined;

    return {
      status: 'healthy',
      configured: true,
      connected: true,
      sslEnabled,
      latencyMs,
      serverTime,
      message: 'PostgreSQL connection pool is healthy.',
      timestamp
    };
  } catch (err) {
    console.error('[Al-Millah DB Health Check Error]', sanitizeDbErrorMessage(err));
    return {
      status: 'unavailable',
      configured: true,
      connected: false,
      sslEnabled,
      latencyMs: Date.now() - startedAt,
      message: 'Unable to reach PostgreSQL database.',
      timestamp
    };
  }
}

/**
 * Gracefully drains and closes the active PostgreSQL connection pool.
 */
export async function closeDbPool(): Promise<void> {
  if (!activePool) {
    return;
  }

  const poolToClose = activePool;
  activePool = null;

  try {
    await poolToClose.end();
  } catch (err) {
    console.error('[Al-Millah DB Shutdown Error]', sanitizeDbErrorMessage(err));
  }
}

/**
 * Allows automated tests to inject or reset a mock pool without requiring a live database.
 */
export function setDbPoolForTesting(pool: QueryablePool | null): void {
  activePool = pool;
}
