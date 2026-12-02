-- =====================================================================
-- Al-Millah Academy Class Management System — Phase 1A PostgreSQL Extensions
-- Target Engine: PostgreSQL 14+
-- Purpose: Additive, zero-data-loss schema preparation for:
--   1. Server-side user authentication & role-based access control (RBAC)
--   2. Academic sessions & terms
--   3. Student weekly Qur'an targets, ranges, and audit trails
--   4. Daily memorization entries & audit records
--   5. Daily evaluations & behavior notes
--   6. AI Recitation Tutor practice attempts (replacing server RAM store)
-- =====================================================================

-- Note: Keep existing tables from schema.sql intact:
--   students, memorization_records, attendance, daily_activities,
--   announcements, announcement_parents, weekly_reports.

-- ---------------------------------------------------------------------
-- 1. EXTEND EXISTING `students` TABLE (ADDITIVE, NON-DESTRUCTIVE)
-- ---------------------------------------------------------------------
ALTER TABLE students
    ADD COLUMN IF NOT EXISTS legacy_student_id VARCHAR(40) UNIQUE,
    ADD COLUMN IF NOT EXISTS halaqah_group VARCHAR(50) DEFAULT 'khaleelul_hussary',
    ADD COLUMN IF NOT EXISTS current_juz INT DEFAULT 1 CHECK (current_juz BETWEEN 1 AND 30),
    ADD COLUMN IF NOT EXISTS total_memorized_juz NUMERIC(4,1) DEFAULT 0.0,
    ADD COLUMN IF NOT EXISTS enrollment_status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (enrollment_status IN ('active', 'transferred', 'graduated', 'suspended')),
    ADD COLUMN IF NOT EXISTS notes TEXT;

CREATE INDEX IF NOT EXISTS idx_students_legacy_id ON students(legacy_student_id);

-- ---------------------------------------------------------------------
-- 2. TABLE: users (Server-side Authentication & RBAC)
-- Replaces hardcoded teacher/student credentials with scrypt/bcrypt hashes.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    legacy_user_id VARCHAR(60) UNIQUE,
    email VARCHAR(150) UNIQUE NOT NULL,
    username VARCHAR(80) UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    arabic_name VARCHAR(150),
    role VARCHAR(30) NOT NULL CHECK (role IN ('head_teacher', 'teacher', 'admin', 'student', 'parent')),
    title VARCHAR(150),
    password_hash TEXT NOT NULL, -- Format: scrypt$<salt>$<hash> or argon2/bcrypt
    student_id UUID REFERENCES students(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    failed_login_attempts INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMP WITH TIME ZONE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_student_role_link CHECK (
        (role = 'student' AND student_id IS NOT NULL) OR (role <> 'student')
    )
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_student_id ON users(student_id);

-- ---------------------------------------------------------------------
-- 3. TABLE: academic_sessions & academic_terms
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS academic_sessions (
    id VARCHAR(60) PRIMARY KEY, -- e.g. 'session-2026-2027'
    name VARCHAR(40) NOT NULL UNIQUE, -- e.g. '2026/2027'
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS academic_terms (
    id VARCHAR(60) PRIMARY KEY, -- e.g. 'term-1-2026-2027'
    session_id VARCHAR(60) NOT NULL REFERENCES academic_sessions(id) ON DELETE CASCADE,
    term_number SMALLINT NOT NULL CHECK (term_number IN (1, 2, 3)),
    name VARCHAR(80) NOT NULL,
    name_ar VARCHAR(100),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_weeks INT NOT NULL DEFAULT 12,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (session_id, term_number)
);

-- ---------------------------------------------------------------------
-- 4. TABLE: student_weekly_targets & target_quran_ranges & target_audit_records
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_weekly_targets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    legacy_target_id VARCHAR(80) UNIQUE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_session_id VARCHAR(60) NOT NULL REFERENCES academic_sessions(id),
    academic_term_id VARCHAR(60) NOT NULL REFERENCES academic_terms(id),
    week_number INT NOT NULL CHECK (week_number >= 1),
    week_start_date DATE NOT NULL,
    week_end_date DATE NOT NULL,
    plan_title VARCHAR(180) NOT NULL,
    memorization_type VARCHAR(30) NOT NULL CHECK (memorization_type IN ('new_memorization', 'recent_revision', 'comprehensive_revision', 'mixed')),
    total_target_ayahs INT NOT NULL DEFAULT 0,
    total_target_pages NUMERIC(5,2) NOT NULL DEFAULT 0,
    total_target_lines INT NOT NULL DEFAULT 0,
    completed_ayahs INT NOT NULL DEFAULT 0,
    completed_pages NUMERIC(5,2) NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'not_started'
        CHECK (status IN ('not_started', 'in_progress', 'completed', 'partially_completed', 'needs_revision', 'carried_forward')),
    teacher_notes TEXT,
    parent_remarks TEXT,
    created_by_user_id UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_weekly_targets_student_week
    ON student_weekly_targets(student_id, academic_term_id, week_number);

CREATE TABLE IF NOT EXISTS target_quran_ranges (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    weekly_target_id UUID NOT NULL REFERENCES student_weekly_targets(id) ON DELETE CASCADE,
    juz_number INT NOT NULL CHECK (juz_number BETWEEN 1 AND 30),
    surah_number INT NOT NULL CHECK (surah_number BETWEEN 1 AND 114),
    surah_name VARCHAR(100) NOT NULL,
    start_ayah INT NOT NULL CHECK (start_ayah >= 1),
    end_ayah INT NOT NULL CHECK (end_ayah >= start_ayah),
    start_page INT NOT NULL,
    end_page INT NOT NULL,
    total_ayahs INT NOT NULL,
    total_pages NUMERIC(5,2) NOT NULL,
    total_lines INT NOT NULL
);

CREATE TABLE IF NOT EXISTS target_audit_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    weekly_target_id UUID NOT NULL REFERENCES student_weekly_targets(id) ON DELETE CASCADE,
    action VARCHAR(40) NOT NULL CHECK (action IN ('created', 'updated', 'progress_synced', 'carried_forward', 'completed')),
    actor_user_id UUID REFERENCES users(id),
    actor_name VARCHAR(150) NOT NULL,
    details TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 5. TABLE: daily_memorization_entries & memorization_audit_records
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_memorization_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    legacy_entry_id VARCHAR(80) UNIQUE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_session_id VARCHAR(60) NOT NULL REFERENCES academic_sessions(id),
    academic_term_id VARCHAR(60) NOT NULL REFERENCES academic_terms(id),
    week_number INT NOT NULL,
    day_of_week VARCHAR(20) NOT NULL,
    entry_date DATE NOT NULL,
    weekly_target_id UUID REFERENCES student_weekly_targets(id) ON DELETE SET NULL,
    recitation_type VARCHAR(30) NOT NULL CHECK (recitation_type IN ('new_memorization', 'revision', 'consolidation')),
    surah_number INT NOT NULL CHECK (surah_number BETWEEN 1 AND 114),
    surah_name VARCHAR(100) NOT NULL,
    ayah_start INT NOT NULL CHECK (ayah_start >= 1),
    ayah_end INT NOT NULL CHECK (ayah_end >= ayah_start),
    start_page INT NOT NULL,
    end_page INT NOT NULL,
    lines_recited INT NOT NULL DEFAULT 0,
    ayahs_recited INT NOT NULL DEFAULT 0,
    tajweed_rating VARCHAR(30) NOT NULL,
    fluency_score NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (fluency_score BETWEEN 0 AND 100),
    mistakes INT NOT NULL DEFAULT 0 CHECK (mistakes >= 0),
    corrected_mistakes INT NOT NULL DEFAULT 0 CHECK (corrected_mistakes >= 0),
    uncorrected_mistakes INT NOT NULL DEFAULT 0 CHECK (uncorrected_mistakes >= 0),
    review_status VARCHAR(30) NOT NULL DEFAULT 'approved'
        CHECK (review_status IN ('approved', 'partially_approved', 'needs_repeat', 'absent', 'pending_review')),
    teacher_notes TEXT,
    recorded_by_user_id UUID REFERENCES users(id),
    recorded_by_name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_daily_mem_student_date
    ON daily_memorization_entries(student_id, entry_date DESC);

CREATE TABLE IF NOT EXISTS memorization_audit_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entry_id UUID NOT NULL REFERENCES daily_memorization_entries(id) ON DELETE CASCADE,
    action VARCHAR(30) NOT NULL CHECK (action IN ('created', 'updated', 'approved', 'flagged_repeat', 'deleted')),
    actor_user_id UUID REFERENCES users(id),
    actor_name VARCHAR(150) NOT NULL,
    previous_summary TEXT,
    details TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 6. TABLE: daily_evaluations & behavior_notes
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_evaluations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    eval_date DATE NOT NULL,
    academic_session_id VARCHAR(60) REFERENCES academic_sessions(id),
    academic_term_id VARCHAR(60) REFERENCES academic_terms(id),
    week_number INT,
    memorization_quality INT NOT NULL CHECK (memorization_quality BETWEEN 0 AND 100),
    adab_score INT NOT NULL CHECK (adab_score BETWEEN 0 AND 100),
    class_participation INT NOT NULL CHECK (class_participation BETWEEN 0 AND 100),
    homework_completion INT NOT NULL CHECK (homework_completion BETWEEN 0 AND 100),
    cleanliness_score INT NOT NULL CHECK (cleanliness_score BETWEEN 0 AND 100),
    overall_daily_score INT NOT NULL CHECK (overall_daily_score BETWEEN 0 AND 100),
    teacher_remark TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, eval_date)
);

CREATE TABLE IF NOT EXISTS behavior_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    note_date DATE NOT NULL,
    category VARCHAR(20) NOT NULL CHECK (category IN ('commendation', 'adab', 'correction', 'note')),
    description TEXT NOT NULL,
    recorded_by_user_id UUID REFERENCES users(id),
    recorded_by VARCHAR(150) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 7. TABLE: recitation_practice_attempts
-- Replaces in-memory `practiceAttempts` array in server.ts.
-- Keeps AI practice assessments strictly isolated from teacher-approved Hifz logs.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recitation_practice_attempts (
    id VARCHAR(80) PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    weekly_target_id UUID REFERENCES student_weekly_targets(id) ON DELETE SET NULL,
    surah_number INT NOT NULL CHECK (surah_number BETWEEN 1 AND 114),
    surah_name VARCHAR(100) NOT NULL,
    surah_arabic_name VARCHAR(100),
    ayah_start INT NOT NULL CHECK (ayah_start >= 1),
    ayah_end INT NOT NULL CHECK (ayah_end >= ayah_start),
    start_page INT NOT NULL DEFAULT 1,
    end_page INT NOT NULL DEFAULT 1,
    total_ayahs INT NOT NULL,
    audio_storage_key TEXT, -- Object storage key/URL (avoid huge blobs in DB rows)
    audio_mime_type VARCHAR(60) DEFAULT 'audio/webm',
    duration_seconds INT NOT NULL DEFAULT 0,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(30) NOT NULL DEFAULT 'submitted_for_review'
        CHECK (status IN ('recorded', 'submitted_for_review', 'reviewed')),
    student_notes TEXT,
    teacher_feedback TEXT,
    reviewed_by_user_id UUID REFERENCES users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    student_consent_granted BOOLEAN NOT NULL DEFAULT TRUE,
    retention_notice_acknowledged BOOLEAN NOT NULL DEFAULT TRUE,
    assessment_json JSONB,
    tajweed_json JSONB,
    spoken_feedback_json JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_practice_attempts_student_date
    ON recitation_practice_attempts(student_id, recorded_at DESC);
