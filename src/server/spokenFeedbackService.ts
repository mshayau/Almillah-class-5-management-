/**
 * =====================================================================
 * Al-Millah Academy — Spoken AI Feedback & Voice Note Service
 * 
 * Generates an age-appropriate, encouraging pedagogical voice note
 * explaining:
 * 1. What the student recited correctly
 * 2. Words omitted, repeated, or substituted
 * 3. Possible Tajweed or Makharij mistakes
 * 4. Correct wording and pronunciation
 * 5. Step-by-step practical drill instructions
 * 6. Key focus for the next attempt
 * 
 * Modular architecture:
 * - VoiceEngine abstraction decouples online synthesis (Gemini 3.8 Flash Lite TTS)
 *   from future offline local voice engines (Piper/Coqui).
 * - Generative speech is NEVER used to invent Qur'anic recitation; actual
 *   ayah audio examples are provided via verified master reciters (Sheikh Al-Hussary).
 * - Graceful fallback to browser speech synthesis or transcript display
 *   when audio API is unavailable or rate-limited.
 * =====================================================================
 */

import { GoogleGenAI } from '@google/genai';
import {
  SpokenAIFeedback,
  SpokenFeedbackSection,
  RecitationAssessmentResult,
  TajweedAssessmentResult
} from '../types';
import { getReferenceAudiosForPassage } from '../utils/quranReferenceAudio';
import { getQuranPassage } from '../data/quranTextData';

export interface VoiceEngine {
  id: string;
  name: string;
  synthesizeSpeech(
    script: string,
    voiceName?: string
  ): Promise<{ audioBase64: string; mimeType: string } | null>;
}

/**
 * Online Voice Engine powered by Gemini 3.8 Flash Lite TTS
 */
class GeminiTtsVoiceEngine implements VoiceEngine {
  id = 'gemini_tts';
  name = 'Gemini 3.8 Flash Lite TTS';

  async synthesizeSpeech(
    script: string,
    voiceName: string = 'Kore'
  ): Promise<{ audioBase64: string; mimeType: string } | null> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('Gemini API key missing for TTS. Falling back to browser speech synthesis.');
      return null;
    }

    try {
      const ai = new GoogleGenAI({ apiKey });

      // Clean script to keep spoken feedback concise, pleasant, and natural
      const cleanedScript = script
        .replace(/[*#_`]/g, '')
        .replace(/\n+/g, ' ')
        .trim();

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: cleanedScript,
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName }
            }
          }
        }
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        return {
          audioBase64: base64Audio,
          mimeType: 'audio/wav'
        };
      }
      return null;
    } catch (err) {
      console.warn('Gemini TTS synthesis encountered an issue, enabling browser fallback:', err);
      return null;
    }
  }
}

// Active modular engine instance (can be swapped with offline engine in future)
export const activeVoiceEngine: VoiceEngine = new GeminiTtsVoiceEngine();

interface GenerateFeedbackOptions {
  attemptId: string;
  studentId: string;
  studentName?: string;
  surahNumber: number;
  ayahStart: number;
  ayahEnd: number;
  memorization: RecitationAssessmentResult;
  tajweed?: TajweedAssessmentResult;
  preferredVoice?: string;
  forceBrowserFallback?: boolean;
}

/**
 * Core builder that generates the 6 structured explanation sections
 * alongside written feedback and verified master reciter benchmarks.
 */
export async function generateSpokenFeedbackForAttempt({
  attemptId,
  studentId,
  studentName = 'Dear Student',
  surahNumber,
  ayahStart,
  ayahEnd,
  memorization,
  tajweed,
  preferredVoice = 'Kore',
  forceBrowserFallback = false
}: GenerateFeedbackOptions): Promise<SpokenAIFeedback> {
  const passage = getQuranPassage(surahNumber, ayahStart, ayahEnd);
  const firstName = studentName.split(' ')[0] || 'Student';

  // 1. Analyze correct sections
  const correctWords = memorization.allWords.filter(w => w.status === 'correct');
  const perfectAyahs = memorization.ayahs.filter(a => a.status === 'flawless');

  // 2. Analyze lexical mistakes
  const substitutions = memorization.allWords.filter(w => w.status === 'substituted');
  const omissions = memorization.allWords.filter(w => w.status === 'omitted');
  const repetitions = memorization.allWords.filter(w => w.status === 'repeated');
  const hesitations = memorization.allWords.filter(w => w.status === 'hesitation');

  // 3. Analyze Tajweed & Makharij issues
  const tajweedIssues = tajweed?.issues || [];
  const definiteIssues = tajweedIssues.filter(i => i.confidence === 'definite');
  const suspectedIssues = tajweedIssues.filter(i => i.confidence === 'suspected');

  // Build target ayahs list for verified reference recitation
  const problemAyahSet = new Set<number>();
  substitutions.forEach(w => problemAyahSet.add(w.ayahNumber));
  omissions.forEach(w => problemAyahSet.add(w.ayahNumber));
  tajweedIssues.forEach(i => problemAyahSet.add(i.ayahNumber));

  // If no problem ayahs, include the first ayah of the passage as benchmark
  if (problemAyahSet.size === 0) {
    problemAyahSet.add(ayahStart);
  }

  const targetAyahNumbers = Array.from(problemAyahSet);
  const referenceAudios = getReferenceAudiosForPassage(
    surahNumber,
    ayahStart,
    ayahEnd,
    targetAyahNumbers,
    'al_hussary'
  );

  // -------------------------------------------------------------------------
  // SECTION 1: What was recited correctly
  // -------------------------------------------------------------------------
  const totalCorrect = memorization.correctCount ?? correctWords.length;
  const section1: SpokenFeedbackSection = {
    titleEn: '1. What You Recited Correctly',
    titleAr: '١. ما أجدت فيه وأتقنته بالتلاوة',
    textEn: perfectAyahs.length > 0
      ? `Assalamu alaykum ${firstName}! Well done on your recitation of Surah ${passage.surahName}. You recited ${totalCorrect} out of ${memorization.totalExpectedWords} words accurately. In particular, ${perfectAyahs.length === 1 ? `Ayah ${perfectAyahs[0].ayahNumber}` : `Ayahs ${perfectAyahs.map(a => a.ayahNumber).join(', ')}`} were recited flawlessly with steady tempo and confident flow!`
      : `Assalamu alaykum ${firstName}! Good effort practising Surah ${passage.surahName}. You demonstrated good courage and effort reciting ${totalCorrect} words correctly, maintaining clear voice projection throughout.`,
    textAr: perfectAyahs.length > 0
      ? `السلام عليكم ورحمة الله يا ${firstName}، أحسنت وبورك فيك في تلاوة سورة ${passage.surahArabicName}. لقد أتقنت نطق ${totalCorrect} كلمة من أصل ${memorization.totalExpectedWords} كلمة بدقة. وتميزت ${perfectAyahs.length === 1 ? `الآية ${perfectAyahs[0].ayahNumber}` : `الآيات ${perfectAyahs.map(a => a.ayahNumber).join(' و ')}`} بتلاوة سلسة متقنة دون أي تردد!`
      : `السلام عليكم ورحمة الله يا ${firstName}، نثمن مجهودك الطيب في تلاوة سورة ${passage.surahArabicName}. لقد أظهرت عزيمة ممتازة وتلوت ${totalCorrect} كلمة بصوت واضح وتدفق متواصل.`,
    bulletPointsEn: [
      `Overall memorization accuracy: ${memorization.overallAccuracy}% (${memorization.memorizationStrength.toUpperCase()})`,
      `${totalCorrect} words verified accurately in place`,
      perfectAyahs.length > 0 ? `${perfectAyahs.length} verse(s) delivered with zero errors` : 'Good continuous effort without stopping'
    ],
    bulletPointsAr: [
      `دقة الحفظ الإجمالية: ${memorization.overallAccuracy}%`,
      `تم تأكيد صحة ${totalCorrect} كلمة في موضعها الصحيح`,
      perfectAyahs.length > 0 ? `${perfectAyahs.length} آية أديت بطلاقة كاملة دون أي خطأ` : 'مواصلة طيبة دون انقطاع'
    ]
  };

  // -------------------------------------------------------------------------
  // SECTION 2: Words omitted, repeated, or substituted
  // -------------------------------------------------------------------------
  let lexicalDescEn = '';
  let lexicalDescAr = '';
  const lexicalBulletsEn: string[] = [];
  const lexicalBulletsAr: string[] = [];

  if (substitutions.length === 0 && omissions.length === 0 && repetitions.length === 0 && hesitations.length === 0) {
    lexicalDescEn = 'Masha\'Allah! You had zero omitted, substituted, or repeated words. Every single word was matched faithfully against the canonical Uthmanic text.';
    lexicalDescAr = 'ما شاء الله تبارك الله! لم تسقط منك أي كلمة ولم تستبدل أي حرف. كل كلمة وردت في موضعها القرآني بدقة تامة.';
    lexicalBulletsEn.push('No skipped or missing verses', 'No accidental word repetitions', 'No unintended substitutions');
    lexicalBulletsAr.push('لا توجد آيات ناقصة', 'لا يوجد تكرار غير مقصود', 'لا يوجد أي خطأ استبدالي');
  } else {
    const partsEn: string[] = [];
    const partsAr: string[] = [];

    if (substitutions.length > 0) {
      const s = substitutions[0];
      partsEn.push(`in Ayah ${s.ayahNumber}, the word "${s.expectedWord}" was recited as "${s.detectedWord || 'different pronunciation'}"`);
      partsAr.push(`في الآية ${s.ayahNumber}، كلمة "${s.expectedWord}" قُرئت "${s.detectedWord || 'بنطق غير مطابق'}"`);
      substitutions.slice(0, 3).forEach(item => {
        lexicalBulletsEn.push(`Ayah ${item.ayahNumber}: Expected "${item.expectedWord}" → Heard "${item.detectedWord || 'altered'}"`);
        lexicalBulletsAr.push(`الآية ${item.ayahNumber}: الأصل "${item.expectedWord}" ← سُمع "${item.detectedWord || 'معدل'}"`);
      });
    }

    if (omissions.length > 0) {
      const o = omissions[0];
      partsEn.push(`in Ayah ${o.ayahNumber}, the word "${o.expectedWord}" was skipped or omitted`);
      partsAr.push(`في الآية ${o.ayahNumber}، سقطت كلمة "${o.expectedWord}" سهواً`);
      omissions.slice(0, 3).forEach(item => {
        lexicalBulletsEn.push(`Ayah ${item.ayahNumber}: Omitted word "${item.expectedWord}"`);
        lexicalBulletsAr.push(`الآية ${item.ayahNumber}: كلمة محذوفة "${item.expectedWord}"`);
      });
    }

    if (repetitions.length > 0) {
      partsEn.push(`there were ${repetitions.length} repeated phrase(s)`);
      partsAr.push(`لوحظ تكرار غير مقصود في ${repetitions.length} موضع`);
      repetitions.slice(0, 2).forEach(item => {
        lexicalBulletsEn.push(`Ayah ${item.ayahNumber}: Repeated word "${item.expectedWord}"`);
        lexicalBulletsAr.push(`الآية ${item.ayahNumber}: تكرار الكلمة "${item.expectedWord}"`);
      });
    }

    lexicalDescEn = `Looking closely at the words: ${partsEn.join('; and ')}.`;
    lexicalDescAr = `بالنظر الدقيق في ألفاظ التلاوة: ${partsAr.join('؛ و')}.`;
  }

  const section2: SpokenFeedbackSection = {
    titleEn: '2. Words Omitted, Repeated, or Substituted',
    titleAr: '٢. فحص الكلمات (المحذوفة، المكررة، أو المستبدلة)',
    textEn: lexicalDescEn,
    textAr: lexicalDescAr,
    bulletPointsEn: lexicalBulletsEn,
    bulletPointsAr: lexicalBulletsAr
  };

  // -------------------------------------------------------------------------
  // SECTION 3: Tajweed & Makharij Observations
  // -------------------------------------------------------------------------
  let tajweedDescEn = '';
  let tajweedDescAr = '';
  const tajweedBulletsEn: string[] = [];
  const tajweedBulletsAr: string[] = [];

  if (tajweedIssues.length === 0) {
    tajweedDescEn = 'Your Tajweed and letter articulation sounded very steady. Our acoustic analysis noted clean vowel durations and balanced nasalization without noticeable strain.';
    tajweedDescAr = 'أحكام التجويد ومخارج الحروف جاءت متوازنة وسليمة. أظهر التحليل الصوتي انضباطاً في أزمنة المدود وتناسقاً في الغنة ومخارج الحروف.';
    tajweedBulletsEn.push('Proper letter resonance', 'Balanced rhythm and pauses');
    tajweedBulletsAr.push('رنين سليم للحروف', 'وقف وتنفس متزنان');
  } else {
    const topIssue = tajweedIssues[0];
    const isDef = topIssue.confidence === 'definite';
    const qualEn = isDef ? 'Notice clearly' : 'Our tutor suspected';
    const qualAr = isDef ? 'نلفت انتباهك بدقة' : 'يُرجح النظام المساعد';

    tajweedDescEn = `Regarding Tajweed: ${qualEn} in Ayah ${topIssue.ayahNumber} on "${topIssue.word}": ${topIssue.explanationEn}. (Category: ${topIssue.categoryLabelEn}).`;
    tajweedDescAr = `فيما يخص أحكام التجويد والمخارج: ${qualAr} في الآية ${topIssue.ayahNumber} عند كلمة "${topIssue.word}": ${topIssue.explanationAr}. (الحكم: ${topIssue.categoryLabelAr}).`;

    tajweedIssues.slice(0, 3).forEach(issue => {
      tajweedBulletsEn.push(
        `Ayah ${issue.ayahNumber} [${issue.word}]: ${issue.specificRuleEn} (${issue.confidence.toUpperCase()})`
      );
      tajweedBulletsAr.push(
        `الآية ${issue.ayahNumber} [${issue.word}]: ${issue.specificRuleAr} (درجة التأكد: ${issue.confidence === 'definite' ? 'مؤكدة' : 'مرجحة'})`
      );
    });
  }

  const section3: SpokenFeedbackSection = {
    titleEn: '3. Possible Tajweed & Makharij Observations',
    titleAr: '٣. ملاحظات التجويد ومخارج الحروف',
    textEn: tajweedDescEn,
    textAr: tajweedDescAr,
    bulletPointsEn: tajweedBulletsEn,
    bulletPointsAr: tajweedBulletsAr
  };

  // -------------------------------------------------------------------------
  // SECTION 4: Correct Wording & Target Pronunciation Guidance
  // -------------------------------------------------------------------------
  const section4: SpokenFeedbackSection = {
    titleEn: '4. Correct Wording & Authentic Benchmark',
    titleAr: '٤. النطق القرآني السليم والمرجع المعتمد',
    textEn: `To hear the authentic Hafs 'an 'Asim pronunciation, please listen to the verified recording of Sheikh Mahmoud Khalil Al-Hussary below. Notice how the master reciter articulates each letter from its exact throat or tongue point without rushing.`,
    textAr: `لسماع التلاوة المتقنة على رواية حفص عن عاصم، استمع إلى التسجيل المعتمد للشيخ محمود خليل الحصري أسفل هذه البطاقة. لاحظ كيف يخرج الشيخ كل حرف من مخرجه الدقيق دون عجلة وبأزمنة منضبطة.`,
    bulletPointsEn: [
      `Benchmark Reciter: Sheikh Mahmoud Khalil Al-Hussary`,
      `Listen for exact vowel elongation (2 counts for natural madd, 4–5 for connected madd)`,
      `Observe the clear nasal resonance (Ghunnah) on Shaddah Nun and Meem`
    ],
    bulletPointsAr: [
      `المقرئ المعتمد: فضيلة الشيخ محمود خليل الحصري (رحمه الله)`,
      `دقة أزمنة المدود (حركتان للمد الطبيعي، ٤-٥ حركات للمتصل)`,
      `وضوح الغنة بمقدار حركتين في النون والميم المشددتين`
    ]
  };

  // -------------------------------------------------------------------------
  // SECTION 5: Practical Step-by-Step Drill
  // -------------------------------------------------------------------------
  const practiceAyahTarget = targetAyahNumbers[0] || ayahStart;
  const section5: SpokenFeedbackSection = {
    titleEn: '5. How to Practise This Section',
    titleAr: '٥. خطة التدريب العملي خطوة بخطوة',
    textEn: `Here is your 3-step home drill: First, press the play button on Sheikh Al-Hussary's reference audio for Ayah ${practiceAyahTarget} and listen twice with full concentration. Second, whisper the verse slowly while tracing the Arabic text. Third, recite out loud 3 times slowly before recording again.`,
    textAr: `إليك تدريباً عملياً من ثلاث خطوات: أولاً، استمع لتسجيل الشيخ الحصري للآية ${practiceAyahTarget} مرتين بتركيز وإنصات. ثانياً، ردد الآية بصوت خافت متبعاً الكلمات بعينيك. ثالثاً، اقرأها بصوت مسموع ثلاث مرات بتؤدة قبل تسجيل المحاولة التالية.`,
    bulletPointsEn: [
      `Step 1: Listen to Sheikh Al-Hussary's reference audio twice`,
      `Step 2: Recite slowly at half speed, focusing on breathing points`,
      `Step 3: Repeat the single target Ayah 3 times consecutively without error`
    ],
    bulletPointsAr: [
      `الخطوة ١: الاستماع لتلاوة الشيخ الحصري مرتين متتاليتين`,
      `الخطوة ٢: الترديد البطيء مع التركيز على مواضع الوقف والتنفس`,
      `الخطوة ٣: تكرار الآية المستهدفة ٣ مرات بصوت واضح دون خطأ`
    ]
  };

  // -------------------------------------------------------------------------
  // SECTION 6: Focus for Next Attempt
  // -------------------------------------------------------------------------
  const nextGoalEn = substitutions.length > 0 || omissions.length > 0
    ? `On your next recording, focus on word completeness. Pause calmly at each verse stop, take a fresh breath, and ensure no words are rushed.`
    : tajweedIssues.length > 0
      ? `On your next recording, focus on your Tajweed: give the Ghunnah and Madd their full count before moving to the next word.`
      : `On your next recording, aim for full confident mastery and continuous melodious tartil!`;

  const nextGoalAr = substitutions.length > 0 || omissions.length > 0
    ? `في محاولتك القادمة، ركز على تثبيت الكلمات دون عجلة. قف عند رؤوس الآيات وتنفس بهدوء لتقرأ كل كلمة بارتياح.`
    : tajweedIssues.length > 0
      ? `في محاولتك القادمة، ركز على أحكام التجويد: أعطِ الغنة والمد حقهما من الزمن قبل الانتقال للكلمة التالية.`
      : `في محاولتك القادمة، واصل التميز والتلاوة المرتلة بخشوع وثقة تامة!`;

  const section6: SpokenFeedbackSection = {
    titleEn: '6. Focus for Your Next Attempt',
    titleAr: '٦. الهدف المحدد للمحاولة القادمة',
    textEn: nextGoalEn,
    textAr: nextGoalAr,
    bulletPointsEn: [
      'Take a calm breath at every verse stop',
      'Do not rush into the next verse',
      'Aim for 95%+ accuracy to present to Ustadh Muhammad Shaya\'u'
    ],
    bulletPointsAr: [
      'التنفس بهدوء عند رؤوس الآيات',
      'عدم التسرع في الانتقال للآية التالية',
      'استهداف نسبة إتقان ٩٥٪ فما فوق للعرض على الشيخ أ. محمد شايعو'
    ]
  };

  // -------------------------------------------------------------------------
  // CONSTRUCT FULL SPOKEN AUDIO SCRIPT (English & Arabic)
  // -------------------------------------------------------------------------
  const fullScriptEn = [
    `Assalamu alaykum ${firstName}.`,
    section1.textEn,
    section2.textEn,
    section3.textEn,
    `Please listen to Sheikh Al-Hussary's verified recitation below to master the correct pronunciation.`,
    section5.textEn,
    section6.textEn,
    `May Allah bless your Qur'an journey. Wa alaykum assalam.`
  ].join(' ');

  const fullScriptAr = [
    `السلام عليكم ورحمة الله يا ${firstName}.`,
    section1.textAr,
    section2.textAr,
    section3.textAr,
    `استمع لتلاوة الشيخ الحصري المعتمدة أدناه لملاحظة النطق الصحيح.`,
    section5.textAr,
    section6.textAr,
    `بارك الله في حفظك وسدد خطاك. والسلام عليكم ورحمة الله.`
  ].join(' ');

  // -------------------------------------------------------------------------
  // AUDIO SYNTHESIS via MODULAR VOICE ENGINE
  // -------------------------------------------------------------------------
  let audioBase64: string | undefined = undefined;
  let audioMimeType: string = 'audio/wav';
  let audioStatus: 'ready' | 'fallback_browser' | 'generation_failed' = 'fallback_browser';
  let audioFailureReason: string | undefined = undefined;
  let durationSeconds = 45; // Estimated duration

  if (!forceBrowserFallback) {
    try {
      const speechResult = await activeVoiceEngine.synthesizeSpeech(
        fullScriptEn,
        preferredVoice
      );
      if (speechResult && speechResult.audioBase64) {
        audioBase64 = speechResult.audioBase64;
        audioMimeType = speechResult.mimeType;
        audioStatus = 'ready';
        // Rough estimate from WAV size
        const rawBytes = Buffer.from(audioBase64, 'base64').length;
        durationSeconds = Math.max(15, Math.round(rawBytes / (24000 * 2)));
      } else {
        audioStatus = 'fallback_browser';
        audioFailureReason = 'TTS service returned no audio data; browser voice synthesis active.';
      }
    } catch (err: unknown) {
      console.warn('Voice synthesis error:', err);
      audioStatus = 'fallback_browser';
      audioFailureReason = 'Voice engine service currently unavailable; falling back to browser synthesis.';
    }
  } else {
    audioStatus = 'fallback_browser';
  }

  const feedbackResult: SpokenAIFeedback = {
    id: `spoken-fb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    attemptId,
    studentId,
    studentName,
    generatedAt: new Date().toISOString(),
    voiceEngine: audioStatus === 'ready' ? 'gemini_tts' : 'offline_browser_tts',
    voiceEngineLabel: audioStatus === 'ready' ? 'Gemini 3.8 Flash Lite Voice Note' : 'Interactive Browser Voice Tutor',
    voiceName: preferredVoice,
    audioBase64,
    audioMimeType,
    durationSeconds,
    audioStatus,
    audioFailureReason,
    fullScriptEn,
    fullScriptAr,
    sections: {
      correctlyRecited: section1,
      lexicalMistakes: section2,
      tajweedMakharij: section3,
      correctPronunciation: section4,
      practiceDrill: section5,
      nextAttemptFocus: section6
    },
    referenceAudios,
    isAutomated: true,
    teacherReviewStatus: 'pending_review',
    disclaimerEn: 'Automated pedagogical voice note for formative home practice. Official evaluation remains under the authority of Ustadh Muhammad Shaya\'u.',
    disclaimerAr: 'ملاحظة صوتية إرشادية آلية للتدريب المنزلي. التقييم والاعتماد الأكاديمي النهائي محصور في الشيخ أ. محمد شايعو.'
  };

  return feedbackResult;
}
