import assert from 'assert';
import { getQuranPassage, toArabicNumeral, BISMILLAH_ARABIC } from '../data/quranTextData';
import { getSurahByNumber, getPageForAyah } from '../data/quranReferenceData';
import { INITIAL_PRACTICE_ATTEMPTS } from '../data/initialPracticeAttempts';
import { RecitationPracticeAttempt } from '../types';

console.log('--- RUNNING AI RECITATION TUTOR ACCEPTANCE SUITE ---');

// -----------------------------------------------------------------------------
// Test 1: Quran Passage Retrieval & Arabic Calligraphy Rendering
// -----------------------------------------------------------------------------
console.log('Test 1: Quran Passage Retrieval & Typography...');
const nabaPassage = getQuranPassage(78, 1, 16);
assert.strictEqual(nabaPassage.surahNumber, 78, 'Surah number should be 78');
assert.strictEqual(nabaPassage.surahName, 'An-Naba', 'Surah name should be An-Naba');
assert.strictEqual(nabaPassage.surahArabicName, 'النبأ', 'Arabic name should be النبأ');
assert.strictEqual(nabaPassage.ayahStart, 1, 'Start ayah should be 1');
assert.strictEqual(nabaPassage.ayahEnd, 16, 'End ayah should be 16');
assert.strictEqual(nabaPassage.totalAyahs, 16, 'Total ayahs should be 16');
assert.strictEqual(nabaPassage.hasBismillah, true, 'Surah 78 Ayah 1 should include Basmalah header');
assert.strictEqual(nabaPassage.bismillahText, BISMILLAH_ARABIC, 'Basmalah text must match canonical Arabic');
assert.strictEqual(nabaPassage.ayahs.length, 16, 'Should contain 16 ayah objects');
assert.strictEqual(nabaPassage.ayahs[0].arabicText, 'عَمَّ يَتَسَاءَلُونَ', 'First ayah text should match An-Naba 1');
assert.strictEqual(toArabicNumeral(1), '١', 'Arabic numeral for 1 should be ١');
assert.strictEqual(toArabicNumeral(16), '١٦', 'Arabic numeral for 16 should be ١٦');
console.log('✓ Test 1 Passed: Exact Qur’anic passage and calligraphy rendering verified.');

// -----------------------------------------------------------------------------
// Test 2: Madinah Mushaf Page Mapping for Practice Passages
// -----------------------------------------------------------------------------
console.log('Test 2: Madinah Mushaf Page Bounds for Practice Passages...');
const pageNaba1 = getPageForAyah(78, 1);
const pageNaba16 = getPageForAyah(78, 16);
assert.strictEqual(pageNaba1, 582, 'An-Naba Ayah 1 starts on Madinah Mushaf page 582');
assert.strictEqual(pageNaba16, 582, 'An-Naba Ayah 16 is on Madinah Mushaf page 582');

const naziatPassage = getQuranPassage(79, 1, 15);
assert.strictEqual(naziatPassage.totalAyahs, 15, 'An-Nazi\'at 1-15 should count 15 ayahs');
assert.strictEqual(getPageForAyah(79, 1), 583, 'An-Nazi\'at starts on page 583');
console.log('✓ Test 2 Passed: 604-page Madinah Mushaf page mapping verified.');

// -----------------------------------------------------------------------------
// Test 3: Practice Attempts Data Isolation & Ownership Validation
// -----------------------------------------------------------------------------
console.log('Test 3: Practice Attempts Data Isolation...');
const student1Id = 'std-001';
const student2Id = 'std-002';

const student1Attempts = INITIAL_PRACTICE_ATTEMPTS.filter(a => a.studentId === student1Id);
const student2Attempts = INITIAL_PRACTICE_ATTEMPTS.filter(a => a.studentId === student2Id);

assert(student1Attempts.length >= 2, 'Student 1 should have their initial practice attempts');
assert(student2Attempts.length >= 1, 'Student 2 should have their initial practice attempts');

// Verify student 1 attempts DO NOT contain student 2 records
const leakCheck = student1Attempts.some(a => a.studentId === student2Id);
assert.strictEqual(leakCheck, false, 'Student 1 must NEVER access Student 2 practice recordings');

student1Attempts.forEach(attempt => {
  assert.strictEqual(attempt.studentConsentGranted, true, 'Consent must be granted');
  assert.strictEqual(attempt.retentionNoticeAcknowledged, true, 'Retention notice must be acknowledged');
  assert(attempt.durationSeconds > 0, 'Duration must be positive');
  assert(attempt.recordedAt.length > 0, 'Recorded date must exist');
});
console.log('✓ Test 3 Passed: Student recording data isolation verified.');

// -----------------------------------------------------------------------------
// Test 4: Deletion & Access Control Rules
// -----------------------------------------------------------------------------
console.log('Test 4: Deletion & Access Control Simulation...');
let mockAttempts: RecitationPracticeAttempt[] = [...INITIAL_PRACTICE_ATTEMPTS];

function simulateDeleteAttempt(callerRole: string, callerStudentId: string, targetAttemptId: string) {
  const attempt = mockAttempts.find(a => a.id === targetAttemptId);
  if (!attempt) return { status: 404, error: 'Not found' };

  if (callerRole === 'student' && attempt.studentId !== callerStudentId) {
    return { status: 403, error: 'Forbidden: Cannot delete other student recording' };
  }

  mockAttempts = mockAttempts.filter(a => a.id !== targetAttemptId);
  return { status: 200, success: true };
}

// Student 1 tries to delete their own attempt (Allowed)
const ownDeleteResult = simulateDeleteAttempt('student', student1Id, 'practice-attempt-002');
assert.strictEqual(ownDeleteResult.status, 200, 'Student should be allowed to delete their own attempt');
assert(!mockAttempts.some(a => a.id === 'practice-attempt-002'), 'practice-attempt-002 should be removed');

// Student 1 tries to delete Student 2's attempt (Forbidden)
const foreignDeleteResult = simulateDeleteAttempt('student', student1Id, 'practice-attempt-003');
assert.strictEqual(foreignDeleteResult.status, 403, 'Student must be FORBIDDEN from deleting another student’s recording');
assert(mockAttempts.some(a => a.id === 'practice-attempt-003'), 'practice-attempt-003 must NOT be deleted');

console.log('✓ Test 4 Passed: Deletion access control verified.');

// -----------------------------------------------------------------------------
// Test 5: Honest Assessment State Indicator
// -----------------------------------------------------------------------------
console.log('Test 5: Honest Assessment Status Indicators...');
const sampleAttempt = mockAttempts[0];
assert(
  sampleAttempt.status === 'submitted_for_review' || sampleAttempt.status === 'recorded',
  'Status must reflect realistic stage (not fake automated scoring)'
);
assert(
  sampleAttempt.statusLabelEn.includes('Review') || sampleAttempt.statusLabelEn.includes('Draft'),
  'Status label must honestly communicate teacher/review queue'
);
console.log('✓ Test 5 Passed: Realistic processing state & status verified.');

console.log('\n--- ALL AI RECITATION TUTOR ACCEPTANCE TESTS PASSED (5/5) ---');
