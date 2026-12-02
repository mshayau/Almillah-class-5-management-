/**
 * =====================================================================
 * Integration Test Suite: Phase 1A Auth & Backend Security Hardening
 *
 * Exercises live HTTP requests against the Express application:
 *  1. Teacher login & signed token issuance
 *  2. Student login & signed token issuance
 *  3. Invalid credentials rejection (401)
 *  4. Student data isolation (403 across another student's records & practice attempts)
 *  5. Unauthorized access blocking (401 without token)
 *  6. Teacher-only permissions enforcement (403 for students, 200 for teachers)
 *  7. Token validation (tampered, malformed, expired, and production JWT_SECRET requirement)
 *  8. Helmet security headers, strict CORS allowlist, and login rate limiting
 * =====================================================================
 */

import http from 'http';
import { AddressInfo } from 'net';
import { createApp } from '../server/app';
import { createAuthToken, getJwtSecret } from '../server/authService';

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
  console.log('Al-Millah Academy — Phase 1A Auth & Backend Security Tests');
  console.log('======================================================\n');

  // Ensure deterministic test secret so token tests run reliably
  process.env.JWT_SECRET =
    process.env.JWT_SECRET || 'al_millah_test_signing_secret_minimum_32_characters_long';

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

  let teacherToken = '';
  let student1Token = '';

  try {
    // -----------------------------------------------------------------
    // 1. Teacher Login
    // -----------------------------------------------------------------
    const teacherLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'mohdshayau46@gmail.com',
        password: process.env.TEACHER_ADMIN_PASSWORD || 'mohd123',
        role: 'teacher'
      })
    });
    const teacherLoginData = (await teacherLoginRes.json()) as {
      success: boolean;
      token?: string;
      user?: { role: string; email: string };
    };

    assert(
      teacherLoginRes.status === 200 &&
        teacherLoginData.success === true &&
        Boolean(teacherLoginData.token) &&
        teacherLoginData.user?.role === 'head_teacher',
      '1.1 Teacher login succeeds with server-issued token and head_teacher role',
      `Status: ${teacherLoginRes.status}, Role: ${teacherLoginData.user?.role}`
    );
    teacherToken = teacherLoginData.token || '';

    // -----------------------------------------------------------------
    // 2. Student Login
    // -----------------------------------------------------------------
    const studentLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'std-001',
        password: process.env.STUDENT_PORTAL_DEFAULT_PASSWORD || 'student123',
        role: 'student'
      })
    });
    const studentLoginData = (await studentLoginRes.json()) as {
      success: boolean;
      token?: string;
      user?: { role: string; studentId?: string };
    };

    assert(
      studentLoginRes.status === 200 &&
        studentLoginData.success === true &&
        Boolean(studentLoginData.token) &&
        studentLoginData.user?.role === 'student' &&
        studentLoginData.user?.studentId === 'std-001',
      '2.1 Student login succeeds with server-issued token bound to std-001',
      `Status: ${studentLoginRes.status}, StudentId: ${studentLoginData.user?.studentId}`
    );
    student1Token = studentLoginData.token || '';

    // -----------------------------------------------------------------
    // 3. Invalid Credentials Rejection
    // -----------------------------------------------------------------
    const badTeacherRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'mohdshayau46@gmail.com',
        password: 'wrong-teacher-password',
        role: 'teacher'
      })
    });
    const badTeacherData = (await badTeacherRes.json()) as { success: boolean; token?: string };
    assert(
      badTeacherRes.status === 401 && badTeacherData.success === false && !badTeacherData.token,
      '3.1 Invalid teacher password returns 401 without token',
      `Status: ${badTeacherRes.status}`
    );

    const badStudentRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'std-001',
        password: 'wrong-student-password',
        role: 'student'
      })
    });
    assert(
      badStudentRes.status === 401,
      '3.2 Invalid student password returns 401',
      `Status: ${badStudentRes.status}`
    );

    const roleEscalationRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'std-001',
        password: process.env.STUDENT_PORTAL_DEFAULT_PASSWORD || 'student123',
        role: 'teacher'
      })
    });
    assert(
      roleEscalationRes.status === 401,
      '3.3 Student credentials rejected on teacher login role',
      `Status: ${roleEscalationRes.status}`
    );

    // -----------------------------------------------------------------
    // 4. Unauthorized Access Blocking (No Token)
    // -----------------------------------------------------------------
    const unauthPortal = await fetch(`${baseUrl}/api/student/portal-data`);
    assert(unauthPortal.status === 401, '4.1 Unauthenticated portal-data returns 401', `Status: ${unauthPortal.status}`);

    const unauthRoster = await fetch(`${baseUrl}/api/students/full-roster`);
    assert(unauthRoster.status === 401, '4.2 Unauthenticated full-roster returns 401', `Status: ${unauthRoster.status}`);

    const unauthMe = await fetch(`${baseUrl}/api/auth/me`);
    assert(unauthMe.status === 401, '4.3 Unauthenticated /api/auth/me returns 401', `Status: ${unauthMe.status}`);

    // -----------------------------------------------------------------
    // 5. Student Data Isolation
    // -----------------------------------------------------------------
    const ownPortalRes = await fetch(`${baseUrl}/api/student/portal-data`, {
      headers: { Authorization: `Bearer ${student1Token}` }
    });
    const ownPortalData = (await ownPortalRes.json()) as { student?: { id: string } };
    assert(
      ownPortalRes.status === 200 && ownPortalData.student?.id === 'std-001',
      '5.1 Student 1 can read own portal data',
      `Student ID: ${ownPortalData.student?.id}`
    );

    const snoopPortalRes = await fetch(`${baseUrl}/api/student/portal-data?studentId=std-002`, {
      headers: { Authorization: `Bearer ${student1Token}` }
    });
    assert(
      snoopPortalRes.status === 403,
      "5.2 Student 1 querying Student 2's portal-data is blocked with 403",
      `Status: ${snoopPortalRes.status}`
    );

    const snoopAttemptsRes = await fetch(`${baseUrl}/api/student/practice-attempts?studentId=std-002`, {
      headers: { Authorization: `Bearer ${student1Token}` }
    });
    assert(
      snoopAttemptsRes.status === 403,
      "5.3 Student 1 querying Student 2's practice attempts is blocked with 403",
      `Status: ${snoopAttemptsRes.status}`
    );

    const spoofPostAttemptRes = await fetch(`${baseUrl}/api/student/practice-attempts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`
      },
      body: JSON.stringify({
        studentId: 'std-002',
        surahNumber: 78,
        ayahStart: 1,
        ayahEnd: 5
      })
    });
    assert(
      spoofPostAttemptRes.status === 403,
      "5.4 Student 1 posting practice attempt under Student 2's ID is blocked with 403",
      `Status: ${spoofPostAttemptRes.status}`
    );

    const student2LoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'std-002',
        password: process.env.STUDENT_PORTAL_DEFAULT_PASSWORD || 'student123',
        role: 'student'
      })
    });
    const student2LoginData = (await student2LoginRes.json()) as { token?: string };
    const student2Token = student2LoginData.token || '';

    const createStd2AttemptRes = await fetch(`${baseUrl}/api/student/practice-attempts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`
      },
      body: JSON.stringify({
        studentId: 'std-002',
        surahNumber: 67,
        ayahStart: 1,
        ayahEnd: 5
      })
    });
    const createStd2AttemptData = (await createStd2AttemptRes.json()) as { attempt?: { id: string } };
    const std2AttemptId = createStd2AttemptData.attempt?.id || 'missing-id';

    const deleteOtherAttemptRes = await fetch(
      `${baseUrl}/api/student/practice-attempts/${encodeURIComponent(std2AttemptId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${student1Token}` }
      }
    );
    assert(
      deleteOtherAttemptRes.status === 403,
      "5.5 Student 1 deleting Student 2's practice attempt is blocked with 403",
      `Status: ${deleteOtherAttemptRes.status}`
    );

    // -----------------------------------------------------------------
    // 6. Teacher-Only Permissions Enforcement
    // -----------------------------------------------------------------
    const studentRosterRes = await fetch(`${baseUrl}/api/students/full-roster`, {
      headers: { Authorization: `Bearer ${student1Token}` }
    });
    assert(
      studentRosterRes.status === 403,
      '6.1 Student cannot access full student roster (403)',
      `Status: ${studentRosterRes.status}`
    );

    const teacherRosterRes = await fetch(`${baseUrl}/api/students/full-roster`, {
      headers: { Authorization: `Bearer ${teacherToken}` }
    });
    const teacherRosterData = (await teacherRosterRes.json()) as { success: boolean; students?: unknown[] };
    assert(
      teacherRosterRes.status === 200 && teacherRosterData.success === true && (teacherRosterData.students?.length || 0) > 0,
      '6.2 Teacher can access full student roster (200)',
      `Count: ${teacherRosterData.students?.length}`
    );

    const studentRecordMutateRes = await fetch(`${baseUrl}/api/student/records`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`
      },
      body: JSON.stringify({ studentId: 'std-001', grade: 'Mumtaz' })
    });
    assert(
      studentRecordMutateRes.status === 403,
      '6.3 Student cannot modify official student records (403)',
      `Status: ${studentRecordMutateRes.status}`
    );

    const studentTajweedReviewRes = await fetch(`${baseUrl}/api/teacher/tajweed-review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`
      },
      body: JSON.stringify({ attemptId: 'practice-init-001', issueId: 'x', action: 'confirm' })
    });
    assert(
      studentTajweedReviewRes.status === 403,
      '6.4 Student cannot call teacher tajweed-review endpoint (403)',
      `Status: ${studentTajweedReviewRes.status}`
    );

    const studentSpokenReviewRes = await fetch(`${baseUrl}/api/teacher/spoken-feedback-review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`
      },
      body: JSON.stringify({ attemptId: 'practice-init-001', action: 'approve' })
    });
    assert(
      studentSpokenReviewRes.status === 403,
      '6.5 Student cannot call teacher spoken-feedback-review endpoint (403)',
      `Status: ${studentSpokenReviewRes.status}`
    );

    // -----------------------------------------------------------------
    // 7. Token Validation (Tampered, Malformed, Expired, Production Guard)
    // -----------------------------------------------------------------
    const tamperedToken = `${student1Token.slice(0, -4)}XXXX`;
    const tamperedRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${tamperedToken}` }
    });
    assert(
      tamperedRes.status === 401,
      '7.1 Tampered HMAC token is rejected with 401',
      `Status: ${tamperedRes.status}`
    );

    const malformedRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer not-a-valid-token' }
    });
    assert(
      malformedRes.status === 401,
      '7.2 Malformed token is rejected with 401',
      `Status: ${malformedRes.status}`
    );

    const expiredToken = createAuthToken(
      {
        userId: 'std-001',
        email: 'ibrahim.rasheed@gmail.com',
        name: 'Abdullahi Ibrahim Rasheed',
        role: 'student',
        studentId: 'std-001',
        rollNumber: 1
      },
      -5000 // Expired 5s ago
    );
    const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` }
    });
    assert(
      expiredRes.status === 401,
      '7.3 Expired token is rejected with 401',
      `Status: ${expiredRes.status}`
    );

    // Verify production JWT_SECRET requirement
    const prevNodeEnv = process.env.NODE_ENV;
    const prevJwt = process.env.JWT_SECRET;
    let prodSecretThrew = false;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;
      getJwtSecret();
    } catch {
      prodSecretThrew = true;
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.JWT_SECRET = prevJwt;
    }
    assert(
      prodSecretThrew,
      '7.4 Production mode throws fatal error if JWT_SECRET is missing'
    );

    // -----------------------------------------------------------------
    // 8. Helmet Headers, Strict CORS Allowlist & Rate Limiting
    // -----------------------------------------------------------------
    const healthRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://almillahclassmanagement.vercel.app' }
    });
    assert(
      healthRes.headers.get('x-content-type-options') === 'nosniff' &&
        healthRes.headers.get('access-control-allow-origin') === 'https://almillahclassmanagement.vercel.app',
      '8.1 Helmet security headers and allowed CORS origin verified',
      `X-Content-Type-Options: ${healthRes.headers.get('x-content-type-options')}`
    );

    const disallowedOriginRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://unauthorized-origin.example.com' }
    });
    assert(
      disallowedOriginRes.status === 403,
      '8.2 Disallowed CORS origin is blocked with 403',
      `Status: ${disallowedOriginRes.status}`
    );

    // Verify login rate limiting on dedicated limited server instance
    const limitedApp = await createApp({
      attachVite: false,
      loginRateLimitMax: 2
    });
    const limitedServer = await new Promise<http.Server>((resolve) => {
      const srv = limitedApp.listen(0, '127.0.0.1', () => resolve(srv));
    });
    const limitedPort = (limitedServer.address() as AddressInfo).port;
    const limitedBase = `http://127.0.0.1:${limitedPort}`;
    try {
      await fetch(`${limitedBase}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: 'std-001', password: 'bad' })
      });
      await fetch(`${limitedBase}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: 'std-001', password: 'bad' })
      });
      const thirdAttempt = await fetch(`${limitedBase}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: 'std-001', password: 'bad' })
      });
      assert(
        thirdAttempt.status === 429,
        '8.3 Login rate limiter enforces 429 Too Many Requests after limit reached',
        `Status: ${thirdAttempt.status}`
      );
    } finally {
      await new Promise<void>((resolve) => limitedServer.close(() => resolve()));
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log('\n------------------------------------------------------');
  console.log(`Results: ${passedCount}/${totalCount} tests passed (${Math.round((passedCount / totalCount) * 100)}%)`);
  console.log('------------------------------------------------------\n');

  if (passedCount !== totalCount) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Auth & security test suite failed unexpectedly:', err);
  process.exit(1);
});
