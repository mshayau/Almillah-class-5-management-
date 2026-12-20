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
  const prevNodeEnv = process.env.NODE_ENV;

  process.env.JWT_SECRET =
    process.env.JWT_SECRET || 'al_millah_test_signing_secret_minimum_32_characters_long';

  try {
    // -----------------------------------------------------------------
    // 1. Render PostgreSQL (Internal & External) SSL Resolution
    // -----------------------------------------------------------------
    process.env.NODE_ENV = 'production';
    delete process.env.PGSSLMODE;
    delete process.env.DATABASE_SSL_REJECT_UNAUTHORIZED;

    const renderInternalSsl = resolveDatabaseSslConfig(
      'postgresql://almillah_admin:testpass@dpg-cv1234567890abcdef-a/almillah_academy'
    );
    assert(
      renderInternalSsl === false,
      '1.1 Render Internal Database URL (dpg-*-a) disables SSL over private VPC even in production'
    );

    const renderInternalWithPort = resolveDatabaseSslConfig(
      'postgresql://almillah_admin:testpass@dpg-cv1234567890abcdef-a:5432/almillah_academy'
    );
    assert(
      renderInternalWithPort === false,
      '1.2 Render Internal Database URL with explicit port resolves cleanly without SSL'
    );

    const renderExternalSsl = resolveDatabaseSslConfig(
      'postgresql://almillah_admin:testpass@dpg-cv1234567890abcdef-a.oregon-postgres.render.com/almillah_academy'
    );
    assert(
      typeof renderExternalSsl === 'object' && renderExternalSsl.rejectUnauthorized === false,
      '1.3 Render External Database URL (*.render.com) enables SSL cleanly',
      JSON.stringify(renderExternalSsl)
    );

    process.env.NODE_ENV = 'development';
    const neonHostSsl = resolveDatabaseSslConfig(
      'postgresql://user:testpass@ep-cool-forest-123456-pooler.us-east-2.aws.neon.tech/neondb'
    );
    assert(
      typeof neonHostSsl === 'object' && neonHostSsl.rejectUnauthorized === true,
      '1.3b Neon hostname (*.neon.tech) enables strict SSL automatically even in development',
      JSON.stringify(neonHostSsl)
    );
    const neonPoolerSsl = resolveDatabaseSslConfig(
      'postgresql://user:testpass@ep-cool-forest-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require'
    );
    assert(
      typeof neonPoolerSsl === 'object' && neonPoolerSsl.rejectUnauthorized === true,
      '1.3c Neon -pooler URL with sslmode=require&channel_binding=require enables strict SSL',
      JSON.stringify(neonPoolerSsl)
    );
    process.env.NODE_ENV = 'production';

    const explicitRequireSsl = resolveDatabaseSslConfig(
      'postgresql://user:pass@db.example.com/almillah_academy?sslmode=require'
    );
    assert(
      typeof explicitRequireSsl === 'object' && explicitRequireSsl.rejectUnauthorized === true,
      '1.4 Explicit sslmode=require enables strict SSL verification',
      JSON.stringify(explicitRequireSsl)
    );

    const disabledSsl = resolveDatabaseSslConfig(
      'postgresql://postgres:local@localhost:5432/almillah?sslmode=disable'
    );
    assert(
      disabledSsl === false,
      '1.5 Local connection with sslmode=disable disables SSL cleanly'
    );

    const noVerifySsl = resolveDatabaseSslConfig(
      'postgresql://user:pass@db.example.com:5432/db?sslmode=no-verify'
    );
    assert(
      typeof noVerifySsl === 'object' && noVerifySsl.rejectUnauthorized === false,
      '1.6 Explicit sslmode=no-verify sets rejectUnauthorized: false'
    );

    const renderPoolCfg = buildPoolConfig(
      'postgresql://almillah_admin:testpass@dpg-cv1234567890abcdef-a/almillah_academy'
    );
    assert(
      renderPoolCfg.max === 10 &&
        renderPoolCfg.connectionTimeoutMillis === 5000 &&
        renderPoolCfg.ssl === false &&
        renderPoolCfg.connectionString?.includes('almillah_academy'),
      '1.7 Pool config sets Render-friendly timeouts, max connections, and internal SSL=false'
    );

    const { Pool } = await import('pg');
    const instantiatedPool = new Pool(renderPoolCfg);
    await instantiatedPool.end();
    assert(
      typeof instantiatedPool.query === 'function',
      '1.8 Real pg.Pool instantiates and closes cleanly with Render Internal URL config'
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

      // 4b. Connected mock pool with Render Internal URL returns 200 healthy (private network, SSL false)
      process.env.DATABASE_URL =
        'postgresql://almillah_admin:testpass@dpg-demo123456-a/almillah_academy';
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

      const okInternalRes = await fetch(`${baseUrl}/api/health/db`);
      const okInternalRawText = await okInternalRes.text();
      const okInternalBody = JSON.parse(okInternalRawText) as {
        status: string;
        configured: boolean;
        connected: boolean;
        sslEnabled: boolean;
      };
      assert(
        okInternalRes.status === 200 &&
          okInternalBody.status === 'healthy' &&
          okInternalBody.connected === true &&
          okInternalBody.sslEnabled === false &&
          !okInternalRawText.includes('testpass') &&
          !okInternalRawText.includes('dpg-demo123456-a'),
        '4.2 GET /api/health/db returns 200 healthy for Render Internal URL with zero secret leakage',
        `Status: ${okInternalRes.status}`
      );

      // 4c. Connected mock pool with Render External URL reports sslEnabled: true
      process.env.DATABASE_URL =
        'postgresql://almillah_admin:testpass@dpg-demo123456-a.oregon-postgres.render.com/almillah_academy';
      const okExtRes = await fetch(`${baseUrl}/api/health/db`);
      const okExtBody = (await okExtRes.json()) as {
        status: string;
        connected: boolean;
        sslEnabled: boolean;
      };
      assert(
        okExtRes.status === 200 &&
          okExtBody.status === 'healthy' &&
          okExtBody.connected === true &&
          okExtBody.sslEnabled === true,
        '4.3 GET /api/health/db reports sslEnabled=true for Render External URL',
        `Status: ${okExtRes.status}`
      );

      // 4d. Failing mock pool returns 503 without leaking connection details
      const failingMockPool: QueryablePool = {
        async query() {
          throw new Error(
            'password authentication failed for postgresql://almillah_admin:testpass@dpg-demo123456-a/almillah_academy'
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
          !failRawText.includes('dpg-demo123456-a'),
        '4.4 GET /api/health/db returns 503 unavailable with sanitized response on connection error',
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
    if (prevNodeEnv !== undefined) process.env.NODE_ENV = prevNodeEnv;
    else delete process.env.NODE_ENV;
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
