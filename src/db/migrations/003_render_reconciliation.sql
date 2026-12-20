-- =====================================================================
-- Al-Millah Academy Class Management System
-- Migration 003: Render PostgreSQL Additive Schema Reconciliation
-- Target Engine: PostgreSQL 14+ (Render PostgreSQL: almillah_academy)
--
-- Safety Rules Enforced:
--   * Strictly additive and non-destructive.
--   * Zero DROP TABLE / DROP COLUMN / DROP INDEX / DROP CONSTRAINT statements.
--   * Non-transactional enum updates are cleanly marked so the migration
--     runner executes them outside BEGIN/COMMIT before transactional DDL.
-- =====================================================================

-- @non-transactional
ALTER TYPE attendance_status_type ADD VALUE IF NOT EXISTS 'excused';

-- ---------------------------------------------------------------------
-- 1. TABLE: classes
-- Supports multi-class organization (defaults to Class Five).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS classes (
    id VARCHAR(60) PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    arabic_name VARCHAR(120),
    academic_session_id VARCHAR(60) REFERENCES academic_sessions(id) ON DELETE SET NULL,
    teacher_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE students
    ADD COLUMN IF NOT EXISTS class_id VARCHAR(60) REFERENCES classes(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_students_class_id ON students(class_id);

-- ---------------------------------------------------------------------
-- 2. EXTEND `academic_sessions` & `academic_terms` FOR UI PARITY
-- ---------------------------------------------------------------------
ALTER TABLE academic_sessions
    ADD COLUMN IF NOT EXISTS name_ar VARCHAR(120),
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active',
    ADD COLUMN IF NOT EXISTS published_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE academic_terms
    ADD COLUMN IF NOT EXISTS term_type VARCHAR(20),
    ADD COLUMN IF NOT EXISTS week_start_day SMALLINT NOT NULL DEFAULT 6,
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active',
    ADD COLUMN IF NOT EXISTS holidays JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;

-- ---------------------------------------------------------------------
-- 3. TARGET RANGES & MEMORIZATION LOG EXTENSIONS (ADDITIVE)
-- ---------------------------------------------------------------------
ALTER TABLE target_quran_ranges
    ALTER COLUMN juz_number DROP NOT NULL;

ALTER TABLE memorization_records
    ADD COLUMN IF NOT EXISTS category VARCHAR(20),
    ADD COLUMN IF NOT EXISTS surah_arabic_name VARCHAR(120),
    ADD COLUMN IF NOT EXISTS juz_number INT,
    ADD COLUMN IF NOT EXISTS start_page INT,
    ADD COLUMN IF NOT EXISTS end_page INT,
    ADD COLUMN IF NOT EXISTS total_pages_covered NUMERIC(5,2),
    ADD COLUMN IF NOT EXISTS end_surah_number INT,
    ADD COLUMN IF NOT EXISTS end_surah_name VARCHAR(100),
    ADD COLUMN IF NOT EXISTS is_cross_surah BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_cross_page BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS weekly_target_id UUID REFERENCES student_weekly_targets(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_memorization_weekly_target
    ON memorization_records(weekly_target_id);

-- ---------------------------------------------------------------------
-- 4. DAILY EVALUATIONS & BEHAVIOR NOTES PARITY COLUMNS (ADDITIVE)
-- ---------------------------------------------------------------------
ALTER TABLE daily_evaluations
    ADD COLUMN IF NOT EXISTS adab_rating SMALLINT,
    ADD COLUMN IF NOT EXISTS salah_performance VARCHAR(20),
    ADD COLUMN IF NOT EXISTS islamic_studies_prep SMALLINT,
    ADD COLUMN IF NOT EXISTS homework_status VARCHAR(20),
    ADD COLUMN IF NOT EXISTS awarded_badges JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE behavior_notes
    ADD COLUMN IF NOT EXISTS incident_type VARCHAR(30),
    ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS timestamp_label VARCHAR(60);

-- ---------------------------------------------------------------------
-- 5. TABLE: student_activities
-- Stores scored classroom activities (Tajweed drills, Adhkar, Halaqah).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_activities (
    id VARCHAR(80) PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
    week_number INT,
    activity_type VARCHAR(60) NOT NULL,
    title VARCHAR(180) NOT NULL,
    title_ar VARCHAR(180),
    description TEXT,
    marks NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (marks >= 0),
    max_marks NUMERIC(6,2) NOT NULL DEFAULT 10 CHECK (max_marks > 0),
    status VARCHAR(30) NOT NULL DEFAULT 'completed',
    duration_minutes INT,
    notes TEXT,
    recorded_by VARCHAR(150) NOT NULL,
    recorded_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    timestamp_label VARCHAR(60),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_activities_student_date
    ON student_activities(student_id, activity_date DESC);

-- ---------------------------------------------------------------------
-- 6. TABLES: examinations & exam_results
-- Supports formal term examinations, oral/written assessments, and results.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS examinations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(180) NOT NULL,
    title_ar VARCHAR(180),
    exam_type VARCHAR(40) NOT NULL DEFAULT 'term_exam',
    class_id VARCHAR(60) REFERENCES classes(id) ON DELETE SET NULL,
    academic_session_id VARCHAR(60) REFERENCES academic_sessions(id) ON DELETE SET NULL,
    academic_term_id VARCHAR(60) REFERENCES academic_terms(id) ON DELETE SET NULL,
    exam_date DATE NOT NULL DEFAULT CURRENT_DATE,
    max_score NUMERIC(6,2) NOT NULL DEFAULT 100.00 CHECK (max_score > 0),
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS exam_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    examination_id UUID NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    score NUMERIC(6,2) NOT NULL CHECK (score >= 0),
    max_score NUMERIC(6,2) NOT NULL DEFAULT 100.00 CHECK (max_score > 0),
    grade_letter VARCHAR(20),
    tajweed_rating VARCHAR(30),
    teacher_remarks TEXT,
    recorded_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_exam_result_student UNIQUE (examination_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_results_student ON exam_results(student_id);
CREATE INDEX IF NOT EXISTS idx_exam_results_exam ON exam_results(examination_id);
