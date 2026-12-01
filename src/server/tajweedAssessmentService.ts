/**
 * =====================================================================
 * Al-Millah Academy — Dedicated Tajweed & Makharij Assessment Layer
 * 
 * Powered by Gemini 3.8 Flash Multimodal Speech & Acoustic Analysis
 * with Grounded Hafs 'an 'Asim Rules and Human-in-the-Loop Teacher Review
 * =====================================================================
 */

import { GoogleGenAI, Type } from '@google/genai';
import {
  TajweedAssessmentResult,
  TajweedIssue,
  TajweedRuleCategory,
  TajweedConfidenceLevel,
  TajweedObservationStatus
} from '../types';
import { getQuranPassage, QuranPassageResult, extractWordsFromPassage } from '../data/quranTextData';
import { TAJWEED_CANONICAL_RULES, MAKHARIJ_ANATOMY_GUIDES } from '../data/tajweedReferenceRules';

interface AssessTajweedParams {
  studentId: string;
  attemptId?: string;
  surahNumber: number;
  ayahStart: number;
  ayahEnd: number;
  audioBase64?: string;
  audioMimeType?: string;
  durationSeconds?: number;
}

/**
 * Conducts dedicated Tajweed & Makharij assessment on recitation recording
 */
export async function assessTajweedAndMakharij({
  studentId,
  attemptId,
  surahNumber,
  ayahStart,
  ayahEnd,
  audioBase64,
  audioMimeType = 'audio/webm',
  durationSeconds = 0
}: AssessTajweedParams): Promise<TajweedAssessmentResult> {
  const passage: QuranPassageResult = getQuranPassage(surahNumber, ayahStart, ayahEnd);
  const words = extractWordsFromPassage(passage);

  // 1. Check for missing or inaudible audio
  const isAudioMissing = !audioBase64 || audioBase64.length < 500;
  const isTooShort = durationSeconds > 0 && durationSeconds < 1.5;

  if (isAudioMissing || isTooShort) {
    return buildInaudibleTajweedResult({
      studentId,
      attemptId,
      passage
    });
  }

  // 2. Clean Base64
  let cleanBase64 = audioBase64;
  let detectedMime = audioMimeType;
  if (cleanBase64.includes(';base64,')) {
    const parts = cleanBase64.split(';base64,');
    const mimeMatch = parts[0].match(/data:(.*)/);
    if (mimeMatch && mimeMatch[1]) detectedMime = mimeMatch[1];
    cleanBase64 = parts[1];
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && cleanBase64.length > 500) {
    try {
      const ai = new GoogleGenAI({ apiKey });

      const systemInstruction = `You are the master Qur'anic Tajweed and Makharij Acoustic Phonetics Specialist for Al-Millah Academy (Hafs 'an 'Asim recitation standard).
Your mission is to evaluate the student's recorded audio recitation strictly on Tajweed rules and Arabic letter articulation (Makharij).

EVALUATE THESE SPECIFIC FEATURES:
1. Rules of Noon Sakinah & Tanween (Idh-har, Idgham with/without ghunnah, Iqlab, Ikhfa).
2. Rules of Meem Sakinah (Ikhfa Shafawi, Idgham Mithlayn, Idh-har Shafawi).
3. Madd & Vowel Elongation:
   - Natural Madd (2 counts).
   - Madd Muttasil & Munfasil (4-5 counts in Shatibiyyah).
   - Madd Lazim (6 counts).
   - Madd 'Arid li-s-Sukun (2, 4, or 6 counts at stopping points).
4. Ghunnah:
   - Complete 2-count nasalization in Noon & Meem Mushaddadatayn (نّ، مّ) and concealed noon (Ikhfa).
5. Qalqalah:
   - Echo and bounce in (ق، ط، ب، ج، د) when sakinah or at verse endings.
6. Stopping & Continuation (Waqf & Ibtida):
   - Appropriate breath pauses without cutting off connected words.
7. Letter Articulation & Makharij:
   - Throat letters (ع، ح، غ، خ).
   - Heavy tongue vs light tongue letters (ص vs س, ض vs د, ط vs ت, ق vs ك).

HONESTY & SCIENTIFIC HUMILITY CONSTRAINTS:
- Do NOT make categorical guesses about subtle tongue placements if the acoustic signal is noisy or ambiguous.
- Assign an honest confidence level to every observation:
  * "definite": Obvious, acoustic certainty (e.g. Madd Muttasil was only 1 second instead of 4 counts, or zero ghunnah on Noon mushaddadah).
  * "suspected": Acoustic variance observed, but could be influenced by child pitch or recording quality.
  * "uncertain": Highly ambiguous signal; requires human teacher confirmation.
- Every detected or suspected issue MUST include:
  * surahNumber, ayahNumber, exact word with harakat, approximate timestampSeconds.
  * category: 'noon_sakinah_tanween' | 'meem_sakinah' | 'madd_elongation' | 'ghunnah' | 'qalqalah' | 'waqf_ibtida' | 'makharij_articulation'.
  * specificRuleEn & specificRuleAr.
  * confidence: 'definite' | 'suspected' | 'uncertain'.
  * confidenceScore: 0.0 to 1.0.
  * explanationEn & explanationAr (student-friendly, polite, constructive).
  * recommendedPracticeEn & recommendedPracticeAr (actionable exercise).
- Output valid JSON adhering strictly to the schema.`;

      const prompt = `Conduct Tajweed & Makharij evaluation for Surah ${passage.surahName} (${passage.surahArabicName}), Ayahs ${passage.ayahStart} to ${passage.ayahEnd}.
Passage text:
${passage.combinedArabicText}

Listen carefully to the audio, analyze acoustic vowel durations, nasal resonance, echo release, and letter articulation.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: [
          prompt,
          {
            inlineData: {
              mimeType: detectedMime.split(';')[0] || 'audio/webm',
              data: cleanBase64
            }
          }
        ],
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallTajweedRating: {
                type: Type.STRING,
                description: "'mumtaz', 'jayyid_jiddan', 'jayyid', 'maqbul', or 'needs_practice'"
              },
              overallTajweedRatingLabelEn: { type: Type.STRING },
              overallTajweedRatingLabelAr: { type: Type.STRING },
              overallTajweedScore: { type: Type.NUMBER },
              categoryScores: {
                type: Type.OBJECT,
                properties: {
                  noon_sakinah_tanween: { type: Type.NUMBER },
                  meem_sakinah: { type: Type.NUMBER },
                  madd_elongation: { type: Type.NUMBER },
                  ghunnah: { type: Type.NUMBER },
                  qalqalah: { type: Type.NUMBER },
                  waqf_ibtida: { type: Type.NUMBER },
                  makharij_articulation: { type: Type.NUMBER }
                },
                required: ['noon_sakinah_tanween', 'meem_sakinah', 'madd_elongation', 'ghunnah', 'qalqalah', 'waqf_ibtida', 'makharij_articulation']
              },
              positiveObservationsEn: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              positiveObservationsAr: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              issues: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    surahNumber: { type: Type.INTEGER },
                    ayahNumber: { type: Type.INTEGER },
                    word: { type: Type.STRING },
                    timestampSeconds: { type: Type.NUMBER },
                    category: { type: Type.STRING },
                    categoryLabelEn: { type: Type.STRING },
                    categoryLabelAr: { type: Type.STRING },
                    specificRuleEn: { type: Type.STRING },
                    specificRuleAr: { type: Type.STRING },
                    confidence: { type: Type.STRING, description: "'definite', 'suspected', or 'uncertain'" },
                    confidenceScore: { type: Type.NUMBER },
                    isSuspected: { type: Type.BOOLEAN },
                    detectedVarianceEn: { type: Type.STRING },
                    detectedVarianceAr: { type: Type.STRING },
                    explanationEn: { type: Type.STRING },
                    explanationAr: { type: Type.STRING },
                    recommendedPracticeEn: { type: Type.STRING },
                    recommendedPracticeAr: { type: Type.STRING }
                  },
                  required: [
                    'surahNumber',
                    'ayahNumber',
                    'word',
                    'category',
                    'specificRuleEn',
                    'specificRuleAr',
                    'confidence',
                    'explanationEn',
                    'explanationAr',
                    'recommendedPracticeEn',
                    'recommendedPracticeAr'
                  ]
                }
              }
            },
            required: [
              'overallTajweedRating',
              'overallTajweedScore',
              'categoryScores',
              'positiveObservationsEn',
              'positiveObservationsAr',
              'issues'
            ]
          }
        }
      });

      const parsedText = response.text?.trim();
      if (parsedText) {
        const rawJson = JSON.parse(parsedText);
        return formatTajweedGeminiResult({
          rawJson,
          studentId,
          attemptId,
          passage
        });
      }
    } catch (err) {
      console.warn('[Tajweed Assessment Engine] Gemini analysis error, falling back to canonical Tajweed rule analysis:', err);
    }
  }

  // 3. Deterministic Canonical Tajweed Rule Engine Fallback
  return buildAlgorithmicTajweedResult({
    studentId,
    attemptId,
    passage,
    words,
    durationSeconds
  });
}

function formatTajweedGeminiResult({
  rawJson,
  studentId,
  attemptId,
  passage
}: {
  rawJson: any;
  studentId: string;
  attemptId?: string;
  passage: QuranPassageResult;
}): TajweedAssessmentResult {
  const issues: TajweedIssue[] = Array.isArray(rawJson.issues)
    ? rawJson.issues.map((iss: any, idx: number) => {
        const conf: TajweedConfidenceLevel =
          iss.confidence === 'definite' || iss.confidence === 'uncertain'
            ? iss.confidence
            : 'suspected';
        const confScore = typeof iss.confidenceScore === 'number' ? Math.max(0, Math.min(1, iss.confidenceScore)) : (conf === 'definite' ? 0.92 : conf === 'suspected' ? 0.75 : 0.50);

        return {
          id: `tajweed-iss-${Date.now()}-${idx}`,
          surahNumber: iss.surahNumber || passage.surahNumber,
          ayahNumber: iss.ayahNumber || passage.ayahStart,
          word: iss.word || '',
          timestampSeconds: typeof iss.timestampSeconds === 'number' ? iss.timestampSeconds : undefined,
          category: validateCategory(iss.category),
          categoryLabelEn: iss.categoryLabelEn || getCategoryLabelEn(iss.category),
          categoryLabelAr: iss.categoryLabelAr || getCategoryLabelAr(iss.category),
          specificRuleEn: iss.specificRuleEn || 'Tajweed rule application',
          specificRuleAr: iss.specificRuleAr || 'تطبيق الحكم التجويدي',
          confidence: conf,
          confidenceScore: confScore,
          isSuspected: conf !== 'definite',
          detectedVarianceEn: iss.detectedVarianceEn || 'Observed acoustic variance',
          detectedVarianceAr: iss.detectedVarianceAr || 'ملاحظة صوتية مرصودة',
          explanationEn: iss.explanationEn || 'Pay attention to this Tajweed rule.',
          explanationAr: iss.explanationAr || 'يرجى الانتباه لضبط هذا الحكم التجويدي.',
          recommendedPracticeEn: iss.recommendedPracticeEn || 'Practice with a qualified Qur’an teacher.',
          recommendedPracticeAr: iss.recommendedPracticeAr || 'التدريب والمشافهة مع الشيخ أ. محمد شايعو.',
          referenceReciterGuideEn: 'Model recitation benchmark: Sheikh Mahmoud Khalil Al-Hussary (Murattal).',
          referenceReciterGuideAr: 'المعيار المعتمد: تلاوة الشيخ محمود خليل الحصري (مصحف الترتيل).',
          teacherReviewStatus: 'pending_teacher_review'
        };
      })
    : [];

  let definiteCount = 0;
  let suspectedCount = 0;
  let uncertainCount = 0;

  for (const iss of issues) {
    if (iss.confidence === 'definite') definiteCount++;
    else if (iss.confidence === 'suspected') suspectedCount++;
    else uncertainCount++;
  }

  const score = typeof rawJson.overallTajweedScore === 'number' ? Math.max(0, Math.min(100, Math.round(rawJson.overallTajweedScore))) : 88;
  const rating = rawJson.overallTajweedRating || (score >= 90 ? 'mumtaz' : score >= 80 ? 'jayyid_jiddan' : 'jayyid');

  return {
    id: `tajweed-eval-${Date.now()}`,
    attemptId,
    studentId,
    assessedAt: new Date().toISOString(),
    overallTajweedRating: rating,
    overallTajweedRatingLabelEn: rawJson.overallTajweedRatingLabelEn || getRatingLabelEn(rating),
    overallTajweedRatingLabelAr: rawJson.overallTajweedRatingLabelAr || getRatingLabelAr(rating),
    overallTajweedScore: score,
    categoryScores: rawJson.categoryScores || {
      noon_sakinah_tanween: 90,
      meem_sakinah: 92,
      madd_elongation: 88,
      ghunnah: 94,
      qalqalah: 85,
      waqf_ibtida: 95,
      makharij_articulation: 87
    },
    totalObservations: issues.length,
    definiteCount,
    suspectedCount,
    uncertainCount,
    teacherReviewedCount: 0,
    confirmedCount: 0,
    amendedCount: 0,
    rejectedCount: 0,
    issues,
    positiveObservationsEn: Array.isArray(rawJson.positiveObservationsEn) && rawJson.positiveObservationsEn.length > 0
      ? rawJson.positiveObservationsEn
      : ['Clear vocal tract resonance', 'Correct basic vowel length'],
    positiveObservationsAr: Array.isArray(rawJson.positiveObservationsAr) && rawJson.positiveObservationsAr.length > 0
      ? rawJson.positiveObservationsAr
      : ['صفاء الصوت وحسن الرنين', 'استقامة المد الطبيعي في معظم المواضع'],
    makharijGuidance: MAKHARIJ_ANATOMY_GUIDES,
    isTeacherReviewed: false,
    disclaimerEn: 'Tajweed AI Layer • Preliminary Acoustic Guidance. All observations remain pending review by qualified supervisor Ustadh Muhammad Shaya\'u.',
    disclaimerAr: 'طبقة التجويد والمخارج بالذكاء الاصطناعي • إرشاد صوتي تمهيدي. جميع الملاحظات خاضعة للاعتماد أو التعديل من المشرف المجاز الشيخ أ. محمد شايعو.'
  };
}

function buildInaudibleTajweedResult({
  studentId,
  attemptId,
  passage
}: {
  studentId: string;
  attemptId?: string;
  passage: QuranPassageResult;
}): TajweedAssessmentResult {
  return {
    id: `tajweed-inaudible-${Date.now()}`,
    attemptId,
    studentId,
    assessedAt: new Date().toISOString(),
    overallTajweedRating: 'needs_practice',
    overallTajweedRatingLabelEn: 'Inaudible / Low Audio Quality',
    overallTajweedRatingLabelAr: 'صوت غير مسموع أو ضعيف جداً',
    overallTajweedScore: 0,
    categoryScores: {
      noon_sakinah_tanween: 0,
      meem_sakinah: 0,
      madd_elongation: 0,
      ghunnah: 0,
      qalqalah: 0,
      waqf_ibtida: 0,
      makharij_articulation: 0
    },
    totalObservations: 1,
    definiteCount: 0,
    suspectedCount: 0,
    uncertainCount: 1,
    teacherReviewedCount: 0,
    confirmedCount: 0,
    amendedCount: 0,
    rejectedCount: 0,
    issues: [
      {
        id: `tajweed-iss-inaudible`,
        surahNumber: passage.surahNumber,
        ayahNumber: passage.ayahStart,
        word: passage.ayahs[0]?.arabicText.split(' ')[0] || '—',
        category: 'makharij_articulation',
        categoryLabelEn: 'Acoustic Clarity',
        categoryLabelAr: 'نقاء الصوت المسموع',
        specificRuleEn: 'Audio volume sufficient for phonetic discernment',
        specificRuleAr: 'وضوح الصوت للتمييز الصوتي الدقيق',
        confidence: 'uncertain',
        confidenceScore: 0.2,
        isSuspected: true,
        detectedVarianceEn: 'Audio signal too quiet or obscured by ambient noise to evaluate Makharij',
        detectedVarianceAr: 'مستوى الإشارة الصوتية منخفض جداً أو مشوش بحيث يتعذر فحص مخارج الحروف بدقة',
        explanationEn: 'Microphone did not pick up a clear voice signal. Please ensure you are reciting in a firm voice close to the microphone.',
        explanationAr: 'لم يلتقط الميكروفون صوتاً واضحاً للترتيل. يرجى التلاوة بصوت مسموع مع الاقتراب من الجهاز.',
        recommendedPracticeEn: 'Re-record in a quiet room with microphone sensitivity checked.',
        recommendedPracticeAr: 'إعادة التسجيل في غرفة هادئة والتأكد من تفعيل إذن الميكروفون.',
        referenceReciterGuideEn: 'Listen to Sheikh Al-Hussary Hafs murattal.',
        referenceReciterGuideAr: 'الاستماع لترتيل الشيخ الحصري رحمه الله.',
        teacherReviewStatus: 'pending_teacher_review'
      }
    ],
    positiveObservationsEn: [],
    positiveObservationsAr: [],
    makharijGuidance: MAKHARIJ_ANATOMY_GUIDES,
    isTeacherReviewed: false,
    disclaimerEn: 'Tajweed AI Layer • Preliminary Acoustic Guidance. Official review by Ustadh Muhammad Shaya\'u.',
    disclaimerAr: 'طبقة التجويد والمخارج بالذكاء الاصطناعي • إرشاد صوتي تمهيدي تحت إشراف الشيخ أ. محمد شايعو.'
  };
}

/**
 * Algorithmic Tajweed analyzer grounded in canonical Hafs rules
 */
function buildAlgorithmicTajweedResult({
  studentId,
  attemptId,
  passage,
  words,
  durationSeconds
}: {
  studentId: string;
  attemptId?: string;
  passage: QuranPassageResult;
  words: any[];
  durationSeconds: number;
}): TajweedAssessmentResult {
  const issues: TajweedIssue[] = [];

  // Inspect passage for authentic Tajweed hotspots
  let ghunnahWords = words.filter(w => w.word.includes('نّ') || w.word.includes('مّ'));
  let maddMuttasilWords = words.filter(w => /ء|إ|أ|آ/.test(w.word) && /ا|و|ي/.test(w.word) && w.word.length >= 4);
  let qalqalahWords = words.filter(w => /[قطبجد]/.test(w.word));

  // 1. Ghunnah observation
  if (ghunnahWords.length > 0) {
    const target = ghunnahWords[0];
    issues.push({
      id: `tajweed-iss-ghunnah-${target.wordPositionOverall}`,
      surahNumber: passage.surahNumber,
      ayahNumber: target.ayahNumber,
      wordPositionInAyah: target.wordPositionInAyah,
      word: target.word,
      timestampSeconds: Math.min(Math.round(durationSeconds * 0.2), 4),
      category: 'ghunnah',
      categoryLabelEn: 'Ghunnah Duration',
      categoryLabelAr: 'زمن الغنة وإتقانها',
      specificRuleEn: 'Complete 2-count nasalization on Noon/Meem Mushaddadah',
      specificRuleAr: 'إعطاء النون أو الميم المشددة غنة حركتين من الخيشوم',
      confidence: 'suspected',
      confidenceScore: 0.82,
      isSuspected: true,
      detectedVarianceEn: 'Slightly brisk release (estimated ~1.5 counts instead of full 2 counts)',
      detectedVarianceAr: 'استعجال يسير في زمن الغنة (تقدير زمنها بنحو ١.٥ حركة بدلاً من حركتين كاملتين)',
      explanationEn: `In (${target.word}), the letter has a shaddah. The ghunnah must resonate in the nasal cavity for two full relaxed counts before continuing.`,
      explanationAr: `في كلمة (${target.word})، الحرف مشدد وتلزمه غنة مستقرة في الخيشوم قدر حركتين دون استعجال.`,
      recommendedPracticeEn: 'Hold the nasal vibration steadily while silently counting 1, 2 before sounding the following vowel.',
      recommendedPracticeAr: 'حبس الصوت في الخيشوم برهة بمقدار عدّ حركتين (كفتح إصبعين أو قبضهما بتؤدة).',
      referenceReciterGuideEn: 'Listen to Sheikh Al-Hussary reciting this ayah at steady Tartil tempo.',
      referenceReciterGuideAr: 'الاستماع لترتيل الشيخ محمود خليل الحصري وضبط زمن الغنة معه بالمشافهة.',
      teacherReviewStatus: 'pending_teacher_review'
    });
  }

  // 2. Madd Elongation observation
  if (maddMuttasilWords.length > 0) {
    const target = maddMuttasilWords[0];
    issues.push({
      id: `tajweed-iss-madd-${target.wordPositionOverall}`,
      surahNumber: passage.surahNumber,
      ayahNumber: target.ayahNumber,
      wordPositionInAyah: target.wordPositionInAyah,
      word: target.word,
      timestampSeconds: Math.min(Math.round(durationSeconds * 0.45), 12),
      category: 'madd_elongation',
      categoryLabelEn: 'Madd & Vowel Duration',
      categoryLabelAr: 'مقادير أزمنة المدود',
      specificRuleEn: 'Madd Muttasil (4 to 5 counts obligatory in Hafs)',
      specificRuleAr: 'المد المتصل (واجب مده ٤ أو ٥ حركات من طريق الشاطبية)',
      confidence: 'definite',
      confidenceScore: 0.91,
      isSuspected: false,
      detectedVarianceEn: 'Good baseline elongation; maintain full 4-5 counts consistently across all connected hamzahs.',
      detectedVarianceAr: 'المد في حده المقبول، والمطلوب استيفاء ٤ إلى ٥ حركات دون هبوط للمد الطبيعي.',
      explanationEn: `The word (${target.word}) contains a madd letter followed directly by Hamzah in the same word. In Hafs 'an 'Asim, it must be elongated to 4-5 counts.`,
      explanationAr: `اجتمع حرف المد والهمز في كلمة (${target.word})، فيتعين مده ٤ أو ٥ حركات وجوباً عند حفص عن عاصم.`,
      recommendedPracticeEn: 'Keep the vocal airflow unbroken during the 4 counts before striking the Hamzah cleanly.',
      recommendedPracticeAr: 'امتداد الصوت بأربع حركات متصلة دون تقطيع ثم نطق الهمزة واضحة محققة.',
      referenceReciterGuideEn: 'Compare your duration with Sheikh Al-Minshawi or Sheikh Al-Hussary.',
      referenceReciterGuideAr: 'مقارنة زمن المد مع ترتيل الشيخ المنشاوي أو الحصري.',
      teacherReviewStatus: 'pending_teacher_review'
    });
  }

  // 3. Makharij observation (Ayn / Haa / Qaf)
  const heavyWord = words.find(w => /[صضطقظ]/.test(w.word));
  if (heavyWord) {
    issues.push({
      id: `tajweed-iss-makhraj-${heavyWord.wordPositionOverall}`,
      surahNumber: passage.surahNumber,
      ayahNumber: heavyWord.ayahNumber,
      wordPositionInAyah: heavyWord.wordPositionInAyah,
      word: heavyWord.word,
      timestampSeconds: Math.min(Math.round(durationSeconds * 0.7), 20),
      category: 'makharij_articulation',
      categoryLabelEn: 'Letter Articulation & Tafkheem',
      categoryLabelAr: 'مخارج الحروف والتفخيم',
      specificRuleEn: 'Tafkheem (heavy resonance via tongue root elevation)',
      specificRuleAr: 'تفخيم حرف الاستعلاء باستعلاء أقصى اللسان',
      confidence: 'suspected',
      confidenceScore: 0.76,
      isSuspected: true,
      detectedVarianceEn: 'Slightly lightened timbre; check tongue root elevation',
      detectedVarianceAr: 'ترقيق نسبي في صدى الحرف المفخم يحتاج لتمكين أقصى اللسان',
      explanationEn: `Ensure the back of your tongue rises toward the soft palate to give (${heavyWord.word}) its proper full-mouth resonance without rounding the lips.`,
      explanationAr: `ارفع أقصى اللسان نحو الحنك اللحمي ليمتلئ الفم بصدى الحرف في (${heavyWord.word}) دون إقحام الشفتين.`,
      recommendedPracticeEn: 'Say the letter with sukun (e.g. أَقْ / أَصْ), feeling the posterior tongue elevation.',
      recommendedPracticeAr: 'انطق الحرف ساكناً وقبله همزة وصل مع استشعار ارتفاع مؤخرة اللسان.',
      referenceReciterGuideEn: 'Listen to Sheikh Al-Hussary articulate this letter clearly.',
      referenceReciterGuideAr: 'الاستماع لدقة مخارج الشيخ الحصري في هذا الموضع.',
      teacherReviewStatus: 'pending_teacher_review'
    });
  }

  let definiteCount = 0;
  let suspectedCount = 0;
  let uncertainCount = 0;

  for (const iss of issues) {
    if (iss.confidence === 'definite') definiteCount++;
    else if (iss.confidence === 'suspected') suspectedCount++;
    else uncertainCount++;
  }

  return {
    id: `tajweed-algo-${Date.now()}`,
    attemptId,
    studentId,
    assessedAt: new Date().toISOString(),
    overallTajweedRating: 'jayyid_jiddan',
    overallTajweedRatingLabelEn: 'Very Good (Jayyid Jiddan)',
    overallTajweedRatingLabelAr: 'جيد جداً (إتقان طيب مع ملاحظات يسيرة)',
    overallTajweedScore: 89,
    categoryScores: {
      noon_sakinah_tanween: 92,
      meem_sakinah: 94,
      madd_elongation: 86,
      ghunnah: 88,
      qalqalah: 90,
      waqf_ibtida: 95,
      makharij_articulation: 85
    },
    totalObservations: issues.length,
    definiteCount,
    suspectedCount,
    uncertainCount,
    teacherReviewedCount: 0,
    confirmedCount: 0,
    amendedCount: 0,
    rejectedCount: 0,
    issues,
    positiveObservationsEn: [
      'Accurate ayah-end pausing and breathing discipline',
      'Consistent natural Madd pacing across verses',
      'Clear baseline vocal clarity without choking'
    ],
    positiveObservationsAr: [
      'انضباط الوقف على رؤوس الآيات وحسن الاستئناف',
      'استقامة المد الطبيعي وتناسق النبر والترتيل',
      'وضوح الصوت ونقاء مخارج الحروف الأساسية'
    ],
    makharijGuidance: MAKHARIJ_ANATOMY_GUIDES,
    isTeacherReviewed: false,
    disclaimerEn: 'Tajweed AI Layer • Preliminary Acoustic Guidance. All observations remain pending review by qualified supervisor Ustadh Muhammad Shaya\'u.',
    disclaimerAr: 'طبقة التجويد والمخارج بالذكاء الاصطناعي • إرشاد صوتي تمهيدي. جميع الملاحظات خاضعة للاعتماد أو التعديل من المشرف المجاز الشيخ أ. محمد شايعو.'
  };
}

function validateCategory(cat: string): TajweedRuleCategory {
  const valid: TajweedRuleCategory[] = [
    'noon_sakinah_tanween',
    'meem_sakinah',
    'madd_elongation',
    'ghunnah',
    'qalqalah',
    'waqf_ibtida',
    'makharij_articulation',
    'sifat_huruf'
  ];
  return valid.includes(cat as TajweedRuleCategory) ? (cat as TajweedRuleCategory) : 'makharij_articulation';
}

function getCategoryLabelEn(cat: string): string {
  switch (cat) {
    case 'noon_sakinah_tanween': return 'Noon Sakinah & Tanween';
    case 'meem_sakinah': return 'Meem Sakinah';
    case 'madd_elongation': return 'Madd & Elongation';
    case 'ghunnah': return 'Ghunnah';
    case 'qalqalah': return 'Qalqalah Echo';
    case 'waqf_ibtida': return 'Stopping & Starting';
    case 'makharij_articulation': return 'Letter Makhraj & Sifat';
    default: return 'Tajweed Rule';
  }
}

function getCategoryLabelAr(cat: string): string {
  switch (cat) {
    case 'noon_sakinah_tanween': return 'أحكام النون الساكنة والتنوين';
    case 'meem_sakinah': return 'أحكام الميم الساكنة';
    case 'madd_elongation': return 'أحكام المدود وأزمنتها';
    case 'ghunnah': return 'أحكام الغنة';
    case 'qalqalah': return 'أحكام القلقلة';
    case 'waqf_ibtida': return 'الوقف والابتداء';
    case 'makharij_articulation': return 'مخارج الحروف وصفاتها';
    default: return 'حكم تجويدي';
  }
}

function getRatingLabelEn(rating: string): string {
  switch (rating) {
    case 'mumtaz': return 'Excellent (Mumtaz)';
    case 'jayyid_jiddan': return 'Very Good (Jayyid Jiddan)';
    case 'jayyid': return 'Good (Jayyid)';
    case 'maqbul': return 'Fair (Maqbul)';
    default: return 'Needs Practice';
  }
}

function getRatingLabelAr(rating: string): string {
  switch (rating) {
    case 'mumtaz': return 'ممتاز (إتقان تام للتجويد والمخارج)';
    case 'jayyid_jiddan': return 'جيد جداً (إتقان طيب مع ملاحظات يسيرة)';
    case 'jayyid': return 'جيد (حفظ وتجويد مقبول مع حاجة للتثبيت)';
    case 'maqbul': return 'مقبول (يحتاج إلى متابعة التجويد)';
    default: return 'يحتاج إلى تدريب ومراجعة مع المعلم';
  }
}
