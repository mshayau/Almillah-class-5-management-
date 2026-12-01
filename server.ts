import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { INITIAL_STUDENTS, INITIAL_ANNOUNCEMENTS } from './src/data/initialData';
import { authenticateStudent } from './src/data/studentCredentials';
import { INITIAL_PRACTICE_ATTEMPTS } from './src/data/initialPracticeAttempts';
import { RecitationPracticeAttempt } from './src/types';
import { assessRecitationAttempt } from './src/server/recitationAssessmentService';
import { generateSpokenFeedbackForAttempt } from './src/server/spokenFeedbackService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = parseInt(process.env.PORT || '3000', 10);
const JWT_SECRET = process.env.JWT_SECRET || 'al_millah_academy_secure_signing_key_2026';

// In-memory token store / verification for server-side authorization enforcement
interface TokenPayload {
  userId: string;
  email: string;
  name: string;
  role: 'head_teacher' | 'teacher' | 'admin' | 'student';
  studentId?: string;
  rollNumber?: number;
  exp: number;
}

function createToken(payload: Omit<TokenPayload, 'exp'>): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24; // 24 hours
  const fullPayload: TokenPayload = { ...payload, exp };
  const json = JSON.stringify(fullPayload);
  const base64 = Buffer.from(json).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(base64).digest('base64url');
  return `${base64}.${signature}`;
}

function verifyToken(tokenString: string): TokenPayload | null {
  try {
    const parts = tokenString.split('.');
    if (parts.length !== 2) return null;
    const [base64, signature] = parts;
    const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(base64).digest('base64url');
    if (signature !== expectedSig) return null;
    const payload = JSON.parse(Buffer.from(base64, 'base64url').toString('utf8')) as TokenPayload;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

// Custom request interface
interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

// Server-side authorization middleware
function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Authentication token required.'
    });
  }

  const token = authHeader.split(' ')[1];
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid or expired authentication token.'
    });
  }

  req.user = payload;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // In-memory store for AI Recitation Tutor practice recordings
  let practiceAttempts: RecitationPracticeAttempt[] = [...INITIAL_PRACTICE_ATTEMPTS];

  // -------------------------------------------------------------------------
  // 1. AUTHENTICATION ENDPOINT
  // -------------------------------------------------------------------------
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { identifier, password, role } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        error: 'Identifier and password are required.'
      });
    }

    // A. Teacher / Supervisor Login
    if (role === 'teacher' || role === 'admin' || identifier.toLowerCase() === 'mohdshayau46@gmail.com') {
      if (
        (identifier.toLowerCase() === 'mohdshayau46@gmail.com' && password === 'mohd123') ||
        (identifier.toLowerCase() === 'admin@almillah.edu.ng' && password === 'mohd123')
      ) {
        const userPayload = {
          userId: 'teacher-01',
          email: 'mohdshayau46@gmail.com',
          name: "Ustadh Muhammad Shaya'u",
          role: 'head_teacher' as const
        };
        const token = createToken(userPayload);
        return res.json({
          success: true,
          token,
          user: {
            ...userPayload,
            arabicName: 'الشيخ أ. محمد شايعو',
            title: 'Class Five Supervisor & Qur’an Teacher',
            loginTime: new Date().toISOString()
          }
        });
      }

      return res.status(401).json({
        success: false,
        error: 'Invalid teacher credentials.'
      });
    }

    // B. Student Portal Login
    const authResult = authenticateStudent(identifier, password);
    if (!authResult.success || !authResult.student) {
      return res.status(401).json({
        success: false,
        error: authResult.error || 'Student authentication failed.'
      });
    }

    const student = authResult.student;
    const studentUser = {
      userId: student.id,
      email: student.parentEmail || `${student.id}@student.almillah.edu.ng`,
      name: student.fullName,
      role: 'student' as const,
      studentId: student.id,
      rollNumber: student.rollNumber
    };

    const token = createToken(studentUser);
    return res.json({
      success: true,
      token,
      user: {
        ...studentUser,
        arabicName: student.arabicName,
        title: `Student • Class Five (Roll #${student.rollNumber})`,
        loginTime: new Date().toISOString()
      }
    });
  });

  // -------------------------------------------------------------------------
  // 2. STUDENT PORTAL DATA ENDPOINT (STRICT DATA ISOLATION ENFORCEMENT)
  // -------------------------------------------------------------------------
  app.get('/api/student/portal-data', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    
    // Target student ID determination:
    // If the caller is a student, the server STRICTLY bounds the query to their own studentId!
    // Students can NEVER view or query another student's data.
    let targetStudentId = '';

    if (user.role === 'student') {
      if (!user.studentId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Missing student authorization context.'
        });
      }

      // Check if student attempted to query someone else via query param:
      if (req.query.studentId && req.query.studentId !== user.studentId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Access Denied. You are not authorized to access another student\'s records.'
        });
      }

      targetStudentId = user.studentId;
    } else {
      // Teacher or admin can specify studentId or defaults to first student
      targetStudentId = (req.query.studentId as string) || INITIAL_STUDENTS[0].id;
    }

    const student = INITIAL_STUDENTS.find(s => s.id === targetStudentId);
    if (!student) {
      return res.status(404).json({
        success: false,
        error: 'Student record not found.'
      });
    }

    // Return the authorized student dataset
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
      announcements: INITIAL_ANNOUNCEMENTS.filter(a => a.targetClass.includes('Five') || a.targetClass === 'All')
    });
  });

  // -------------------------------------------------------------------------
  // 3. SERVER-SIDE PERMISSION ENFORCEMENT: PREVENT RECORD MODIFICATION BY STUDENTS
  // -------------------------------------------------------------------------
  app.all('/api/student/records*', requireAuth, (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const user = req.user!;
    // Requirement 9: Do not allow students to modify teacher-approved results
    if (user.role === 'student' && req.method !== 'GET') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Students are not authorized to alter teacher-approved marks, targets, or recitation records.'
      });
    }
    next();
  });

  // -------------------------------------------------------------------------
  // 4. SERVER-SIDE PERMISSION ENFORCEMENT: PREVENT STUDENT ROSTER SNOOPING
  // -------------------------------------------------------------------------
  app.get('/api/students/full-roster', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    // Requirement 2: Allow each student to view only their own authorized information.
    if (user.role === 'student') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Students cannot access the full private student roster.'
      });
    }

    return res.json({
      success: true,
      students: INITIAL_STUDENTS
    });
  });

  // -------------------------------------------------------------------------
  // 5. AI RECITATION TUTOR PRACTICE ATTEMPTS (DATA PRIVACY & STRICT ISOLATION)
  // -------------------------------------------------------------------------
  // A. Fetch Practice Attempts (Students only see their own recordings)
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
      targetStudentId = user.studentId;
    } else {
      targetStudentId = (req.query.studentId as string) || '';
    }

    const filtered = targetStudentId
      ? practiceAttempts.filter(a => a.studentId === targetStudentId)
      : practiceAttempts;

    return res.json({
      success: true,
      attempts: filtered,
      count: filtered.length
    });
  });

  // B. Save a New Recitation Practice Attempt
  app.post('/api/student/practice-attempts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const body = req.body;

    // Enforce student identity binding
    let studentId = '';
    let studentName = '';

    if (user.role === 'student') {
      if (!user.studentId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Missing student context.'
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
      totalAyahs: Number(body.totalAyahs || (Number(body.ayahEnd) - Number(body.ayahStart) + 1)),
      audioUrl: body.audioUrl || undefined,
      audioMimeType: body.audioMimeType || 'audio/webm',
      durationSeconds: Number(body.durationSeconds || 0),
      recordedAt: new Date().toISOString(),
      status: body.status || 'submitted_for_review',
      statusLabelEn: body.status === 'recorded' 
        ? 'Recorded (Draft / Ready to Submit)' 
        : 'Submitted for Assessment & Review',
      statusLabelAr: body.status === 'recorded'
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

  // C. Delete Practice Attempt (Student can only delete their own attempt)
  app.delete('/api/student/practice-attempts/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const { id } = req.params;

    const attemptIndex = practiceAttempts.findIndex(a => a.id === id);
    if (attemptIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Practice recording attempt not found.'
      });
    }

    const targetAttempt = practiceAttempts[attemptIndex];

    // Security check: If student, ensure they own this attempt!
    if (user.role === 'student' && targetAttempt.studentId !== user.studentId) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: You cannot delete another student\'s practice recordings.'
      });
    }

    practiceAttempts.splice(attemptIndex, 1);

    return res.json({
      success: true,
      message: 'Practice attempt deleted successfully.',
      deletedId: id
    });
  });

  // D. AI Recitation Assessment Endpoint
  app.post('/api/student/assess-recitation', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.user!;
      const body = req.body;

      let studentId = '';
      if (user.role === 'student') {
        if (!user.studentId) {
          return res.status(403).json({ success: false, error: 'Forbidden: Missing student context.' });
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

      // If attemptId is provided, verify ownership
      let targetAttempt: RecitationPracticeAttempt | undefined = undefined;
      if (body.attemptId) {
        targetAttempt = practiceAttempts.find(a => a.id === body.attemptId);
        if (targetAttempt && user.role === 'student' && targetAttempt.studentId !== user.studentId) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: You cannot assess another student\'s recording.'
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

      // If attached to an existing attempt, persist assessment onto it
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
    } catch (err: unknown) {
      console.error('Recitation assessment error:', err);
      const e = err as { message?: string };
      return res.status(500).json({
        success: false,
        error: e.message || 'Internal error processing recitation assessment.'
      });
    }
  });

  // E. TEACHER TAJWEED & MAKHARIJ REVIEW ENDPOINTS (HUMAN-IN-THE-LOOP AUTHORITY)
  // 1. Review/Confirm/Amend/Reject an AI Tajweed Observation
  app.post('/api/teacher/tajweed-review', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    if (user.role === 'student') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Only authorized Qur’an teachers and supervisors can review and confirm Tajweed observations.'
      });
    }

    const { attemptId, issueId, action, amendedNote, teacherOverallFeedback } = req.body;
    if (!attemptId || !issueId || !action) {
      return res.status(400).json({
        success: false,
        error: 'attemptId, issueId, and action (confirm | amend | reject) are required.'
      });
    }

    const attempt = practiceAttempts.find(a => a.id === attemptId);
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

    const issue = tajweed.issues.find(i => i.id === issueId);
    if (!issue) {
      return res.status(404).json({
        success: false,
        error: 'Tajweed observation issue not found.'
      });
    }

    // Apply teacher judgment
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

    // Recalculate verification counters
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

    // Keep synchronization
    attempt.tajweedAssessment = tajweed;
    if (attempt.assessment) {
      attempt.assessment.tajweed = tajweed;
    }

    return res.json({
      success: true,
      message: `Tajweed observation ${action}ed successfully by ${reviewerName}.`,
      tajweed
    });
  });

  // 2. Add Custom Qualified Teacher Observation to Practice Attempt
  app.post('/api/teacher/tajweed-add-observation', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    if (user.role === 'student') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Only authorized Qur’an teachers can add qualified Tajweed observations.'
      });
    }

    const { attemptId, category, word, ayahNumber, specificRuleEn, specificRuleAr, explanationEn, explanationAr, recommendedPracticeEn, recommendedPracticeAr } = req.body;
    if (!attemptId || !category || !word) {
      return res.status(400).json({
        success: false,
        error: 'attemptId, category, and word are required.'
      });
    }

    const attempt = practiceAttempts.find(a => a.id === attemptId);
    if (!attempt) {
      return res.status(404).json({ success: false, error: 'Practice attempt not found.' });
    }

    let tajweed = attempt.tajweedAssessment || attempt.assessment?.tajweed;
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
  });

  // -------------------------------------------------------------------------
  // F. SPOKEN AI VOICE NOTE FEEDBACK ENDPOINTS
  // -------------------------------------------------------------------------
  // 1. Generate / Regenerate Spoken AI Feedback for a Practice Attempt
  app.post('/api/student/generate-spoken-feedback', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.user!;
      const { attemptId, preferredVoice, forceBrowserFallback } = req.body;

      if (!attemptId) {
        return res.status(400).json({ success: false, error: 'attemptId is required.' });
      }

      const attempt = practiceAttempts.find(a => a.id === attemptId);
      if (!attempt) {
        return res.status(404).json({ success: false, error: 'Practice attempt not found.' });
      }

      if (user.role === 'student' && attempt.studentId !== user.studentId) {
        return res.status(403).json({ success: false, error: 'Forbidden: Cannot access another student\'s feedback.' });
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
    } catch (err: unknown) {
      console.error('Error generating spoken feedback:', err);
      const e = err as { message?: string };
      return res.status(500).json({
        success: false,
        error: e.message || 'Internal error generating spoken feedback.'
      });
    }
  });

  // 2. Teacher Review / Approval for Spoken AI Feedback
  app.post('/api/teacher/spoken-feedback-review', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    if (user.role === 'student') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Only authorized teachers can review spoken feedback.'
      });
    }

    const { attemptId, action, teacherNote } = req.body;
    if (!attemptId || !action) {
      return res.status(400).json({ success: false, error: 'attemptId and action are required.' });
    }

    const attempt = practiceAttempts.find(a => a.id === attemptId);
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
  });

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      app: 'Al-Millah Academy Class Management & Student Portal',
      timestamp: new Date().toISOString()
    });
  });

  // -------------------------------------------------------------------------
  // 5. STATIC FILES / VITE DEV MIDDLEWARE
  // -------------------------------------------------------------------------
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Al-Millah Academy] Server is actively listening on port ${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
