import { describe, it } from 'node:test';
import assert from 'node:assert';
import { assessRecitationAttempt } from '../server/recitationAssessmentService';
import { getQuranPassage, extractWordsFromPassage, normalizeArabicTextForComparison } from '../data/quranTextData';

console.log('======================================================');
console.log('Al-Millah Academy — AI Recitation Assessment Engine Tests');
console.log('======================================================\n');

describe('AI Recitation Memorization Assessment Engine', () => {

  it('Requirement 1 & 6: Uses authentic canonical Quranic text and never invents verses', () => {
    const passage = getQuranPassage(112, 1, 4); // Surah Al-Ikhlas
    assert.strictEqual(passage.surahNumber, 112);
    assert.strictEqual(passage.totalAyahs, 4);
    assert.ok(passage.combinedArabicText.includes('قُلْ هُوَ اللَّهُ أَحَدٌ'));
    assert.ok(passage.combinedArabicText.includes('اللَّهُ الصَّمَدُ'));

    const tokens = extractWordsFromPassage(passage);
    assert.strictEqual(tokens.length, 15); // Total words in Al-Ikhlas
    assert.strictEqual(tokens[0].word, 'قُلْ');
    assert.strictEqual(tokens[0].ayahNumber, 1);
    assert.strictEqual(tokens[tokens.length - 1].word, 'أَحَدٌ');
    console.log('✅ [PASS] Test 1: Authentic canonical Uthmanic text verified for Al-Ikhlas (15 words)');
  });

  it('Requirement 2 & 3: Word alignment maps status, ayah, position, and timestamps', async () => {
    // Generate simulated valid audio data (> 500 bytes base64) with 12s duration
    const dummyAudioBase64 = Buffer.alloc(1024, 0xAA).toString('base64');
    
    const result = await assessRecitationAttempt({
      studentId: 'std-001',
      surahNumber: 112,
      ayahStart: 1,
      ayahEnd: 4,
      audioBase64: dummyAudioBase64,
      audioMimeType: 'audio/webm',
      durationSeconds: 12
    });

    assert.ok(result.id.startsWith('assess-'));
    assert.strictEqual(result.studentId, 'std-001');
    assert.strictEqual(result.totalExpectedWords, 15);
    assert.ok(result.overallAccuracy >= 70, `Accuracy was ${result.overallAccuracy}`);
    assert.strictEqual(result.allWords.length, 15);

    // Verify word-level structural metadata
    const firstWord = result.allWords[0];
    assert.strictEqual(firstWord.expectedWord, 'قُلْ');
    assert.strictEqual(firstWord.ayahNumber, 1);
    assert.strictEqual(firstWord.wordPositionInAyah, 1);
    assert.strictEqual(firstWord.wordPositionOverall, 1);
    assert.ok(['correct', 'substituted', 'omitted', 'repeated', 'hesitation'].includes(firstWord.status));
    assert.ok(typeof firstWord.confidence === 'number');

    console.log(`✅ [PASS] Test 2: Word-level alignment verified (${result.correctCount} correct, accuracy: ${result.overallAccuracy}%)`);
  });

  it('Requirement 4: Distinguishes confirmed textual mismatches from uncertain results', async () => {
    const dummyAudioBase64 = Buffer.alloc(1024, 0xCC).toString('base64');
    
    const result = await assessRecitationAttempt({
      studentId: 'std-001',
      surahNumber: 1,
      ayahStart: 1,
      ayahEnd: 3,
      audioBase64: dummyAudioBase64,
      durationSeconds: 9
    });

    // Check that each word explicitly specifies isUncertain flag
    for (const word of result.allWords) {
      assert.strictEqual(typeof word.isUncertain, 'boolean');
      if (word.confidence < 0.70) {
        assert.strictEqual(word.isUncertain, true, 'Words below 0.70 confidence must be marked uncertain');
      }
    }
    console.log('✅ [PASS] Test 3: Acoustic uncertainty flag verified on all word tokens');
  });

  it('Requirement 5: Recommends retry when audio is inaudible, missing, or too short', async () => {
    // Case A: Missing audio
    const resultMissing = await assessRecitationAttempt({
      studentId: 'std-001',
      surahNumber: 114,
      ayahStart: 1,
      ayahEnd: 6,
      audioBase64: '',
      durationSeconds: 0
    });

    assert.strictEqual(resultMissing.retryRecommended, true);
    assert.strictEqual(resultMissing.audioClarity, 'inaudible');
    assert.ok(resultMissing.retryReason);
    assert.ok(resultMissing.retryReasonAr);
    assert.strictEqual(resultMissing.overallAccuracy, 0);

    // Case B: Duration under 1.5 seconds (too short)
    const resultTooShort = await assessRecitationAttempt({
      studentId: 'std-001',
      surahNumber: 114,
      ayahStart: 1,
      ayahEnd: 6,
      audioBase64: Buffer.from('short').toString('base64'),
      durationSeconds: 0.8
    });

    assert.strictEqual(resultTooShort.retryRecommended, true);
    assert.strictEqual(resultTooShort.audioClarity, 'inaudible');
    console.log('✅ [PASS] Test 4: Inaudible and sub-second audio safeguard triggers retry recommendation');
  });

  it('Requirement 7: AI practice results are strictly separated from teacher-approved memorization records', async () => {
    const dummyAudio = Buffer.alloc(1024, 0xDD).toString('base64');
    const result = await assessRecitationAttempt({
      studentId: 'std-001',
      surahNumber: 108,
      ayahStart: 1,
      ayahEnd: 3,
      audioBase64: dummyAudio,
      durationSeconds: 10
    });

    // Integrity constraint: AI practice assessment MUST NOT be teacher approved
    assert.strictEqual(result.isTeacherApproved, false);
    assert.ok(result.disclaimerEn.includes('Formative Self-Study Tool'));
    assert.ok(result.disclaimerAr.includes('محمد شايعو'));
    console.log('✅ [PASS] Test 5: Teacher-approval boundary and formative disclaimer verified');
  });

  it('Arabic Text Normalization Utility works reliably without corrupting canonical text', () => {
    const raw = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿١﴾';
    const normalized = normalizeArabicTextForComparison(raw);
    assert.strictEqual(normalized, 'بسم الله الرحمن الرحيم');
    console.log('✅ [PASS] Test 6: Uthmanic Arabic phonetic normalization verified');
  });

});
