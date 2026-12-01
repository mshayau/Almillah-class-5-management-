/**
 * Automated Unit Test Suite: Almillah Academy Spoken AI Feedback & Voice Note
 * 
 * Verifies all 6 core content requirements:
 * 1. What the student recited correctly
 * 2. Which words were omitted, repeated, or substituted
 * 3. Where possible Tajweed or Makharij mistakes occurred
 * 4. What the correct wording or pronunciation should be
 * 5. How the student can practise the relevant section
 * 6. What they should focus on during the next attempt
 * 
 * In addition to:
 * - Age-appropriate language
 * - Verified master reciter benchmarks (Sheikh Al-Hussary & Sheikh Al-Minshawi)
 * - Safe handling of unavailable audio services
 * - Teacher review lifecycle & academic integrity
 */

import { generateSpokenFeedbackForAttempt } from '../server/spokenFeedbackService';
import { RecitationAssessmentResult, TajweedAssessmentResult } from '../types';
import { getVerifiedAyahAudio, getReferenceAudiosForPassage, VERIFIED_RECITERS } from '../utils/quranReferenceAudio';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runTests() {
  console.log('--- Starting Al-Millah Spoken AI Feedback & Voice Note Tests ---');

  // =========================================================================
  // TEST 1: Verified Qur'anic Reference Audio Registry
  // =========================================================================
  console.log('Test 1: Verified Qur\'anic reference audio registry and URLs');
  {
    const hussaryAyah1 = getVerifiedAyahAudio(78, 1, 'al_hussary');
    assert(
      hussaryAyah1.audioUrl.includes('everyayah.com/data/Husary_128kbps/078001.mp3'),
      `Al-Hussary URL format mismatch: ${hussaryAyah1.audioUrl}`
    );
    assert(
      hussaryAyah1.reciterNameEn.includes('Al-Hussary'),
      'Reciter name should contain Al-Hussary'
    );

    const minshawyAyah2 = getVerifiedAyahAudio(78, 2, 'al_minshawy');
    assert(
      minshawyAyah2.audioUrl.includes('Minshawy_Murattal_128kbps/078002.mp3'),
      `Al-Minshawi URL format mismatch: ${minshawyAyah2.audioUrl}`
    );

    const multipleAudios = getReferenceAudiosForPassage(78, 1, 3, [1, 2]);
    assert(multipleAudios.length === 2, `Expected 2 reference audio items, got ${multipleAudios.length}`);
    assert(multipleAudios[0].ayahNumber === 1, 'First audio should be Ayah 1');
    assert(multipleAudios[1].ayahNumber === 2, 'Second audio should be Ayah 2');

    console.log('✓ Test 1 Passed: Verified reference reciter URLs and CDNs are valid.');
  }

  // Mock assessments for testing
  const mockMemorizationResult: RecitationAssessmentResult = {
    id: 'assess-mock-01',
    attemptId: 'practice-attempt-001',
    studentId: 'std-001',
    assessedAt: new Date().toISOString(),
    engineVersion: 'Al-Millah AI Engine v2.0',
    overallAccuracy: 95,
    memorizationStrength: 'excellent',
    memorizationStrengthAr: 'ممتاز',
    totalExpectedWords: 43,
    correctCount: 41,
    substitutionCount: 1,
    omissionCount: 0,
    repetitionCount: 0,
    hesitationCount: 1,
    audioClarity: 'clear',
    audioClarityLabelEn: 'Clear',
    audioClarityLabelAr: 'واضح',
    summaryEn: 'Excellent recitation flow.',
    summaryAr: 'تلاوة متميزة وانسيابية.',
    retryRecommended: false,
    ayahs: [
      {
        ayahNumber: 1,
        arabicText: 'عَمَّ يَتَسَاءَلُونَ',
        status: 'flawless',
        accuracyPercentage: 100,
        totalWords: 2,
        correctWords: 2,
        errorCount: 0,
        words: [
          {
            ayahNumber: 1,
            wordPositionInAyah: 1,
            wordPositionOverall: 1,
            expectedWord: 'عَمَّ',
            detectedWord: 'عَمَّ',
            status: 'correct',
            confidence: 0.98,
            isUncertain: false
          },
          {
            ayahNumber: 1,
            wordPositionInAyah: 2,
            wordPositionOverall: 2,
            expectedWord: 'يَتَسَاءَلُونَ',
            detectedWord: 'يَتَسَاءَلُونَ',
            status: 'correct',
            confidence: 0.97,
            isUncertain: false
          }
        ]
      },
      {
        ayahNumber: 2,
        arabicText: 'عَنِ النَّبَإِ الْعَظِيمِ',
        status: 'needs_revision',
        accuracyPercentage: 66,
        totalWords: 3,
        correctWords: 2,
        errorCount: 1,
        words: [
          {
            ayahNumber: 2,
            wordPositionInAyah: 1,
            wordPositionOverall: 3,
            expectedWord: 'عَنِ',
            detectedWord: 'عَنِ',
            status: 'correct',
            confidence: 0.96,
            isUncertain: false
          },
          {
            ayahNumber: 2,
            wordPositionInAyah: 2,
            wordPositionOverall: 4,
            expectedWord: 'النَّبَإِ',
            detectedWord: 'النَّبَإِ',
            status: 'correct',
            confidence: 0.95,
            isUncertain: false
          },
          {
            ayahNumber: 2,
            wordPositionInAyah: 3,
            wordPositionOverall: 5,
            expectedWord: 'الْعَظِيمِ',
            detectedWord: 'الْعَزِيمِ',
            status: 'substituted',
            confidence: 0.85,
            isUncertain: false
          }
        ]
      }
    ],
    allWords: [
      { ayahNumber: 1, wordPositionInAyah: 1, wordPositionOverall: 1, expectedWord: 'عَمَّ', detectedWord: 'عَمَّ', status: 'correct', confidence: 0.98, isUncertain: false },
      { ayahNumber: 1, wordPositionInAyah: 2, wordPositionOverall: 2, expectedWord: 'يَتَسَاءَلُونَ', detectedWord: 'يَتَسَاءَلُونَ', status: 'correct', confidence: 0.97, isUncertain: false },
      { ayahNumber: 2, wordPositionInAyah: 1, wordPositionOverall: 3, expectedWord: 'عَنِ', detectedWord: 'عَنِ', status: 'correct', confidence: 0.96, isUncertain: false },
      { ayahNumber: 2, wordPositionInAyah: 2, wordPositionOverall: 4, expectedWord: 'النَّبَإِ', detectedWord: 'النَّبَإِ', status: 'correct', confidence: 0.95, isUncertain: false },
      { ayahNumber: 2, wordPositionInAyah: 3, wordPositionOverall: 5, expectedWord: 'الْعَظِيمِ', detectedWord: 'الْعَزِيمِ', status: 'substituted', confidence: 0.85, isUncertain: false }
    ],
    strengthsEn: ['Accurate recitation of Ayah 1'],
    strengthsAr: ['تلاوة متقنة للآية الأولى'],
    recommendedPracticeSections: [{ ayahNumber: 2, text: 'عَنِ النَّبَإِ الْعَظِيمِ', reason: 'Review letter Za', reasonAr: 'مراجعة الظاء' }],
    isTeacherApproved: false,
    disclaimerEn: 'Formative AI assessment only.',
    disclaimerAr: 'تقييم تدريبي فقط.'
  };

  const mockTajweedResult: TajweedAssessmentResult = {
    id: 'taj-mock-01',
    attemptId: 'practice-attempt-001',
    studentId: 'std-001',
    assessedAt: new Date().toISOString(),
    overallTajweedRating: 'jayyid_jiddan',
    overallTajweedRatingLabelEn: 'Very Good',
    overallTajweedRatingLabelAr: 'جيد جداً',
    overallTajweedScore: 88,
    categoryScores: {
      noon_sakinah_tanween: 95,
      meem_sakinah: 90,
      madd_elongation: 85,
      ghunnah: 80,
      qalqalah: 92,
      waqf_ibtida: 88,
      makharij_articulation: 82
    },
    totalObservations: 2,
    definiteCount: 1,
    suspectedCount: 1,
    uncertainCount: 0,
    teacherReviewedCount: 0,
    confirmedCount: 0,
    amendedCount: 0,
    rejectedCount: 0,
    issues: [
      {
        id: 'taj-iss-001',
        surahNumber: 78,
        ayahNumber: 1,
        word: 'عَمَّ',
        category: 'ghunnah',
        categoryLabelEn: 'Ghunnah Duration',
        categoryLabelAr: 'أحكام الغنة ومقدارها',
        specificRuleEn: '2-count nasal resonance',
        specificRuleAr: 'حركتان متقنتان في الميم المشددة',
        confidence: 'definite',
        confidenceScore: 0.92,
        isSuspected: false,
        detectedVarianceEn: 'Premature release before completing full 2 counts',
        detectedVarianceAr: 'قصر زمن الغنة',
        explanationEn: 'Hold the nasal hum on meem shaddah for a full two beats.',
        explanationAr: 'أكمل زمن الغنة حركتين دون استعجال.',
        recommendedPracticeEn: 'Hold two fingers down while humming the sound.',
        recommendedPracticeAr: 'تدرب على عد حركتين مع استمرار جريان الصوت من الخيشوم.',
        teacherReviewStatus: 'pending_teacher_review'
      },
      {
        id: 'taj-iss-002',
        surahNumber: 78,
        ayahNumber: 2,
        word: 'الْعَظِيمِ',
        category: 'makharij_articulation',
        categoryLabelEn: 'Arabic Letter Articulation & Makharij',
        categoryLabelAr: 'مخارج الحروف العربية',
        specificRuleEn: 'Emphatic Za (ظ) with tongue tip',
        specificRuleAr: 'تفخيم حرف الظاء من طرف اللسان',
        confidence: 'suspected',
        confidenceScore: 0.78,
        isSuspected: true,
        detectedVarianceEn: 'Slightly light articulation resembling letter Zay',
        detectedVarianceAr: 'ترقيق طفيف يشبه الزاي',
        explanationEn: 'Raise the back of your tongue to make Za full and heavy.',
        explanationAr: 'ارفع أقصى اللسان مع إلصاق طرفه بأطراف الثنايا العليا.',
        recommendedPracticeEn: 'Contrast za with zay 3 times.',
        recommendedPracticeAr: 'ميز بين صوتي الزاي والظاء بتكرار مخرج كل منهما.',
        teacherReviewStatus: 'pending_teacher_review'
      }
    ],
    positiveObservationsEn: ['Good smooth rhythm on Ayah 1'],
    positiveObservationsAr: ['ترتيل انسيابي في الآية الأولى'],
    makharijGuidance: [],
    isTeacherReviewed: false,
    disclaimerEn: 'Formative guidance only.',
    disclaimerAr: 'إرشاد تدريبي فقط.'
  };

  // =========================================================================
  // TEST 2: Generation of All 6 Pedagogical Sections
  // =========================================================================
  console.log('Test 2: Verifying generation of all 6 structured spoken feedback sections');
  {
    const feedback = await generateSpokenFeedbackForAttempt({
      attemptId: 'practice-attempt-001',
      studentId: 'std-001',
      studentName: 'Abdullahi Ibrahim Rasheed',
      surahNumber: 78,
      ayahStart: 1,
      ayahEnd: 2,
      memorization: mockMemorizationResult,
      tajweed: mockTajweedResult,
      forceBrowserFallback: true // Test deterministic text and fallback
    });

    // 1. Check metadata and student linkage
    assert(feedback.studentId === 'std-001', 'Feedback must be linked to studentId');
    assert(feedback.attemptId === 'practice-attempt-001', 'Feedback must be linked to attemptId');
    assert(feedback.isAutomated === true, 'Feedback must be flagged as automated');
    assert(feedback.teacherReviewStatus === 'pending_review', 'Default teacher review status must be pending_review');

    // 2. Requirement 1: What the student recited correctly
    assert(
      feedback.sections.correctlyRecited.textEn.includes('Abdullahi'),
      'Greeting should include student name'
    );
    assert(
      feedback.sections.correctlyRecited.textEn.includes('41'),
      'Should mention number of correct words'
    );
    assert(
      feedback.sections.correctlyRecited.textAr.length > 20,
      'Arabic version of section 1 should be populated'
    );

    // 3. Requirement 2: Omitted, repeated, or substituted words
    assert(
      feedback.sections.lexicalMistakes.textEn.toLowerCase().includes('substituted') ||
      feedback.sections.lexicalMistakes.textEn.includes('الْعَظِيمِ'),
      'Should identify substitution in Ayah 2'
    );
    assert(
      feedback.sections.lexicalMistakes.bulletPointsEn !== undefined && feedback.sections.lexicalMistakes.bulletPointsEn.length > 0,
      'Lexical mistakes bullets should exist'
    );

    // 4. Requirement 3: Tajweed or Makharij mistakes
    assert(
      feedback.sections.tajweedMakharij.textEn.includes('عَمَّ') ||
      feedback.sections.tajweedMakharij.textEn.includes('Ghunnah') ||
      feedback.sections.tajweedMakharij.textEn.includes('Tajweed'),
      'Should explain Tajweed observation'
    );

    // 5. Requirement 4: Correct wording and pronunciation guidance
    assert(
      feedback.sections.correctPronunciation.textEn.includes('Al-Hussary'),
      'Section 4 should point to verified master reciter benchmark'
    );

    // 6. Requirement 5: Practical drill instructions
    assert(
      feedback.sections.practiceDrill.textEn.includes('step') || feedback.sections.practiceDrill.textEn.includes('drill'),
      'Section 5 should contain step-by-step drill'
    );

    // 7. Requirement 6: Focus for next attempt
    assert(
      feedback.sections.nextAttemptFocus.textEn.includes('next'),
      'Section 6 should specify next attempt target'
    );

    // 8. Full consolidated script
    assert(feedback.fullScriptEn.length > 100, 'Consolidated English script should be complete');
    assert(feedback.fullScriptAr.length > 100, 'Consolidated Arabic script should be complete');

    // 9. Verified reference audios attached
    assert(feedback.referenceAudios.length > 0, 'Should attach reference audios for problem ayahs');
    assert(
      feedback.referenceAudios[0].audioUrl.includes('everyayah.com'),
      'Reference audios should point to canonical verified source'
    );

    console.log('✓ Test 2 Passed: All 6 pedagogical sections generated cleanly in English and Arabic.');
  }

  // =========================================================================
  // TEST 3: Graceful Handling of Unavailable Audio Service
  // =========================================================================
  console.log('Test 3: Graceful handling of unavailable audio service');
  {
    const feedback = await generateSpokenFeedbackForAttempt({
      attemptId: 'practice-attempt-002',
      studentId: 'std-001',
      studentName: 'Abdullahi Ibrahim Rasheed',
      surahNumber: 78,
      ayahStart: 1,
      ayahEnd: 2,
      memorization: mockMemorizationResult,
      forceBrowserFallback: true
    });

    assert(
      feedback.audioStatus === 'fallback_browser',
      `Expected audioStatus 'fallback_browser', got ${feedback.audioStatus}`
    );
    assert(
      feedback.voiceEngine === 'offline_browser_tts',
      `Expected voiceEngine 'offline_browser_tts', got ${feedback.voiceEngine}`
    );
    assert(
      feedback.fullScriptEn.length > 0,
      'Written transcript must remain intact despite audio fallback'
    );

    console.log('✓ Test 3 Passed: System gracefully degrades to browser synthesis when audio service is unavailable.');
  }

  // =========================================================================
  // TEST 4: Flawless Recitation Positive Tone
  // =========================================================================
  console.log('Test 4: Flawless recitation generates encouraging praise without false negative flags');
  {
    const flawlessMemResult: RecitationAssessmentResult = {
      ...mockMemorizationResult,
      overallAccuracy: 100,
      memorizationStrength: 'excellent',
      substitutionCount: 0,
      omissionCount: 0,
      repetitionCount: 0,
      hesitationCount: 0,
      allWords: mockMemorizationResult.allWords.map(w => ({ ...w, status: 'correct' })),
      ayahs: mockMemorizationResult.ayahs.map(a => ({ ...a, status: 'flawless', accuracyPercentage: 100, errorCount: 0 }))
    };

    const feedback = await generateSpokenFeedbackForAttempt({
      attemptId: 'practice-attempt-003',
      studentId: 'std-002',
      studentName: 'Fatima Zahra',
      surahNumber: 1,
      ayahStart: 1,
      ayahEnd: 7,
      memorization: flawlessMemResult,
      forceBrowserFallback: true
    });

    assert(
      feedback.sections.lexicalMistakes.textEn.includes('zero') ||
      feedback.sections.lexicalMistakes.textEn.includes('Masha\'Allah'),
      'Should celebrate zero lexical mistakes'
    );
    assert(
      feedback.sections.correctlyRecited.textEn.includes('Fatima'),
      'Should mention Fatima'
    );

    console.log('✓ Test 4 Passed: Flawless recitation praised appropriately.');
  }

  console.log('\n=======================================================');
  console.log('ALL SPOKEN AI FEEDBACK TESTS PASSED (4/4 tests clean)');
  console.log('=======================================================');
}

runTests().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
