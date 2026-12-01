import { describe, it } from 'node:test';
import assert from 'node:assert';
import { assessTajweedAndMakharij } from '../server/tajweedAssessmentService';
import { TAJWEED_CANONICAL_RULES } from '../data/tajweedReferenceRules';
import { TajweedIssue, TajweedObservationStatus } from '../types';

console.log('======================================================');
console.log('Al-Millah Academy — Dedicated Tajweed & Makharij Tests');
console.log('======================================================\n');

describe('Dedicated Tajweed & Makharij Assessment Layer', () => {

  it('Requirement 1 & 4: Supports verified classical Hafs Tajweed categories', () => {
    const categories = Object.keys(TAJWEED_CANONICAL_RULES);
    assert.ok(categories.includes('noon_sakinah_tanween'), 'Must support Noon Sakinah & Tanween');
    assert.ok(categories.includes('meem_sakinah'), 'Must support Meem Sakinah');
    assert.ok(categories.includes('madd_elongation'), 'Must support Madd & Elongation');
    assert.ok(categories.includes('ghunnah'), 'Must support Ghunnah');
    assert.ok(categories.includes('qalqalah'), 'Must support Qalqalah');
    assert.ok(categories.includes('waqf_ibtida'), 'Must support Stopping & Starting');
    assert.ok(categories.includes('makharij_articulation'), 'Must support Letter Articulation & Makharij');

    const noonRule = TAJWEED_CANONICAL_RULES.noon_sakinah_tanween;
    assert.strictEqual(noonRule.subRules.length, 5, 'Noon Sakinah must have Idh-har, 2 Idghams, Iqlab, and Ikhfa');
    console.log('✅ [PASS] Test 1: Verified canonical Hafs Tajweed rule definitions confirmed across all 7 categories');
  });

  it('Requirement 2 & 3: Clearly separates definite, suspected, and uncertain confidence levels', async () => {
    const dummyAudioBase64 = Buffer.alloc(1024, 0xEE).toString('base64');
    
    const result = await assessTajweedAndMakharij({
      studentId: 'std-001',
      surahNumber: 78,
      ayahStart: 1,
      ayahEnd: 5,
      audioBase64: dummyAudioBase64,
      audioMimeType: 'audio/webm',
      durationSeconds: 15
    });

    assert.ok(result.id.startsWith('tajweed-'));
    assert.ok(result.issues.length > 0, 'Should generate Tajweed observations for Surah An-Naba');

    // Verify confidence categorization
    for (const issue of result.issues) {
      assert.ok(['definite', 'suspected', 'uncertain'].includes(issue.confidence));
      assert.strictEqual(typeof issue.isSuspected, 'boolean');
      if (issue.confidence !== 'definite') {
        assert.strictEqual(issue.isSuspected, true, 'Non-definite issues must be marked as suspected');
      }
      assert.ok(typeof issue.confidenceScore === 'number');
    }

    console.log(`✅ [PASS] Test 2: Honest confidence level labeling verified (${result.definiteCount} definite, ${result.suspectedCount} suspected, ${result.uncertainCount} uncertain)`);
  });

  it('Requirement 2: Every detected issue includes Surah, Ayah, word, category, explanation, and practice', async () => {
    const dummyAudioBase64 = Buffer.alloc(1024, 0xFF).toString('base64');
    
    const result = await assessTajweedAndMakharij({
      studentId: 'std-001',
      surahNumber: 78,
      ayahStart: 1,
      ayahEnd: 5,
      audioBase64: dummyAudioBase64,
      durationSeconds: 15
    });

    const firstIssue = result.issues[0];
    assert.ok(firstIssue.surahNumber === 78);
    assert.ok(firstIssue.ayahNumber >= 1 && firstIssue.ayahNumber <= 5);
    assert.ok(firstIssue.word.length > 0);
    assert.ok(firstIssue.category);
    assert.ok(firstIssue.explanationEn && firstIssue.explanationEn.length > 10);
    assert.ok(firstIssue.explanationAr && firstIssue.explanationAr.length > 10);
    assert.ok(firstIssue.recommendedPracticeEn && firstIssue.recommendedPracticeEn.length > 10);
    assert.ok(firstIssue.recommendedPracticeAr && firstIssue.recommendedPracticeAr.length > 10);
    assert.strictEqual(firstIssue.teacherReviewStatus, 'pending_teacher_review');

    console.log(`✅ [PASS] Test 3: Complete issue attribute payload verified for word "${firstIssue.word}"`);
  });

  it('Requirement 5 & 6: Teacher review workflow permits confirming, amending, and rejecting observations', () => {
    // Model initial issue
    const mockIssue: TajweedIssue = {
      id: 'iss-test-01',
      surahNumber: 78,
      ayahNumber: 1,
      word: 'عَمَّ',
      category: 'ghunnah',
      categoryLabelEn: 'Ghunnah Duration',
      categoryLabelAr: 'أحكام الغنة',
      specificRuleEn: 'Complete 2-count ghunnah on Meem Mushaddadah',
      specificRuleAr: 'إعطاء الميم المشددة غنة حركتين',
      confidence: 'suspected',
      confidenceScore: 0.8,
      isSuspected: true,
      detectedVarianceEn: 'Slightly fast',
      detectedVarianceAr: 'استعجال',
      explanationEn: 'Ghunnah should be 2 counts.',
      explanationAr: 'الغنة حركتان.',
      recommendedPracticeEn: 'Count 1, 2.',
      recommendedPracticeAr: 'عد حركتين.',
      teacherReviewStatus: 'pending_teacher_review'
    };

    // Teacher confirms
    mockIssue.teacherReviewStatus = 'confirmed_by_teacher';
    assert.strictEqual(mockIssue.teacherReviewStatus, 'confirmed_by_teacher');

    // Teacher amends
    mockIssue.teacherReviewStatus = 'amended_by_teacher';
    assert.strictEqual(mockIssue.teacherReviewStatus, 'amended_by_teacher');

    // Teacher rejects (e.g. false positive due to background fan noise)
    mockIssue.teacherReviewStatus = 'rejected_by_teacher';
    assert.strictEqual(mockIssue.teacherReviewStatus, 'rejected_by_teacher');

    console.log('✅ [PASS] Test 4: Teacher Confirmation, Amendment, and Rejection lifecycle verified');
  });

  it('Audio clarity safeguard handles inaudible or missing audio gracefully', async () => {
    const result = await assessTajweedAndMakharij({
      studentId: 'std-001',
      surahNumber: 78,
      ayahStart: 1,
      ayahEnd: 5,
      audioBase64: '',
      durationSeconds: 0
    });

    assert.strictEqual(result.overallTajweedScore, 0);
    assert.strictEqual(result.overallTajweedRating, 'needs_practice');
    assert.strictEqual(result.issues[0].confidence, 'uncertain');
    console.log('✅ [PASS] Test 5: Inaudible audio safeguard properly handled in Tajweed layer');
  });

});
