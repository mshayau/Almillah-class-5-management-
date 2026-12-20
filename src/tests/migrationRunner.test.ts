/**
 * =====================================================================
 * Unit & Integration Tests: PostgreSQL Migration Runner (Phase 2A)
 *
 * Verifies WITHOUT touching any production database:
 *  1. Canonical migration ordering (schema.sql -> schemaExtensions.sql -> 003_render_reconciliation.sql).
 *  2. Zero auto-execution during Express server startup (server.ts / app.ts).
 *  3. Safe SQL splitting & separation of non-transactional statements (ALTER TYPE ... ADD VALUE).
 *  4. Tracking table (`schema_migrations`) creation & idempotent skip on re-run.
 *  5. Checksum tamper protection.
 *  6. Transaction rollback, execution halt, and credential redaction on SQL error.
 *  7. Read-only status reporting and dry-run planning.
 * =====================================================================
 */

import fs from 'fs';
import path from 'path';
import type { QueryResult, QueryResultRow } from 'pg';
import type { QueryableClient, QueryablePool } from '../server/db';
import {
  getMigrationStatus,
  loadMigrations,
  MIGRATION_DEFINITIONS,
  partitionMigrationStatements,
  runPendingMigrations,
  splitSqlStatements
} from '../db/migrationRunner';

let passedCount = 0;
let totalCount = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalCount++;
  if (condition) {
    passedCount++;
    console.log(`✅ [PASS] ${testName}${detail ? ` - ${detail}` : ''}`);
  } else {
    console.error(`❌ [FAIL] ${testName}${detail ? ` - ${detail}` : ''}`);
  }
}

interface MockAppliedRow {
  version: string;
  filename: string;
  checksum: string;
  execution_time_ms: number;
  applied_at: string;
}

function createMockPgPool(options: { failOnMatch?: RegExp; errorMessage?: string } = {}) {
  const executedSql: string[] = [];
  const appliedRows = new Map<string, MockAppliedRow>();
  let trackingTableExists = false;
  let inTransaction = false;
  let lockCount = 0;
  let unlockCount = 0;
  let rollbackCount = 0;
  let commitCount = 0;
  let pendingTxRows: MockAppliedRow[] = [];
  let clientReleased = 0;

  const emptyResult = <T extends QueryResultRow>(rows: T[] = []): QueryResult<T> => ({
    command: 'SELECT',
    rowCount: rows.length,
    oid: 0,
    fields: [],
    rows
  });

  const runQuery = async <T extends QueryResultRow = QueryResultRow>(
    text: string,
    values: readonly unknown[] = []
  ): Promise<QueryResult<T>> => {
    const trimmed = text.trim();
    executedSql.push(trimmed);

    if (trimmed.includes('pg_advisory_lock')) {
      lockCount++;
      return emptyResult<T>();
    }
    if (trimmed.includes('pg_advisory_unlock')) {
      unlockCount++;
      return emptyResult<T>();
    }
    if (trimmed.includes("to_regclass('public.schema_migrations')")) {
      return emptyResult<T>([{ reg: trackingTableExists ? 'schema_migrations' : null } as unknown as T]);
    }
    if (trimmed.startsWith('CREATE TABLE IF NOT EXISTS schema_migrations')) {
      trackingTableExists = true;
      return emptyResult<T>();
    }
    if (trimmed.startsWith('SELECT version, filename, checksum')) {
      return emptyResult<T>(Array.from(appliedRows.values()) as unknown as T[]);
    }
    if (trimmed === 'BEGIN') {
      inTransaction = true;
      pendingTxRows = [];
      return emptyResult<T>();
    }
    if (trimmed === 'COMMIT') {
      for (const r of pendingTxRows) {
        appliedRows.set(r.version, r);
      }
      pendingTxRows = [];
      inTransaction = false;
      commitCount++;
      return emptyResult<T>();
    }
    if (trimmed === 'ROLLBACK') {
      pendingTxRows = [];
      inTransaction = false;
      rollbackCount++;
      return emptyResult<T>();
    }
    if (trimmed.startsWith('INSERT INTO schema_migrations')) {
      const row: MockAppliedRow = {
        version: String(values[0]),
        filename: String(values[1]),
        checksum: String(values[2]),
        execution_time_ms: Number(values[3] || 0),
        applied_at: '2026-12-02T10:40:00.000Z'
      };
      if (inTransaction) {
        pendingTxRows.push(row);
      } else {
        appliedRows.set(row.version, row);
      }
      return emptyResult<T>();
    }

    if (options.failOnMatch && options.failOnMatch.test(trimmed)) {
      throw new Error(options.errorMessage || 'Simulated SQL failure');
    }

    return emptyResult<T>();
  };

  const pool: QueryablePool = {
    query: runQuery,
    async connect(): Promise<QueryableClient> {
      return {
        query: runQuery,
        release() {
          clientReleased++;
        }
      };
    },
    async end() {}
  };

  return {
    pool,
    state: {
      executedSql,
      appliedRows,
      get trackingTableExists() {
        return trackingTableExists;
      },
      get lockCount() {
        return lockCount;
      },
      get unlockCount() {
        return unlockCount;
      },
      get rollbackCount() {
        return rollbackCount;
      },
      get commitCount() {
        return commitCount;
      },
      get clientReleased() {
        return clientReleased;
      }
    }
  };
}

async function runTests() {
  console.log('\n======================================================');
  console.log('Al-Millah Academy — PostgreSQL Migration Runner Tests');
  console.log('======================================================\n');

  // 1. Canonical ordering & SQL file existence
  assert(
    MIGRATION_DEFINITIONS.length === 3 &&
      MIGRATION_DEFINITIONS[0].relativePath === 'schema.sql' &&
      MIGRATION_DEFINITIONS[1].relativePath === 'src/db/schemaExtensions.sql' &&
      MIGRATION_DEFINITIONS[2].relativePath === 'src/db/migrations/003_render_reconciliation.sql',
    '1.1 Canonical migration order is schema.sql -> schemaExtensions.sql -> 003_render_reconciliation.sql'
  );

  const loaded = loadMigrations();
  assert(
    loaded.every((m) => m.sql.length > 100 && m.checksum.length === 64),
    '1.2 All three SQL migration files exist on disk and generate SHA-256 checksums'
  );

  // Confirm 003_render_reconciliation.sql has zero DROP statements in actual SQL
  const migration003 = loaded[2];
  const migration003NoComments = migration003.sql
    .replace(/--[^\r\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ');
  assert(
    !/\bDROP\s+(?:TABLE|COLUMN|INDEX|CONSTRAINT|TYPE)\b/i.test(migration003NoComments),
    '1.3 Migration 003_render_reconciliation.sql contains zero destructive DROP statements'
  );

  // 2. Verify server startup never imports migration runner
  const serverEntry = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  const appEntry = fs.readFileSync(path.resolve(process.cwd(), 'src/server/app.ts'), 'utf8');
  assert(
    !serverEntry.includes('migrationRunner') &&
      !serverEntry.includes('migrate') &&
      !appEntry.includes('migrationRunner') &&
      !appEntry.includes('migrate'),
    '2.1 Express server startup files never import or auto-execute migrations'
  );

  // 3. SQL splitter & non-transactional statement partitioning
  const sampleSql = `
    -- Comment with ; semicolon
    /* Block comment ; /* nested ; */ still comment */
    -- @non-transactional
    ALTER TYPE attendance_status_type ADD VALUE IF NOT EXISTS 'excused';
    CREATE TABLE IF NOT EXISTS demo (note TEXT DEFAULT 'hello; world');
    DO $$ BEGIN RAISE NOTICE 'keep; semicolon'; END $$;
  `;
  const split = splitSqlStatements(sampleSql);
  assert(
    split.length === 3 &&
      split[1].includes("'hello; world'") &&
      split[2].includes("$$ BEGIN RAISE NOTICE 'keep; semicolon'; END $$"),
    '3.1 SQL statement splitter preserves comments, single-quoted strings, and $$ blocks',
    `Statements parsed: ${split.length}`
  );

  assert(
    migration003.nonTransactionalStatements.length === 1 &&
      migration003.nonTransactionalStatements[0].includes("ADD VALUE IF NOT EXISTS 'excused'") &&
      migration003.transactionalStatements.length >= 8,
    '3.2 Migration 003 partitions ALTER TYPE ... ADD VALUE outside BEGIN/COMMIT',
    `nonTx=${migration003.nonTransactionalStatements.length}, tx=${migration003.transactionalStatements.length}`
  );

  const concurrentSplit = partitionMigrationStatements(
    'CREATE INDEX CONCURRENTLY idx_test ON students(full_name); CREATE TABLE demo2 (id INT);'
  );
  assert(
    concurrentSplit.nonTransactionalStatements.length === 1 &&
      concurrentSplit.transactionalStatements.length === 1,
    '3.3 CREATE INDEX CONCURRENTLY is automatically flagged as non-transactional'
  );

  // 4. First execution tracks all 3 migrations in exact order inside transactions
  const logs: string[] = [];
  const mock1 = createMockPgPool();
  const initialStatus = await getMigrationStatus({ pool: mock1.pool });
  assert(
    initialStatus.configured === true &&
      initialStatus.trackingTableExists === false &&
      initialStatus.pendingCount === 3,
    '4.1 Read-only status reports 3 pending migrations before initialization without creating tables'
  );
  assert(
    mock1.state.trackingTableExists === false,
    '4.2 getMigrationStatus remains strictly read-only when tracking table is absent'
  );

  const firstRun = await runPendingMigrations({
    pool: mock1.pool,
    logger: (msg) => logs.push(msg)
  });

  // Verify ALTER TYPE ... ADD VALUE ran before the BEGIN for 003
  const addValueIdx = mock1.state.executedSql.findIndex((s) =>
    s.includes("ADD VALUE IF NOT EXISTS 'excused'")
  );
  const beginIndices = mock1.state.executedSql
    .map((s, idx) => (s === 'BEGIN' ? idx : -1))
    .filter((idx) => idx !== -1);
  const thirdBeginIdx = beginIndices[2] ?? -1;

  assert(
    firstRun.success === true &&
      firstRun.applied.join(',') ===
        '001_initial_schema,002_schema_extensions,003_render_reconciliation' &&
      firstRun.skipped.length === 0 &&
      mock1.state.commitCount === 3 &&
      mock1.state.lockCount === 1 &&
      mock1.state.unlockCount === 1 &&
      mock1.state.clientReleased >= 2,
    '4.3 First migration run applies all 3 migrations in dependency order with advisory lock & commits'
  );
  assert(
    addValueIdx !== -1 && thirdBeginIdx !== -1 && addValueIdx < thirdBeginIdx,
    '4.4 Non-transactional ALTER TYPE executes before migration 003 opens BEGIN',
    `addValueIdx=${addValueIdx}, thirdBeginIdx=${thirdBeginIdx}`
  );

  // 5. Second run skips all applied migrations without executing any DDL
  const sqlCountBeforeSecondRun = mock1.state.executedSql.length;
  const secondRun = await runPendingMigrations({
    pool: mock1.pool,
    logger: (msg) => logs.push(msg)
  });
  const sqlSliceSecondRun = mock1.state.executedSql.slice(sqlCountBeforeSecondRun);
  const ddlRanOnSecond = sqlSliceSecondRun.some((s) =>
    /^(CREATE\s+TABLE|CREATE\s+TYPE|ALTER\s+TABLE|ALTER\s+TYPE|INSERT\s+INTO)/i.test(s) &&
    !s.startsWith('CREATE TABLE IF NOT EXISTS schema_migrations')
  );

  assert(
    secondRun.success === true &&
      secondRun.applied.length === 0 &&
      secondRun.skipped.length === 3 &&
      !ddlRanOnSecond,
    '5.1 Re-running migrations skips all 3 already-applied migrations with zero duplicate DDL execution'
  );

  const afterStatus = await getMigrationStatus({ pool: mock1.pool });
  assert(
    afterStatus.appliedCount === 3 &&
      afterStatus.pendingCount === 0 &&
      afterStatus.items.every((i) => i.status === 'applied' && i.checksumMatches === true),
    '5.2 Post-run getMigrationStatus confirms 3/3 applied with matching SHA-256 checksums'
  );

  // 6. Checksum mismatch tamper guard
  const tamperRun = await runPendingMigrations({
    pool: mock1.pool,
    sqlOverrides: {
      '001_initial_schema': 'CREATE TABLE tampered_change (id INT);'
    },
    logger: () => {}
  });
  assert(
    tamperRun.success === false &&
      Boolean(tamperRun.error?.includes('Checksum mismatch')),
    '6.1 Modified SQL on an already-applied migration is rejected with checksum mismatch error'
  );

  // 7. Failure handling: rollback, stop sequence, and credential sanitization
  const failLogs: string[] = [];
  const mockFail = createMockPgPool({
    failOnMatch: /CREATE TABLE IF NOT EXISTS daily_memorization_entries/i,
    errorMessage:
      'constraint error on postgresql://almillah_admin:SuperSecretPass@dpg-12345-a/almillah_academy'
  });

  const failedRun = await runPendingMigrations({
    pool: mockFail.pool,
    logger: (msg) => failLogs.push(msg)
  });
  const combinedFailLogs = failLogs.join('\n') + '\n' + (failedRun.error || '');

  assert(
    failedRun.success === false &&
      failedRun.applied.length === 1 &&
      failedRun.applied[0] === '001_initial_schema' &&
      !mockFail.state.appliedRows.has('002_schema_extensions') &&
      !mockFail.state.appliedRows.has('003_render_reconciliation') &&
      mockFail.state.rollbackCount === 1 &&
      mockFail.state.unlockCount === 1,
    '7.1 SQL failure in migration 002 triggers ROLLBACK, halts before 003, and unlocks advisory lock'
  );

  assert(
    !combinedFailLogs.includes('SuperSecretPass') &&
      !combinedFailLogs.includes('dpg-12345-a') &&
      combinedFailLogs.includes('postgresql://[REDACTED]'),
    '7.2 Failure logs and error messages strictly redact database credentials and hostnames'
  );

  // 8. Dry-run without DATABASE_URL
  const prevDbUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    const dryPlan = await runPendingMigrations({ dryRun: true, logger: () => {} });
    assert(
      dryPlan.success === true && dryPlan.dryRun === true && dryPlan.planned.length === 3,
      '8.1 Dry-run plan lists all 3 pending migrations safely even when DATABASE_URL is unset'
    );
  } finally {
    if (prevDbUrl !== undefined) process.env.DATABASE_URL = prevDbUrl;
  }

  console.log('\n------------------------------------------------------');
  console.log(`Results: ${passedCount}/${totalCount} tests passed (${Math.round((passedCount / totalCount) * 100)}%)`);
  console.log('------------------------------------------------------\n');

  if (passedCount !== totalCount) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Migration runner tests failed unexpectedly:', err);
  process.exit(1);
});
