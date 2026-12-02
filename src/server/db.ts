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

export interface QueryablePool {
  query: <T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[]
  ) => Promise<QueryResult<T>>;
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
 * Resolves TLS/SSL configuration for Neon PostgreSQL and local PostgreSQL environments.
 * - `sslmode=disable` or `PGSSLMODE=disable` -> `false`
 * - `sslmode=no-verify` or `DATABASE_SSL_REJECT_UNAUTHORIZED=false` -> `{ rejectUnauthorized: false }`
 * - Neon hosts (`*.neon.tech`), `sslmode=require|verify-ca|verify-full`, or production -> `{ rejectUnauthorized: true }`
 */
export function resolveDatabaseSslConfig(connectionString: string): false | DatabaseSslOption {
  const envSslMode = process.env.PGSSLMODE?.trim().toLowerCase();
  const rejectOverride = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED?.trim().toLowerCase();

  let urlSslMode = '';
  let hostname = '';

  try {
    const parsed = new URL(connectionString);
    hostname = parsed.hostname.toLowerCase();
    urlSslMode = (parsed.searchParams.get('sslmode') || '').trim().toLowerCase();
  } catch {
    // Fallback detection if connectionString is non-standard
    const match = connectionString.match(/sslmode=([a-z-]+)/i);
    if (match?.[1]) {
      urlSslMode = match[1].toLowerCase();
    }
    if (connectionString.toLowerCase().includes('neon.tech')) {
      hostname = 'neon.tech';
    }
  }

  const effectiveMode = urlSslMode || envSslMode;

  if (effectiveMode === 'disable') {
    return false;
  }

  if (effectiveMode === 'no-verify' || rejectOverride === 'false') {
    return { rejectUnauthorized: false };
  }

  const isNeonHost = hostname.endsWith('.neon.tech') || hostname === 'neon.tech';
  const requiresSsl =
    isNeonHost ||
    effectiveMode === 'require' ||
    effectiveMode === 'verify-ca' ||
    effectiveMode === 'verify-full' ||
    effectiveMode === 'prefer' ||
    process.env.NODE_ENV === 'production';

  if (requiresSsl) {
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
