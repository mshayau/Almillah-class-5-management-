import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { INITIAL_STUDENTS } from '../data/initialData';
import { Student } from '../types';

export type UserRole = 'head_teacher' | 'teacher' | 'admin' | 'student';

export interface TokenPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  studentId?: string;
  rollNumber?: number;
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export interface AuthenticatedUserRecord {
  userId: string;
  email: string;
  name: string;
  arabicName: string;
  role: UserRole;
  title: string;
  studentId?: string;
  rollNumber?: number;
}

export interface CredentialAuthResult {
  success: boolean;
  user?: AuthenticatedUserRecord;
  student?: Student;
  error?: string;
}

interface TeacherDirectoryEntry {
  userId: string;
  email: string;
  aliases: string[];
  name: string;
  arabicName: string;
  role: 'head_teacher' | 'admin';
  title: string;
  passwordHash: string;
}

// Pre-hashed salted scrypt credentials for seeded institutional accounts.
// Plaintext credentials are never stored in client code or frontend bundles.
const SEEDED_TEACHER_HASH =
  'scrypt$09dafe4177a78440e6c454ae97a42d43$aa9f11a1d191bb5d387e73307dd3c663f9fccf250c01fc4202eea429fffdb0504816d3a5f7e2b0f0f2f8051652f2ea23c6e96a4c78fb2f6b9eda3d4ce2bc470c';
const SEEDED_STUDENT_HASHES = [
  'scrypt$0ae9abd8b4bdfd2eba830530cdb4ab86$67a14eb624425a5e00fd69cf455e2366edf147b41bfe6020fef3d8eda3da2567c1f995ff313f7634dc7e58955a1524fbfd3b470f0e412e7804fd33abf2a33502',
  'scrypt$e385e40e26ea87f96a097fc721cdd567$0dbbd4bcd1e73ed4e0a5bd9377f6e3e00eb382b1a50c7df09e75084b6c86cba6678a6d89edeaffeaebf195b87765369c866ac87cdca5ef51de76b72188ea3c47'
];

const TEACHER_DIRECTORY: TeacherDirectoryEntry[] = [
  {
    userId: 'teacher-01',
    email: 'mohdshayau46@gmail.com',
    aliases: ['mohdshayau46@gmail.com', 'teacher'],
    name: "Ustadh Muhammad Shaya'u",
    arabicName: 'الشيخ أ. محمد شايعو',
    role: 'head_teacher',
    title: 'Class Five Supervisor & Qur’an Teacher',
    passwordHash: SEEDED_TEACHER_HASH
  },
  {
    userId: 'admin-01',
    email: 'admin@almillah.edu.ng',
    aliases: ['admin@almillah.edu.ng', 'admin'],
    name: 'Al-Millah Administration',
    arabicName: 'إدارة أكاديمية المِلَّة',
    role: 'admin',
    title: 'Academy System Administrator',
    passwordHash: SEEDED_TEACHER_HASH
  }
];

let devEphemeralJwtSecret: string | null = null;

/**
 * Resolves the HMAC signing key for auth tokens.
 * - Production: JWT_SECRET is strictly mandatory (>= 32 chars).
 * - Non-production: uses JWT_SECRET if set, otherwise generates an ephemeral
 *   random key per process (never a static hardcoded secret).
 */
export function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim() || '';
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    if (!configured || configured.length < 32) {
      throw new Error(
        'Fatal configuration error: JWT_SECRET environment variable is required in production and must be at least 32 characters.'
      );
    }
    return configured;
  }

  if (configured.length > 0) {
    return configured;
  }

  if (!devEphemeralJwtSecret) {
    devEphemeralJwtSecret = crypto.randomBytes(32).toString('hex');
  }
  return devEphemeralJwtSecret;
}

export function hashPassword(plainText: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainText, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyScryptHash(plainText: string, encodedHash: string): boolean {
  try {
    const parts = encodedHash.split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
      return false;
    }
    const [, salt, expectedHex] = parts;
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = crypto.scryptSync(plainText, salt, expectedBuf.length);
    if (expectedBuf.length !== actualBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createAuthToken(
  payload: Omit<TokenPayload, 'iat' | 'exp'>,
  ttlMs: number = 1000 * 60 * 60 * 24
): string {
  const secret = getJwtSecret();
  const now = Date.now();
  const fullPayload: TokenPayload = {
    ...payload,
    iat: now,
    exp: now + ttlMs
  };
  const base64 = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(base64).digest('base64url');
  return `${base64}.${signature}`;
}

export function verifyAuthToken(tokenString: string): TokenPayload | null {
  try {
    if (!tokenString || typeof tokenString !== 'string') {
      return null;
    }
    const parts = tokenString.split('.');
    if (parts.length !== 2) {
      return null;
    }
    const [base64, signature] = parts;
    if (!base64 || !signature) {
      return null;
    }

    const secret = getJwtSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(base64).digest('base64url');
    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(base64, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload || !payload.userId || !payload.role || typeof payload.exp !== 'number') {
      return null;
    }
    if (Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Authentication token required.'
    });
  }

  const token = authHeader.slice(7).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid or expired authentication token.'
    });
  }

  req.user = payload;
  next();
}

export function requireTeacherOrAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const user = req.user;
  if (!user || (user.role !== 'head_teacher' && user.role !== 'teacher' && user.role !== 'admin')) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Only authorized teachers or administrators can perform this action.'
    });
  }
  next();
}

function findStudentByIdentifier(cleanIdentifier: string): Student | undefined {
  return INITIAL_STUDENTS.find((s) => {
    const cleanId = s.id.toLowerCase();
    const compactId = cleanId.replace(/[^a-z0-9]/g, '');
    const institutionalEmail = `${compactId}@student.almillah.edu.ng`;
    const username = `student${s.rollNumber}`;
    return (
      cleanId === cleanIdentifier ||
      username === cleanIdentifier ||
      institutionalEmail === cleanIdentifier ||
      (s.parentEmail && s.parentEmail.toLowerCase() === cleanIdentifier) ||
      s.rollNumber.toString() === cleanIdentifier ||
      cleanIdentifier === `roll ${s.rollNumber}` ||
      cleanIdentifier === `roll #${s.rollNumber}`
    );
  });
}

function verifyTeacherPassword(entry: TeacherDirectoryEntry, cleanPass: string): boolean {
  const envHash = process.env.TEACHER_ADMIN_PASSWORD_HASH?.trim();
  if (envHash) {
    return verifyScryptHash(cleanPass, envHash);
  }
  const envPass = process.env.TEACHER_ADMIN_PASSWORD?.trim();
  if (envPass) {
    return timingSafeStringMatch(cleanPass, envPass);
  }
  return verifyScryptHash(cleanPass, entry.passwordHash);
}

function verifyStudentPassword(student: Student, cleanPass: string): boolean {
  const envHash = process.env.STUDENT_PORTAL_PASSWORD_HASH?.trim();
  if (envHash) {
    return verifyScryptHash(cleanPass, envHash);
  }
  const envPass = process.env.STUDENT_PORTAL_DEFAULT_PASSWORD?.trim();
  if (envPass) {
    return timingSafeStringMatch(cleanPass, envPass);
  }

  if (SEEDED_STUDENT_HASHES.some((hash) => verifyScryptHash(cleanPass, hash))) {
    return true;
  }

  // Per-student compact ID fallback (e.g. "std001" for std-001)
  const compactId = student.id.toLowerCase().replace(/[^a-z0-9]/g, '');
  return timingSafeStringMatch(cleanPass, compactId);
}

export function authenticateStudentAccount(
  identifier: string,
  passwordAttempt: string
): CredentialAuthResult {
  if (!identifier || !passwordAttempt) {
    return { success: false, error: 'Student ID or email, and password are required.' };
  }

  const cleanIdentifier = identifier.trim().toLowerCase();
  const cleanPass = passwordAttempt.trim();
  const student = findStudentByIdentifier(cleanIdentifier);

  if (!student) {
    return {
      success: false,
      error: 'Student record not found. Please verify your Student ID or Roll Number.'
    };
  }

  if (!verifyStudentPassword(student, cleanPass)) {
    return {
      success: false,
      error: 'Invalid credentials. Please verify your Student ID and password.'
    };
  }

  return {
    success: true,
    student,
    user: {
      userId: student.id,
      email: student.parentEmail || `${student.id}@student.almillah.edu.ng`,
      name: student.fullName,
      arabicName: student.arabicName,
      role: 'student',
      title: `Student • Class Five (Roll #${student.rollNumber})`,
      studentId: student.id,
      rollNumber: student.rollNumber
    }
  };
}

export function authenticateUserCredentials(
  identifier: string,
  password: string,
  preferredRole?: string
): CredentialAuthResult {
  if (!identifier || !password) {
    return { success: false, error: 'Identifier and password are required.' };
  }

  const cleanId = identifier.trim().toLowerCase();
  const cleanPass = password.trim();
  const envTeacherEmail = process.env.TEACHER_ADMIN_EMAIL?.trim().toLowerCase();

  // Check teacher directory first when requested or when identifier matches teacher/admin
  const matchedTeacher = TEACHER_DIRECTORY.find(
    (entry) =>
      entry.aliases.includes(cleanId) ||
      (envTeacherEmail && entry.userId === 'teacher-01' && cleanId === envTeacherEmail)
  );

  if (preferredRole === 'teacher' || preferredRole === 'admin') {
    if (!matchedTeacher || !verifyTeacherPassword(matchedTeacher, cleanPass)) {
      return { success: false, error: 'Invalid teacher credentials.' };
    }
    return {
      success: true,
      user: {
        userId: matchedTeacher.userId,
        email: envTeacherEmail && matchedTeacher.userId === 'teacher-01' ? envTeacherEmail : matchedTeacher.email,
        name: matchedTeacher.name,
        arabicName: matchedTeacher.arabicName,
        role: matchedTeacher.role,
        title: matchedTeacher.title
      }
    };
  }

  if (preferredRole === 'student') {
    return authenticateStudentAccount(cleanId, cleanPass);
  }

  if (matchedTeacher) {
    if (!verifyTeacherPassword(matchedTeacher, cleanPass)) {
      return { success: false, error: 'Invalid teacher credentials.' };
    }
    return {
      success: true,
      user: {
        userId: matchedTeacher.userId,
        email: matchedTeacher.email,
        name: matchedTeacher.name,
        arabicName: matchedTeacher.arabicName,
        role: matchedTeacher.role,
        title: matchedTeacher.title
      }
    };
  }

  return authenticateStudentAccount(cleanId, cleanPass);
}
