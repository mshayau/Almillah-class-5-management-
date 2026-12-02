import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import { INITIAL_STUDENTS, INITIAL_ANNOUNCEMENTS } from '../data/initialData';
import { INITIAL_PRACTICE_ATTEMPTS } from '../data/initialPracticeAttempts';
import { RecitationPracticeAttempt } from '../types';
import { assessRecitationAttempt } from './recitationAssessmentService';
import { generateSpokenFeedbackForAttempt } from './spokenFeedbackService';
import {
  AuthenticatedRequest,
  authenticateUserCredentials,
  createAuthToken,
  getJwtSecret,
  requireAuth,
  requireTeacherOrAdmin
} from './authService';
import { checkDatabaseHealth } from './db';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

export interface CreateAppOptions {
  attachVite?: boolean;
  loginRateLimitMax?: number;
  aiRateLimitMax?: number;
}

export function buildAllowedOrigins(): string[] {
  const configured = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : [];

  const appUrl = process.env.APP_URL?.trim();
  const baseDefaults = [
    'https://almillahclassmanagement.vercel.app',
    'https://localhost',
    'capacitor://localhost',
    'http://localhost'
  ];

  const devDefaults =
    process.env.NODE_ENV === 'production'
      ? []
      : [
          'http://localhost:3000',
          'http://127.0.0.1:3000',
          'http://localhost:5173',
          'http://127.0.0.1:5173'
        ];

  const merged = [...configured, ...(appUrl ? [appUrl] : []), ...baseDefaults, ...devDefaults];
  return Array.from(new Set(merged));
}

export async function createApp(options: CreateAppOptions = {}): Promise<Express> {
  // Enforce JWT_SECRET validation on startup (fails fast in production if missing/weak)
  getJwtSecret();

  const isProduction = process.env.NODE_ENV === 'production';
  const app = express();

  app.set('trust proxy', 1);

  // 1. Security Headers via Helmet
  app.use(
    helmet({
      contentSecurityPolicy: isProduction ? undefined : false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  // 2. Environment-Based CORS Origin Allowlist
  const allowedOrigins = buildAllowedOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          // Allow same-origin / server-to-server / native clients without Origin header
          return callback(null, true);
        }
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS_ORIGIN_NOT_ALLOWED'));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: false,
      maxAge: 86400
    })
  );

  app.use(express.json({ limit: '25mb' }));

  // 3. Rate Limiting for Authentication & AI Endpoints
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: options.loginRateLimitMax ?? 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: 'Too many login attempts. Please wait a few minutes before trying again.'
    }
  });

  const aiEndpointLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: options.aiRateLimitMax ?? 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: 'Too many AI recitation requests. Please wait a few minutes before trying again.'
    }
  });

  // Temporary in-memory practice attempt state until Phase 1B PostgreSQL pool integration
  const practiceAttempts: RecitationPracticeAttempt[] = INITIAL_PRACTICE_ATTEMPTS.map((attempt) => ({
    ...attempt
  }));

  // -------------------------------------------------------------------------
  // 1. AUTHENTICATION ENDPOINTS
  // -------------------------------------------------------------------------
  app.post('/api/auth/login', loginLimiter, (req: Request, res: Response) => {
    const { identifier, password, role } = req.body || {};

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        error: 'Identifier and password are required.'
      });
    }

    const authResult = authenticateUserCredentials(String(identifier), String(password), role);
    if (!authResult.success || !authResult.user) {
      return res.status(401).json({
        success: false,
        error: authResult.error || 'Invalid credentials.'
      });
    }

    const userRecord = authResult.user;
    const token = createAuthToken({
      userId: userRecord.userId,
      email: userRecord.email,
      name: userRecord.name,
      role: userRecord.role,
      studentId: userRecord.studentId,
      rollNumber: userRecord.rollNumber
    });

    return res.json({
      success: true,
      token,
      user: {
        ...userRecord,
        loginTime: new Date().toISOString()
      }
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    return res.json({
      success: true,
      user: {
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
        studentId: user.studentId,
        rollNumber: user.rollNumber
      }
    });
  });

  // -------------------------------------------------------------------------
  // 2. STUDENT PORTAL DATA ENDPOINT (STRICT DATA ISOLATION ENFORCEMENT)
  // -------------------------------------------------------------------------
  app.get('/api/student/portal-data', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    let targetStudentId = '';

    if (user.role === 'student') {
      if (!user.studentId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Missing student authorization context.'
        });
      }

      if (req.query.studentId && req.query.studentId !== user.studentId) {
        return res.status(403).json({
          success: false,
          error: "Forbidden: Access Denied. You are not authorized to access another student's records."
        });
      }

      targetStudentId = user.studentId;
    } else {
      targetStudentId = (req.query.studentId as string) || INITIAL_STUDENTS[0].id;
    }

    const student = INITIAL_STUDENTS.find((s) => s.id === targetStudentId);
    if (!student) {
      return res.status(404).json({
        success: false,
        error: 'Student record not found.'
      });
    }

    return res.json({
      success: true,
      student: {
        id: student.id,
        rollNumber: student.rollNumber,
        fullName: student.fullName,
        arabicName: student.arabicName,
        className: 'Class Five (Boys)',
        group: student.group,
        currentJuz: student.currentJuz,
        totalMemorizedJuz: student.totalMemorizedJuz,
        avatarUrl: student.avatarUrl,
        enrollmentStatus: student.enrollmentStatus,
        parentName: student.parentName,
        parentPhone: student.parentPhone,
        notes: student.notes
      },
      currentSession: {
        sessionId: 'session-2026-2027',
        name: '2026/2027',
        activeTerm: {
          id: 'term-1-2026-2027',
          name: 'First Term (Autumn)',
          nameAr: 'الفصل الدراسي الأول (الخريف)',
          currentWeekNumber: 2
        }
      },
      announcements: INITIAL_ANNOUNCEMENTS.filter(
        (a) => a.targetClass.includes('Five') || a.targetClass === 'All'
      )
    });
  });

  // -------------------------------------------------------------------------
  // 3. SERVER-SIDE PERMISSION ENFORCEMENT: PREVENT RECORD MODIFICATION BY STUDENTS
  // -------------------------------------------------------------------------
  app.all('/api/student/records*', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    if (user.role === 'student' && req.method !== 'GET') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Students are not authorized to alter teacher-approved marks, targets, or recitation records.'
      });
    }

    if (user.role === 'student' && req.query.studentId && req.query.studentId !== user.studentId) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: You are not authorized to access another student's records."
      });
    }

    const targetId =
      user.role === 'student' ? user.studentId : (req.query.studentId as string) || INITIAL_STUDENTS[0].id;
    return res.json({
      success: true,
      studentId: targetId,
      readOnly: user.role === 'student'
    });
  });

  // -------------------------------------------------------------------------
  // 4. SERVER-SIDE PERMISSION ENFORCEMENT: PREVENT STUDENT ROSTER SNOOPING
  // -------------------------------------------------------------------------
  app.get(
    '/api/students/full-roster',
    requireAuth,
    requireTeacherOrAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      return res.json({
        success: true,
        students: INITIAL_STUDENTS
      });
    }
  );

  // -------------------------------------------------------------------------
  // 5. AI RECITATION TUTOR PRACTICE ATTEMPTS (DATA PRIVACY & STRICT ISOLATION)
  // -------------------------------------------------------------------------
  app.get('/api/student/practice-attempts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    let targetStudentId = '';

    if (user.role === 'student') {
      if (!user.studentId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Missing student authorization context.'
        });
      }
      if (req.query.studentId && req.query.studentId !== user.studentId) {
        return res.status(403).json({
          success: false,
          error: "Forbidden: You are not authorized to view another student's practice attempts."
        });
      }
      targetStudentId = user.studentId;
    } else {
      targetStudentId = (req.query.studentId as string) || '';
    }

    const filtered = targetStudentId
      ? practiceAttempts.filter((a) => a.studentId === targetStudentId)
      : practiceAttempts;

    return res.json({
      success: true,
      attempts: filtered,
      count: filtered.length
    });
  });

  app.post('/api/student/practice-attempts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const body = req.body || {};

    let studentId = '';
    let studentName = '';

    if (user.role === 'student') {
      if (!user.studentId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Missing student context.'
        });
      }
      if (body.studentId && body.studentId !== user.studentId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Students can only submit practice attempts for their own account.'
        });
      }
      studentId = user.studentId;
      studentName = user.name;
    } else {
      studentId = body.studentId || INITIAL_STUDENTS[0].id;
      studentName = body.studentName || INITIAL_STUDENTS[0].fullName;
    }

    if (!body.surahNumber || !body.ayahStart || !body.ayahEnd) {
      return res.status(400).json({
        success: false,
        error: 'Missing required passage specifications (surahNumber, ayahStart, ayahEnd).'
      });
    }

    const newAttempt: RecitationPracticeAttempt = {
      id: `practice-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      studentId,
      studentName,
      surahNumber: Number(body.surahNumber),
      surahName: body.surahName || `Surah ${body.surahNumber}`,
      surahArabicName: body.surahArabicName || '',
      ayahStart: Number(body.ayahStart),
      ayahEnd: Number(body.ayahEnd),
      startPage: Number(body.startPage || 1),
      endPage: Number(body.endPage || 1),
      totalAyahs: Number(body.totalAyahs || Number(body.ayahEnd) - Number(body.ayahStart) + 1),
      audioUrl: body.audioUrl || undefined,
      audioMimeType: body.audioMimeType || 'audio/webm',
      durationSeconds: Number(body.durationSeconds || 0),
      recordedAt: new Date().toISOString(),
      status: body.status || 'submitted_for_review',
      statusLabelEn:
        body.status === 'recorded'
          ? 'Recorded (Draft / Ready to Submit)'
          : 'Submitted for Assessment & Review',
      statusLabelAr:
        body.status === 'recorded'
          ? 'مسجل (مسودة / جاهز للإرسال)'
          : 'تم الإرسال للتقييم ومراجعة المعلم',
      weeklyTargetId: body.weeklyTargetId,
      notes: body.notes || '',
      studentConsentGranted: Boolean(body.studentConsentGranted ?? true),
      retentionNoticeAcknowledged: Boolean(body.retentionNoticeAcknowledged ?? true)
    };

    practiceAttempts.unshift(newAttempt);

    return res.status(201).json({
      success: true,
      message: 'Practice recitation attempt saved successfully.',
      attempt: newAttempt
    });
  });

  app.delete('/api/student/practice-attempts/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const { id } = req.params;

    const attemptIndex = practiceAttempts.findIndex((a) => a.id === id);
    if (attemptIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Practice recording attempt not found.'
      });
    }

    const targetAttempt = practiceAttempts[attemptIndex];
    if (user.role === 'student' && targetAttempt.studentId !== user.studentId) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: You cannot delete another student's practice recordings."
      });
    }

    practiceAttempts.splice(attemptIndex, 1);

    return res.json({
      success: true,
      message: 'Practice attempt deleted successfully.',
      deletedId: id
    });
  });

  app.post(
    '/api/student/assess-recitation',
    requireAuth,
    aiEndpointLimiter,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const user = req.user!;
        const body = req.body || {};

        let studentId = '';
        if (user.role === 'student') {
          if (!user.studentId) {
            return res.status(403).json({ success: false, error: 'Forbidden: Missing student context.' });
          }
          if (body.studentId && body.studentId !== user.studentId) {
            return res.status(403).json({
              success: false,
              error: 'Forbidden: Students can only assess their own recitation attempts.'
            });
          }
          studentId = user.studentId;
        } else {
          studentId = body.studentId || INITIAL_STUDENTS[0].id;
        }

        if (!body.surahNumber || !body.ayahStart || !body.ayahEnd) {
          return res.status(400).json({
            success: false,
            error: 'Missing required passage specifications (surahNumber, ayahStart, ayahEnd).'
          });
        }

        let targetAttempt: RecitationPracticeAttempt | undefined;
        if (body.attemptId) {
          targetAttempt = practiceAttempts.find((a) => a.id === body.attemptId);
          if (targetAttempt && user.role === 'student' && targetAttempt.studentId !== user.studentId) {
            return res.status(403).json({
              success: false,
              error: "Forbidden: You cannot assess another student's recording."
            });
          }
        }

        const audioBase64 = body.audioBase64 || targetAttempt?.audioUrl || body.audioUrl || '';
        const audioMimeType = body.audioMimeType || targetAttempt?.audioMimeType || 'audio/webm';
        const durationSeconds = Number(body.durationSeconds || targetAttempt?.durationSeconds || 0);

        const assessment = await assessRecitationAttempt({
          studentId,
          attemptId: body.attemptId,
          surahNumber: Number(body.surahNumber),
          ayahStart: Number(body.ayahStart),
          ayahEnd: Number(body.ayahEnd),
          audioBase64,
          audioMimeType,
          durationSeconds
        });

        if (targetAttempt) {
          targetAttempt.assessment = assessment;
          if (assessment.tajweed) {
            targetAttempt.tajweedAssessment = assessment.tajweed;
          }
          if (assessment.spokenFeedback) {
            targetAttempt.spokenFeedback = assessment.spokenFeedback;
          }
        }

        return res.json({
          success: true,
          assessment
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  // -------------------------------------------------------------------------
  // 6. TEACHER TAJWEED & MAKHARIJ REVIEW ENDPOINTS (TEACHER/ADMIN ONLY)
  // -------------------------------------------------------------------------
  app.post(
    '/api/teacher/tajweed-review',
    requireAuth,
    requireTeacherOrAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.user!;
      const { attemptId, issueId, action, amendedNote, teacherOverallFeedback } = req.body || {};

      if (!attemptId || !issueId || !action) {
        return res.status(400).json({
          success: false,
          error: 'attemptId, issueId, and action (confirm | amend | reject) are required.'
        });
      }

      const attempt = practiceAttempts.find((a) => a.id === attemptId);
      if (!attempt) {
        return res.status(404).json({
          success: false,
          error: 'Practice recording attempt not found.'
        });
      }

      const tajweed = attempt.tajweedAssessment || attempt.assessment?.tajweed;
      if (!tajweed) {
        return res.status(404).json({
          success: false,
          error: 'No Tajweed assessment found on this practice attempt.'
        });
      }

      const issue = tajweed.issues.find((i) => i.id === issueId);
      if (!issue) {
        return res.status(404).json({
          success: false,
          error: 'Tajweed observation issue not found.'
        });
      }

      const reviewerName = user.name || "Ustadh Muhammad Shaya'u";
      const nowIso = new Date().toISOString();

      if (action === 'confirm') {
        issue.teacherReviewStatus = 'confirmed_by_teacher';
      } else if (action === 'amend') {
        issue.teacherReviewStatus = 'amended_by_teacher';
        if (amendedNote) issue.teacherAmendedNote = amendedNote;
      } else if (action === 'reject') {
        issue.teacherReviewStatus = 'rejected_by_teacher';
        if (amendedNote) issue.teacherAmendedNote = amendedNote;
      }

      issue.reviewedByTeacherName = reviewerName;
      issue.reviewedAt = nowIso;

      let confirmed = 0;
      let amended = 0;
      let rejected = 0;

      for (const iss of tajweed.issues) {
        if (iss.teacherReviewStatus === 'confirmed_by_teacher') confirmed++;
        else if (iss.teacherReviewStatus === 'amended_by_teacher') amended++;
        else if (iss.teacherReviewStatus === 'rejected_by_teacher') rejected++;
      }

      tajweed.confirmedCount = confirmed;
      tajweed.amendedCount = amended;
      tajweed.rejectedCount = rejected;
      tajweed.teacherReviewedCount = confirmed + amended + rejected;
      tajweed.isTeacherReviewed = true;
      tajweed.teacherReviewerName = reviewerName;
      if (teacherOverallFeedback) {
        tajweed.teacherOverallFeedback = teacherOverallFeedback;
        attempt.teacherFeedback = teacherOverallFeedback;
      }

      attempt.tajweedAssessment = tajweed;
      if (attempt.assessment) {
        attempt.assessment.tajweed = tajweed;
      }

      return res.json({
        success: true,
        message: `Tajweed observation ${action}ed successfully by ${reviewerName}.`,
        tajweed
      });
    }
  );

  app.post(
    '/api/teacher/tajweed-add-observation',
    requireAuth,
    requireTeacherOrAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.user!;
      const {
        attemptId,
        category,
        word,
        ayahNumber,
        specificRuleEn,
        specificRuleAr,
        explanationEn,
        explanationAr,
        recommendedPracticeEn,
        recommendedPracticeAr
      } = req.body || {};

      if (!attemptId || !category || !word) {
        return res.status(400).json({
          success: false,
          error: 'attemptId, category, and word are required.'
        });
      }

      const attempt = practiceAttempts.find((a) => a.id === attemptId);
      if (!attempt) {
        return res.status(404).json({ success: false, error: 'Practice attempt not found.' });
      }

      const tajweed = attempt.tajweedAssessment || attempt.assessment?.tajweed;
      if (!tajweed) {
        return res.status(400).json({ success: false, error: 'Practice attempt has not been assessed yet.' });
      }

      const reviewerName = user.name || "Ustadh Muhammad Shaya'u";
      const newIssue = {
        id: `teacher-iss-${Date.now()}`,
        surahNumber: attempt.surahNumber,
        ayahNumber: Number(ayahNumber || attempt.ayahStart),
        word,
        category,
        categoryLabelEn: category,
        categoryLabelAr: category,
        specificRuleEn: specificRuleEn || 'Teacher Qualified Observation',
        specificRuleAr: specificRuleAr || 'ملاحظة توجيهية معتمدة من المعلم',
        confidence: 'definite' as const,
        confidenceScore: 1.0,
        isSuspected: false,
        detectedVarianceEn: 'Direct acoustic observation by supervising teacher',
        detectedVarianceAr: 'ملاحظة صوتية مباشرة من الشيخ المشرف',
        explanationEn: explanationEn || 'Teacher direct Tajweed guidance.',
        explanationAr: explanationAr || 'توجيه تجويدي مباشر من المعلم.',
        recommendedPracticeEn: recommendedPracticeEn || 'Repeat and rehearse with supervising teacher.',
        recommendedPracticeAr: recommendedPracticeAr || 'التكرار والمشافهة مع المشرف.',
        teacherReviewStatus: 'confirmed_by_teacher' as const,
        reviewedByTeacherName: reviewerName,
        reviewedAt: new Date().toISOString()
      };

      tajweed.issues.unshift(newIssue);
      tajweed.totalObservations = tajweed.issues.length;
      tajweed.confirmedCount++;
      tajweed.teacherReviewedCount++;
      tajweed.isTeacherReviewed = true;
      tajweed.teacherReviewerName = reviewerName;

      attempt.tajweedAssessment = tajweed;
      if (attempt.assessment) attempt.assessment.tajweed = tajweed;

      return res.json({
        success: true,
        message: 'Teacher observation added and confirmed successfully.',
        tajweed
      });
    }
  );

  // -------------------------------------------------------------------------
  // 7. SPOKEN AI VOICE NOTE FEEDBACK ENDPOINTS
  // -------------------------------------------------------------------------
  app.post(
    '/api/student/generate-spoken-feedback',
    requireAuth,
    aiEndpointLimiter,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const user = req.user!;
        const { attemptId, preferredVoice, forceBrowserFallback } = req.body || {};

        if (!attemptId) {
          return res.status(400).json({ success: false, error: 'attemptId is required.' });
        }

        const attempt = practiceAttempts.find((a) => a.id === attemptId);
        if (!attempt) {
          return res.status(404).json({ success: false, error: 'Practice attempt not found.' });
        }

        if (user.role === 'student' && attempt.studentId !== user.studentId) {
          return res.status(403).json({
            success: false,
            error: "Forbidden: Cannot access another student's feedback."
          });
        }

        if (!attempt.assessment) {
          return res.status(400).json({
            success: false,
            error: 'Practice attempt has not been assessed yet. Please run assessment first.'
          });
        }

        const spokenFeedback = await generateSpokenFeedbackForAttempt({
          attemptId: attempt.id,
          studentId: attempt.studentId,
          studentName: attempt.studentName || user.name,
          surahNumber: attempt.surahNumber,
          ayahStart: attempt.ayahStart,
          ayahEnd: attempt.ayahEnd,
          memorization: attempt.assessment,
          tajweed: attempt.tajweedAssessment || attempt.assessment.tajweed,
          preferredVoice: preferredVoice || 'Kore',
          forceBrowserFallback: Boolean(forceBrowserFallback)
        });

        attempt.spokenFeedback = spokenFeedback;
        if (attempt.assessment) {
          attempt.assessment.spokenFeedback = spokenFeedback;
        }

        return res.json({
          success: true,
          message: 'Spoken AI feedback generated successfully.',
          spokenFeedback
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  app.post(
    '/api/teacher/spoken-feedback-review',
    requireAuth,
    requireTeacherOrAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.user!;
      const { attemptId, action, teacherNote } = req.body || {};
      if (!attemptId || !action) {
        return res.status(400).json({ success: false, error: 'attemptId and action are required.' });
      }

      const attempt = practiceAttempts.find((a) => a.id === attemptId);
      if (!attempt) {
        return res.status(404).json({ success: false, error: 'Practice attempt not found.' });
      }

      const feedback = attempt.spokenFeedback || attempt.assessment?.spokenFeedback;
      if (!feedback) {
        return res.status(404).json({ success: false, error: 'No spoken feedback found for this attempt.' });
      }

      const reviewerName = user.name || "Ustadh Muhammad Shaya'u";
      feedback.teacherReviewStatus = action === 'approve' ? 'approved_by_teacher' : 'amended_by_teacher';
      if (teacherNote) feedback.teacherNote = teacherNote;
      feedback.reviewedByTeacherName = reviewerName;
      feedback.reviewedAt = new Date().toISOString();

      attempt.spokenFeedback = feedback;
      if (attempt.assessment) {
        attempt.assessment.spokenFeedback = feedback;
      }

      return res.json({
        success: true,
        message: `Spoken feedback successfully ${action === 'approve' ? 'approved' : 'amended'} by ${reviewerName}.`,
        spokenFeedback: feedback
      });
    }
  );

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      app: 'Al-Millah Academy Class Management & Student Portal',
      timestamp: new Date().toISOString()
    });
  });

  // Safe PostgreSQL connectivity health check (does not expose credentials or schema data)
  app.get('/api/health/db', async (_req: Request, res: Response) => {
    const health = await checkDatabaseHealth();
    const statusCode = health.connected ? 200 : 503;
    return res.status(statusCode).json(health);
  });

  // -------------------------------------------------------------------------
  // 8. STATIC FILES / VITE DEV MIDDLEWARE
  // -------------------------------------------------------------------------
  if (options.attachVite !== false) {
    if (isProduction) {
      app.use(express.static(path.resolve(ROOT_DIR, 'dist')));
      app.get('*', (req: Request, res: Response, next: NextFunction) => {
        if (req.path.startsWith('/api/')) {
          return next();
        }
        return res.sendFile(path.resolve(ROOT_DIR, 'dist', 'index.html'));
      });
    } else {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa'
      });
      app.use(vite.middlewares);
    }
  }

  // API 404 fallback
  app.use('/api', (_req: Request, res: Response) => {
    return res.status(404).json({
      success: false,
      error: 'API endpoint not found.'
    });
  });

  // Global Safe Error Handler (suppresses internal details & stack traces in production)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const errorObj = err as { message?: string; status?: number; type?: string };

    if (errorObj?.message === 'CORS_ORIGIN_NOT_ALLOWED') {
      return res.status(403).json({
        success: false,
        error: 'Origin not allowed by CORS policy.'
      });
    }

    if (errorObj?.type === 'entity.parse.failed') {
      return res.status(400).json({
        success: false,
        error: 'Invalid JSON request payload.'
      });
    }

    if (process.env.NODE_ENV !== 'production') {
      console.error('[Al-Millah Server Error]', err);
    } else {
      console.error('[Al-Millah Server Error]', errorObj?.message || 'Unexpected error');
    }

    const status = typeof errorObj?.status === 'number' && errorObj.status >= 400 ? errorObj.status : 500;
    return res.status(status).json({
      success: false,
      error:
        process.env.NODE_ENV === 'production'
          ? 'An internal server error occurred.'
          : errorObj?.message || 'An internal server error occurred.'
    });
  });

  return app;
}
