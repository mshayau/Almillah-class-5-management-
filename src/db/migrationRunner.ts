import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getDbPool,
  isDatabaseConfigured,
  QueryableClient,
  QueryablePool,
  sanitizeDbErrorMessage
} from '../server/db';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

const MIGRATION_ADVISORY_LOCK_ID = 84202602;

export interface MigrationDefinition {
  version: string;
  name: string;
  relativePath: string;
  description: string;
}

export interface LoadedMigration extends MigrationDefinition {
  absolutePath: string;
  sql: string;
  checksum: string;
  nonTransactionalStatements: string[];
  transactionalStatements: string[];
}

export interface AppliedMigrationRecord {
  version: string;
  filename: string;
  checksum: string;
  execution_time_ms: number;
  applied_at: string;
}

export interface MigrationStatusItem {
  version: string;
  name: string;
  relativePath: string;
  description: string;
  status: 'applied' | 'pending';
  checksum: string;
  appliedAt?: string;
  executionTimeMs?: number;
  checksumMatches?: boolean;
  nonTransactionalStatements: number;
  transactionalStatements: number;
}

export interface MigrationStatusReport {
  configured: boolean;
  trackingTableExists: boolean;
  totalDefined: number;
  appliedCount: number;
  pendingCount: number;
  items: MigrationStatusItem[];
}

export interface MigrationStepOutcome {
  version: string;
  relativePath: string;
  status: 'applied' | 'skipped' | 'planned';
  nonTransactionalExecuted: number;
  transactionalExecuted: number;
  durationMs: number;
  message: string;
}

export interface MigrationRunResult {
  success: boolean;
  dryRun: boolean;
  applied: string[];
  skipped: string[];
  planned: string[];
  outcomes: MigrationStepOutcome[];
  error?: string;
}

export interface RunMigrationsOptions {
  pool?: QueryablePool;
  migrations?: MigrationDefinition[];
  dryRun?: boolean;
  logger?: (line: string) => void;
  sqlOverrides?: Record<string, string>;
}

/**
 * Canonical ordered migrations for Al-Millah Academy Render PostgreSQL (`almillah_academy`).
 * Dependency order:
 *   1. schema.sql (base tables, ENUMs, uuid-ossp extension, aggregation view)
 *   2. src/db/schemaExtensions.sql (extends students, adds users, sessions, targets, practice attempts)
 *   3. src/db/migrations/003_render_reconciliation.sql (additive UI/schema reconciliation, classes, exams)
 */
export const MIGRATION_DEFINITIONS: readonly MigrationDefinition[] = [
  {
    version: '001_initial_schema',
    name: 'Initial Core Relational Schema',
    relativePath: 'schema.sql',
    description:
      'Creates uuid-ossp extension, attendance/announcement enums, core tables, and aggregation view.'
  },
  {
    version: '002_schema_extensions',
    name: 'Phase 1A/1B Schema Extensions',
    relativePath: 'src/db/schemaExtensions.sql',
    description:
      'Extends students with legacy IDs and creates users, academic sessions/terms, targets, daily memorization, evaluations, behavior notes, and practice attempts.'
  },
  {
    version: '003_render_reconciliation',
    name: 'Render Additive Schema Reconciliation',
    relativePath: 'src/db/migrations/003_render_reconciliation.sql',
    description:
      'Safely adds excused attendance enum value, classes, student_activities, examinations, exam_results, and additive parity columns.'
  }
];

export function computeSqlChecksum(sqlText: string): string {
  const normalized = sqlText.replace(/\r\n/g, '\n').trim();
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/**
 * Strips leading SQL comments to inspect the actual SQL command keyword while
 * retaining awareness of an explicit `-- @non-transactional` marker.
 */
function inspectStatementDirective(rawStatement: string): {
  cleanedSql: string;
  hasSqlContent: boolean;
  hasNonTransactionalMarker: boolean;
} {
  const hasNonTransactionalMarker = /--\s*@non-transactional\b/i.test(rawStatement);

  const lines = rawStatement.split(/\r?\n/);
  const codeLines: string[] = [];
  let inBlockComment = false;

  for (const line of lines) {
    let i = 0;
    let out = '';
    while (i < line.length) {
      if (inBlockComment) {
        if (line[i] === '*' && line[i + 1] === '/') {
          inBlockComment = false;
          i += 2;
          continue;
        }
        i++;
        continue;
      }

      if (line[i] === '-' && line[i + 1] === '-') {
        break;
      }

      if (line[i] === '/' && line[i + 1] === '*') {
        inBlockComment = true;
        i += 2;
        continue;
      }

      out += line[i];
      i++;
    }
    if (out.trim().length > 0) {
      codeLines.push(out);
    }
  }

  const hasSqlContent = codeLines.join('\n').trim().length > 0;
  return {
    cleanedSql: rawStatement.trim(),
    hasSqlContent,
    hasNonTransactionalMarker
  };
}

/**
 * Splits a PostgreSQL SQL script into individual statements safely, respecting:
 * - Single-quoted string literals (`'...'` and `''`)
 * - Dollar-quoted blocks (`$$...$$` and `$tag$...$tag$`)
 * - Line comments (`-- ...`)
 * - Nested block comments (`/* ... *\/`)
 */
export function splitSqlStatements(sqlText: string): string[] {
  const statements: string[] = [];
  let current = '';
  let i = 0;
  let inSingleQuote = false;
  let inLineComment = false;
  let blockCommentDepth = 0;
  let dollarTag: string | null = null;

  while (i < sqlText.length) {
    const ch = sqlText[i];
    const next = sqlText[i + 1];

    if (inLineComment) {
      current += ch;
      if (ch === '\n') {
        inLineComment = false;
      }
      i++;
      continue;
    }

    if (blockCommentDepth > 0) {
      current += ch;
      if (ch === '/' && next === '*') {
        blockCommentDepth++;
        current += next;
        i += 2;
        continue;
      }
      if (ch === '*' && next === '/') {
        blockCommentDepth--;
        current += next;
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    if (dollarTag !== null) {
      if (sqlText.startsWith(dollarTag, i)) {
        current += dollarTag;
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
      current += ch;
      i++;
      continue;
    }

    if (inSingleQuote) {
      current += ch;
      if (ch === "'" && next === "'") {
        current += next;
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingleQuote = false;
      }
      i++;
      continue;
    }

    if (ch === '-' && next === '-') {
      inLineComment = true;
      current += '--';
      i += 2;
      continue;
    }

    if (ch === '/' && next === '*') {
      blockCommentDepth = 1;
      current += '/*';
      i += 2;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      current += ch;
      i++;
      continue;
    }

    if (ch === '$') {
      const rest = sqlText.slice(i);
      const tagMatch = rest.match(/^\$([A-Za-z_][A-Za-z0-9_]*)?\$/);
      if (tagMatch) {
        dollarTag = tagMatch[0];
        current += dollarTag;
        i += dollarTag.length;
        continue;
      }
    }

    if (ch === ';') {
      const inspected = inspectStatementDirective(current);
      if (inspected.hasSqlContent) {
        statements.push(inspected.cleanedSql);
      }
      current = '';
      i++;
      continue;
    }

    current += ch;
    i++;
  }

  const trailing = inspectStatementDirective(current);
  if (trailing.hasSqlContent) {
    statements.push(trailing.cleanedSql);
  }

  return statements;
}

/**
 * Determines whether a PostgreSQL statement cannot (or should not) run inside a
 * `BEGIN ... COMMIT` transaction block.
 */
export function isNonTransactionalStatement(statementSql: string): boolean {
  const { hasNonTransactionalMarker } = inspectStatementDirective(statementSql);
  if (hasNonTransactionalMarker) {
    return true;
  }

  // Strip comments and collapse whitespace to inspect SQL command accurately
  const stripped = statementSql
    .replace(/--[^\r\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return (
    /^ALTER\s+TYPE\b[\s\S]*\bADD\s+VALUE\b/i.test(stripped) ||
    /^CREATE\s+(?:UNIQUE\s+)?INDEX\s+CONCURRENTLY\b/i.test(stripped) ||
    /^DROP\s+INDEX\s+CONCURRENTLY\b/i.test(stripped) ||
    /^REINDEX\b[\s\S]*\bCONCURRENTLY\b/i.test(stripped) ||
    /^VACUUM\b/i.test(stripped) ||
    /^CREATE\s+DATABASE\b/i.test(stripped)
  );
}

export function partitionMigrationStatements(sqlText: string): {
  nonTransactionalStatements: string[];
  transactionalStatements: string[];
} {
  const allStatements = splitSqlStatements(sqlText);
  const nonTransactionalStatements: string[] = [];
  const transactionalStatements: string[] = [];

  for (const stmt of allStatements) {
    if (isNonTransactionalStatement(stmt)) {
      nonTransactionalStatements.push(stmt);
    } else {
      transactionalStatements.push(stmt);
    }
  }

  return { nonTransactionalStatements, transactionalStatements };
}

export function loadMigrations(
  definitions: readonly MigrationDefinition[] = MIGRATION_DEFINITIONS,
  sqlOverrides?: Record<string, string>
): LoadedMigration[] {
  return definitions.map((def) => {
    const absolutePath = path.resolve(ROOT_DIR, def.relativePath);
    const sql =
      sqlOverrides && Object.prototype.hasOwnProperty.call(sqlOverrides, def.version)
        ? sqlOverrides[def.version]
        : fs.readFileSync(absolutePath, 'utf8');

    const checksum = computeSqlChecksum(sql);
    const { nonTransactionalStatements, transactionalStatements } =
      partitionMigrationStatements(sql);

    return {
      ...def,
      absolutePath,
      sql,
      checksum,
      nonTransactionalStatements,
      transactionalStatements
    };
  });
}

async function acquireClient(pool: QueryablePool): Promise<QueryableClient> {
  if (typeof pool.connect === 'function') {
    return pool.connect();
  }
  return {
    query: (text, values) => pool.query(text, values),
    release: () => {}
  };
}

export async function ensureSchemaMigrationsTable(client: Pick<QueryableClient, 'query'>): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(120) PRIMARY KEY,
      filename VARCHAR(255) NOT NULL,
      checksum VARCHAR(64) NOT NULL,
      execution_time_ms INT NOT NULL DEFAULT 0,
      applied_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function fetchAppliedMigrations(
  client: Pick<QueryableClient, 'query'>
): Promise<Map<string, AppliedMigrationRecord>> {
  const res = await client.query<AppliedMigrationRecord>(
    `SELECT version, filename, checksum, execution_time_ms, applied_at::text AS applied_at
     FROM schema_migrations
     ORDER BY version ASC`
  );

  const map = new Map<string, AppliedMigrationRecord>();
  for (const row of res.rows || []) {
    map.set(row.version, row);
  }
  return map;
}

/**
 * Read-only inspection of current migration tracking status.
 * Uses `to_regclass` first so checking status never creates tables or mutates state.
 */
export async function getMigrationStatus(options: {
  pool?: QueryablePool;
  migrations?: MigrationDefinition[];
  sqlOverrides?: Record<string, string>;
} = {}): Promise<MigrationStatusReport> {
  const loaded = loadMigrations(options.migrations || MIGRATION_DEFINITIONS, options.sqlOverrides);

  if (!options.pool && !isDatabaseConfigured()) {
    return {
      configured: false,
      trackingTableExists: false,
      totalDefined: loaded.length,
      appliedCount: 0,
      pendingCount: loaded.length,
      items: loaded.map((m) => ({
        version: m.version,
        name: m.name,
        relativePath: m.relativePath,
        description: m.description,
        status: 'pending',
        checksum: m.checksum,
        nonTransactionalStatements: m.nonTransactionalStatements.length,
        transactionalStatements: m.transactionalStatements.length
      }))
    };
  }

  const pool = options.pool || getDbPool();
  const client = await acquireClient(pool);

  try {
    const tableCheck = await client.query<{ reg: string | null }>(
      "SELECT to_regclass('public.schema_migrations') AS reg"
    );
    const trackingTableExists = Boolean(tableCheck.rows?.[0]?.reg);

    const appliedMap = trackingTableExists
      ? await fetchAppliedMigrations(client)
      : new Map<string, AppliedMigrationRecord>();

    const items: MigrationStatusItem[] = loaded.map((m) => {
      const existing = appliedMap.get(m.version);
      if (existing) {
        return {
          version: m.version,
          name: m.name,
          relativePath: m.relativePath,
          description: m.description,
          status: 'applied',
          checksum: m.checksum,
          appliedAt: existing.applied_at,
          executionTimeMs: Number(existing.execution_time_ms || 0),
          checksumMatches: existing.checksum === m.checksum,
          nonTransactionalStatements: m.nonTransactionalStatements.length,
          transactionalStatements: m.transactionalStatements.length
        };
      }
      return {
        version: m.version,
        name: m.name,
        relativePath: m.relativePath,
        description: m.description,
        status: 'pending',
        checksum: m.checksum,
        nonTransactionalStatements: m.nonTransactionalStatements.length,
        transactionalStatements: m.transactionalStatements.length
      };
    });

    const appliedCount = items.filter((i) => i.status === 'applied').length;
    return {
      configured: true,
      trackingTableExists,
      totalDefined: items.length,
      appliedCount,
      pendingCount: items.length - appliedCount,
      items
    };
  } finally {
    client.release();
  }
}

/**
 * Executes pending migrations sequentially in dependency order using `DATABASE_URL`
 * (or an injected test pool), tracking every applied version in `schema_migrations`.
 */
export async function runPendingMigrations(
  options: RunMigrationsOptions = {}
): Promise<MigrationRunResult> {
  const log = options.logger || ((msg: string) => console.log(msg));
  const dryRun = Boolean(options.dryRun);
  const loaded = loadMigrations(options.migrations || MIGRATION_DEFINITIONS, options.sqlOverrides);

  const applied: string[] = [];
  const skipped: string[] = [];
  const planned: string[] = [];
  const outcomes: MigrationStepOutcome[] = [];

  if (dryRun && !options.pool && !isDatabaseConfigured()) {
    log('[Al-Millah Migrate] Dry-run plan (DATABASE_URL is not configured locally):');
    for (const migration of loaded) {
      planned.push(migration.version);
      outcomes.push({
        version: migration.version,
        relativePath: migration.relativePath,
        status: 'planned',
        nonTransactionalExecuted: migration.nonTransactionalStatements.length,
        transactionalExecuted: migration.transactionalStatements.length,
        durationMs: 0,
        message: `Planned ${migration.relativePath} (${migration.nonTransactionalStatements.length} non-transactional, ${migration.transactionalStatements.length} transactional statements)`
      });
      log(
        `  [PLAN] ${migration.version} (${migration.relativePath}) -> ` +
          `${migration.nonTransactionalStatements.length} non-tx, ${migration.transactionalStatements.length} tx`
      );
    }
    return { success: true, dryRun: true, applied, skipped, planned, outcomes };
  }

  const pool = options.pool || getDbPool();
  const client = await acquireClient(pool);
  let lockAcquired = false;

  try {
    if (!dryRun) {
      await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_ADVISORY_LOCK_ID]);
      lockAcquired = true;
      await ensureSchemaMigrationsTable(client);
    }

    let appliedMap = new Map<string, AppliedMigrationRecord>();
    if (!dryRun) {
      appliedMap = await fetchAppliedMigrations(client);
    } else {
      const tableCheck = await client.query<{ reg: string | null }>(
        "SELECT to_regclass('public.schema_migrations') AS reg"
      );
      if (tableCheck.rows?.[0]?.reg) {
        appliedMap = await fetchAppliedMigrations(client);
      }
    }

    for (const migration of loaded) {
      const existing = appliedMap.get(migration.version);
      if (existing) {
        if (existing.checksum !== migration.checksum) {
          throw new Error(
            `Checksum mismatch for already-applied migration "${migration.version}" (${migration.relativePath}). ` +
              `Refusing to continue to protect schema integrity.`
          );
        }
        skipped.push(migration.version);
        outcomes.push({
          version: migration.version,
          relativePath: migration.relativePath,
          status: 'skipped',
          nonTransactionalExecuted: 0,
          transactionalExecuted: 0,
          durationMs: 0,
          message: `Skipped ${migration.version} (already applied at ${existing.applied_at})`
        });
        log(`[SKIP] ${migration.version} (${migration.relativePath}) — already applied.`);
        continue;
      }

      if (dryRun) {
        planned.push(migration.version);
        outcomes.push({
          version: migration.version,
          relativePath: migration.relativePath,
          status: 'planned',
          nonTransactionalExecuted: migration.nonTransactionalStatements.length,
          transactionalExecuted: migration.transactionalStatements.length,
          durationMs: 0,
          message: `Pending ${migration.version} (${migration.relativePath})`
        });
        log(
          `[PLAN] ${migration.version} (${migration.relativePath}) -> ` +
            `${migration.nonTransactionalStatements.length} non-tx, ${migration.transactionalStatements.length} tx`
        );
        continue;
      }

      const startedAt = Date.now();
      log(`[APPLY] Running ${migration.version} (${migration.relativePath})...`);

      // 1. Run non-transactional PostgreSQL statements (e.g., ALTER TYPE ... ADD VALUE) outside BEGIN/COMMIT
      for (const nonTxSql of migration.nonTransactionalStatements) {
        try {
          await client.query(nonTxSql);
        } catch (err) {
          const safeMsg = sanitizeDbErrorMessage(err);
          throw new Error(
            `Migration "${migration.version}" failed in non-transactional step: ${safeMsg}`
          );
        }
      }

      // 2. Run transactional DDL statements + migration tracking record atomically inside BEGIN/COMMIT
      let txStarted = false;
      try {
        await client.query('BEGIN');
        txStarted = true;

        for (const txSql of migration.transactionalStatements) {
          await client.query(txSql);
        }

        const durationMs = Date.now() - startedAt;
        await client.query(
          `INSERT INTO schema_migrations (version, filename, checksum, execution_time_ms)
           VALUES ($1, $2, $3, $4)`,
          [migration.version, migration.relativePath, migration.checksum, durationMs]
        );

        await client.query('COMMIT');
        txStarted = false;

        applied.push(migration.version);
        outcomes.push({
          version: migration.version,
          relativePath: migration.relativePath,
          status: 'applied',
          nonTransactionalExecuted: migration.nonTransactionalStatements.length,
          transactionalExecuted: migration.transactionalStatements.length,
          durationMs,
          message: `Applied ${migration.version} cleanly in ${durationMs}ms`
        });
        log(
          `[OK] ${migration.version} applied in ${durationMs}ms ` +
            `(${migration.nonTransactionalStatements.length} non-tx, ${migration.transactionalStatements.length} tx).`
        );
      } catch (err) {
        if (txStarted) {
          try {
            await client.query('ROLLBACK');
          } catch (rollbackErr) {
            log(`[WARN] Rollback notice: ${sanitizeDbErrorMessage(rollbackErr)}`);
          }
        }
        const safeMsg = sanitizeDbErrorMessage(err);
        throw new Error(`Migration "${migration.version}" failed and rolled back: ${safeMsg}`);
      }
    }

    return {
      success: true,
      dryRun,
      applied,
      skipped,
      planned,
      outcomes
    };
  } catch (err) {
    const safeError = sanitizeDbErrorMessage(err);
    log(`[ERROR] Migration aborted safely: ${safeError}`);
    return {
      success: false,
      dryRun,
      applied,
      skipped,
      planned,
      outcomes,
      error: safeError
    };
  } finally {
    if (lockAcquired) {
      try {
        await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_ADVISORY_LOCK_ID]);
      } catch {
        // Ignore unlock failures on broken/closed connections
      }
    }
    client.release();
  }
}
