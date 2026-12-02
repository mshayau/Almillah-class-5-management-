/**
 * =====================================================================
 * Unit & Integration Tests: Neon PostgreSQL Configuration & Pool Handling
 *
 * Verifies:
 *  1. Neon SSL configuration resolution (neon.tech, sslmode=require, disable, no-verify).
 *  2. Safe handling when DATABASE_URL is unconfigured (503 without crashing or leaking).
 *  3. DATABASE_URL is never exposed with VITE_ prefix or in health responses.
 *  4. /api/health/db returns 200 when connected and 503 with sanitized error on failure.
 *  5. Connection error message sanitization redacts connection URIs & passwords.
 *  6. Graceful pool shutdown (`closeDbPool`) closes active pool cleanly.
 * =====================================================================
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import { AddressInfo } from 'net';
import { createApp } from '../server/app';
import {
  buildPoolConfig,
  checkDatabaseHealth,
  closeDbPool,
  getDbPool,
  QueryablePool,
  resolveDatabaseSslConfig,
  sanitizeDbErrorMessage,
  setDbPoolForTesting
} from '../server/db';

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

async function runTests() {
  console.log('\n======================================================');
  console.log('Al-Millah Academy — Neon PostgreSQL Preparation Tests');
  console.log('======================================================\n');

  const prevDatabaseUrl = process.env.DATABASE_URL;
  const prevJwt = process.env.JWT_SECRET;
  const prevPgSsl = process.env.PGSSLMODE;
  const prevReject = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED;

  process.env.JWT_SECRET =
    process.env.JWT_SECRET || 'al_millah_test_signing_secret_minimum_32_characters_long';

  try {
    // -----------------------------------------------------------------
    // 1. Neon SSL Configuration Resolution
    // -----------------------------------------------------------------
    const neonSsl = resolveDatabaseSslConfig(
      'postgresql://user:pass@ep-cool-forest-123456.us-east-2.aws.neon.tech/neondb?sslmode=require'
    );
    assert(
      typeof neonSsl === 'object' && neonSsl.rejectUnauthorized === true,
      '1.1 Neon URL with sslmode=require enables strict SSL',
      JSON.stringify(neonSsl)
    );

    const neonHostDefault = resolveDatabaseSslConfig(
      'postgresql://user:pass@ep-cool-forest-123456.eu-central-1.aws.neon.tech/neondb'
    );
    assert(
      typeof neonHostDefault === 'object' && neonHostDefault.rejectUnauthorized === true,
      '1.2 Neon hostname enables SSL even if sslmode query param is omitted',
      JSON.stringify(neonHostDefault)
    );

    const disabledSsl = resolveDatabaseSslConfig(
      'postgresql://postgres:local@localhost:5432/almillah?sslmode=disable'
    );
    assert(
      disabledSsl === false,
      '1.3 Local connection with sslmode=disable disables SSL cleanly'
    );

    const noVerifySsl = resolveDatabaseSslConfig(
      'postgresql://user:pass@db.example.com:5432/db?sslmode=no-verify'
    );
    assert(
      typeof noVerifySsl === 'object' && noVerifySsl.rejectUnauthorized === false,
      '1.4 Explicit sslmode=no-verify sets rejectUnauthorized: false'
    );

    const poolCfg = buildPoolConfig(
      'postgresql://user:pass@ep-test.aws.neon.tech/almillah?sslmode=require'
    );
    assert(
      poolCfg.max === 10 &&
        poolCfg.connectionTimeoutMillis === 5000 &&
        typeof poolCfg.ssl === 'object',
      '1.5 Pool config sets Neon-friendly timeouts, max connections, and SSL'
    );

    const neonPoolerCfg = buildPoolConfig(
      'postgresql://user:pass@ep-cool-forest-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require'
    );
    assert(
      typeof neonPoolerCfg.ssl === 'object' &&
        neonPoolerCfg.ssl.rejectUnauthorized === true &&
        neonPoolerCfg.connectionString?.includes('-pooler'),
      '1.6 Neon -pooler URL with channel_binding=require resolves strict SSL config'
    );

    const { Pool } = await import('pg');
    const instantiatedPool = new Pool(neonPoolerCfg);
    await instantiatedPool.end();
    assert(
      typeof instantiatedPool.query === 'function',
      '1.7 Real pg.Pool instantiates and closes cleanly with Neon connection config'
    );

    // -----------------------------------------------------------------
    // 2. Credential Redaction & No Frontend Exposure
    // -----------------------------------------------------------------
    const leakedMsg =
      'connect ECONNREFUSED postgresql://dbuser:SuperSecret99@ep-1.neon.tech/almillah password=secret';
    const sanitized = sanitizeDbErrorMessage(new Error(leakedMsg));
    assert(
      !sanitized.includes('SuperSecret99') &&
        !sanitized.includes('secret') &&
        sanitized.includes('[REDACTED]'),
      '2.1 Database error sanitizer strips connection URIs and passwords',
      sanitized
    );

    const srcRoot = path.resolve(process.cwd(), 'src');
    const clientDirs = ['components', 'context', 'data', 'utils'];
    const clientViolations: string[] = [];
    for (const dir of clientDirs) {
      const fullDir = path.join(srcRoot, dir);
      if (!fs.existsSync(fullDir)) continue;
      for (const file of fs.readdirSync(fullDir)) {
        if (!file.endsWith('.ts') && !file.endsWith('.tsx')) continue;
        const content = fs.readFileSync(path.join(fullDir, file), 'utf8');
        if (
          content.includes('DATABASE_URL') ||
          content.includes('VITE_DATABASE_URL') ||
          content.includes("from '../server/db'") ||
          content.includes('from "./db"')
        ) {
          clientViolations.push(`${dir}/${file}`);
        }
      }
    }
    assert(
      clientViolations.length === 0,
      '2.2 No frontend file references DATABASE_URL, VITE_DATABASE_URL, or server db module'
    );

    // -----------------------------------------------------------------
    // 3. Unconfigured DATABASE_URL Behavior
    // -----------------------------------------------------------------
    delete process.env.DATABASE_URL;
    setDbPoolForTesting(null);

    let missingThrown = false;
    try {
      getDbPool();
    } catch (err) {
      missingThrown =
        err instanceof Error && err.message.includes('DATABASE_URL environment variable is not configured');
    }
    assert(
      missingThrown,
      '3.1 getDbPool throws clear configuration error when DATABASE_URL is unset'
    );

    const unconfiguredHealth = await checkDatabaseHealth();
    assert(
      unconfiguredHealth.status === 'unconfigured' &&
        unconfiguredHealth.configured === false &&
        unconfiguredHealth.connected === false,
      '3.2 checkDatabaseHealth reports unconfigured safely when DATABASE_URL is absent'
    );

    // -----------------------------------------------------------------
    // 4. Express `/api/health/db` Endpoint (Unconfigured, Healthy, Error)
    // -----------------------------------------------------------------
    const app = await createApp({
      attachVite: false,
      loginRateLimitMax: 100,
      aiRateLimitMax: 100
    });

    const server = await new Promise<http.Server>((resolve) => {
      const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
    });
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // 4a. Unconfigured endpoint returns 503 safely
      const unconfRes = await fetch(`${baseUrl}/api/health/db`);
      const unconfBody = (await unconfRes.json()) as {
        status: string;
        configured: boolean;
        connected: boolean;
      };
      assert(
        unconfRes.status === 503 &&
          unconfBody.status === 'unconfigured' &&
          unconfBody.connected === false,
        '4.1 GET /api/health/db returns 503 unconfigured when DATABASE_URL is missing',
        `Status: ${unconfRes.status}`
      );

      // 4b. Connected mock pool returns 200 healthy
      process.env.DATABASE_URL =
        'postgresql://testuser:testpass@ep-demo.aws.neon.tech/almillah?sslmode=require';
      const poolState = { ended: false };
      const healthyMockPool: QueryablePool = {
        async query() {
          return {
            command: 'SELECT',
            rowCount: 1,
            oid: 0,
            fields: [],
            rows: [{ ok: 1, server_time: new Date('2026-12-02T09:00:00.000Z') }]
          } as never;
        },
        async end() {
          poolState.ended = true;
        }
      };
      setDbPoolForTesting(healthyMockPool);

      const okRes = await fetch(`${baseUrl}/api/health/db`);
      const okRawText = await okRes.text();
      const okBody = JSON.parse(okRawText) as {
        status: string;
        configured: boolean;
        connected: boolean;
        sslEnabled: boolean;
      };
      assert(
        okRes.status === 200 &&
          okBody.status === 'healthy' &&
          okBody.connected === true &&
          okBody.sslEnabled === true &&
          !okRawText.includes('testpass') &&
          !okRawText.includes('ep-demo.aws.neon.tech'),
        '4.2 GET /api/health/db returns 200 healthy with SSL active and zero secret leakage',
        `Status: ${okRes.status}`
      );

      // 4c. Failing mock pool returns 503 without leaking connection details
      const failingMockPool: QueryablePool = {
        async query() {
          throw new Error(
            'password authentication failed for postgresql://testuser:testpass@ep-demo.aws.neon.tech/almillah'
          );
        },
        async end() {
          poolState.ended = true;
        }
      };
      setDbPoolForTesting(failingMockPool);

      const failRes = await fetch(`${baseUrl}/api/health/db`);
      const failRawText = await failRes.text();
      const failBody = JSON.parse(failRawText) as {
        status: string;
        connected: boolean;
        message: string;
      };
      assert(
        failRes.status === 503 &&
          failBody.status === 'unavailable' &&
          failBody.connected === false &&
          !failRawText.includes('testpass') &&
          !failRawText.includes('ep-demo.aws.neon.tech'),
        '4.3 GET /api/health/db returns 503 unavailable with sanitized response on connection error',
        `Message: "${failBody.message}"`
      );

      // 5. Graceful pool shutdown
      setDbPoolForTesting(healthyMockPool);
      await closeDbPool();
      assert(poolState.ended === true, '5.1 closeDbPool gracefully closes the active PostgreSQL pool');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    setDbPoolForTesting(null);
    if (prevDatabaseUrl !== undefined) process.env.DATABASE_URL = prevDatabaseUrl;
    else delete process.env.DATABASE_URL;
    if (prevJwt !== undefined) process.env.JWT_SECRET = prevJwt;
    else delete process.env.JWT_SECRET;
    if (prevPgSsl !== undefined) process.env.PGSSLMODE = prevPgSsl;
    else delete process.env.PGSSLMODE;
    if (prevReject !== undefined) process.env.DATABASE_SSL_REJECT_UNAUTHORIZED = prevReject;
    else delete process.env.DATABASE_SSL_REJECT_UNAUTHORIZED;
  }

  console.log('\n------------------------------------------------------');
  console.log(`Results: ${passedCount}/${totalCount} tests passed (${Math.round((passedCount / totalCount) * 100)}%)`);
  console.log('------------------------------------------------------\n');

  if (passedCount !== totalCount) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('PostgreSQL preparation tests failed unexpectedly:', err);
  process.exit(1);
});
