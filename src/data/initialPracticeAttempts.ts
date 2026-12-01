import { RecitationPracticeAttempt } from '../types';

export const INITIAL_PRACTICE_ATTEMPTS: RecitationPracticeAttempt[] = [
  {
    id: 'practice-attempt-001',
    studentId: 'std-001',
    studentName: 'Abdullahi Ibrahim Rasheed',
    surahNumber: 78,
    surahName: 'An-Naba',
    surahArabicName: 'النبأ',
    ayahStart: 1,
    ayahEnd: 16,
    startPage: 582,
    endPage: 582,
    totalAyahs: 16,
    durationSeconds: 78,
    recordedAt: '2026-09-02T09:30:00.000Z',
    status: 'submitted_for_review',
    statusLabelEn: 'Awaiting Assessment / Teacher Review',
    statusLabelAr: 'قيد مراجعة وتقييم المعلم',
    weeklyTargetId: 'target-001',
    notes: 'Focus on clear Qalqalah on (الْعَظِيمِ) and proper ghunnah duration on (عَمَّ).',
    teacherFeedback: 'Good flow and steady pacing. Be mindful of lengthening the madd in (وَجَنَّاتٍ أَلْفَافًا).',
    studentConsentGranted: true,
    retentionNoticeAcknowledged: true,
    assessment: {
      id: 'assess-sample-001',
      attemptId: 'practice-attempt-001',
      studentId: 'std-001',
      assessedAt: '2026-09-02T09:32:00.000Z',
      engineVersion: 'Al-Millah AI Engine v2.0 (Gemini 3.8 Flash Speech Alignment)',
      overallAccuracy: 95,
      memorizationStrength: 'excellent',
      memorizationStrengthAr: 'ممتاز (حفظ متقن)',
      totalExpectedWords: 43,
      correctCount: 41,
      substitutionCount: 1,
      omissionCount: 0,
      repetitionCount: 0,
      hesitationCount: 1,
      audioClarity: 'clear',
      audioClarityLabelEn: 'Clear & Audible',
      audioClarityLabelAr: 'صوت واضح ونقي',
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
              isUncertain: false,
              timestampSeconds: 2,
              feedback: 'تلاوة صحيحة مع مراعاة الغنة في الميم المشددة',
              feedbackEn: 'Correct with proper ghunnah on shaddah meem'
            },
            {
              ayahNumber: 1,
              wordPositionInAyah: 2,
              wordPositionOverall: 2,
              expectedWord: 'يَتَسَاءَلُونَ',
              detectedWord: 'يَتَسَاءَلُونَ',
              status: 'correct',
              confidence: 0.97,
              isUncertain: false,
              timestampSeconds: 4,
              feedback: 'مد متصل ٤-٥ حركات متقن',
              feedbackEn: 'Accurate connected madd'
            }
          ]
        },
        {
          ayahNumber: 2,
          arabicText: 'عَنِ النَّبَإِ الْعَظِيمِ',
          status: 'flawless',
          accuracyPercentage: 100,
          totalWords: 3,
          correctWords: 3,
          errorCount: 0,
          words: [
            {
              ayahNumber: 2,
              wordPositionInAyah: 1,
              wordPositionOverall: 3,
              expectedWord: 'عَنِ',
              detectedWord: 'عَنِ',
              status: 'correct',
              confidence: 0.96,
              isUncertain: false,
              timestampSeconds: 6
            },
            {
              ayahNumber: 2,
              wordPositionInAyah: 2,
              wordPositionOverall: 4,
              expectedWord: 'النَّبَإِ',
              detectedWord: 'النَّبَإِ',
              status: 'correct',
              confidence: 0.95,
              isUncertain: false,
              timestampSeconds: 8
            },
            {
              ayahNumber: 2,
              wordPositionInAyah: 3,
              wordPositionOverall: 5,
              expectedWord: 'الْعَظِيمِ',
              detectedWord: 'الْعَظِيمِ',
              status: 'correct',
              confidence: 0.96,
              isUncertain: false,
              timestampSeconds: 10
            }
          ]
        },
        {
          ayahNumber: 5,
          arabicText: 'ثُمَّ كَلَّا سَيَعْلَمُونَ',
          status: 'minor_issues',
          accuracyPercentage: 67,
          totalWords: 3,
          correctWords: 2,
          errorCount: 1,
          words: [
            {
              ayahNumber: 5,
              wordPositionInAyah: 1,
              wordPositionOverall: 11,
              expectedWord: 'ثُمَّ',
              detectedWord: 'ثُمَّ',
              status: 'hesitation',
              confidence: 0.85,
              isUncertain: false,
              timestampSeconds: 18,
              feedback: 'تردد يسير قبل النطق بحرف الثاء. واصل التلاوة بثقة.',
              feedbackEn: 'Brief hesitation before verse start. Maintain rhythm.'
            },
            {
              ayahNumber: 5,
              wordPositionInAyah: 2,
              wordPositionOverall: 12,
              expectedWord: 'كَلَّا',
              detectedWord: 'كَلَّا',
              status: 'correct',
              confidence: 0.95,
              isUncertain: false,
              timestampSeconds: 20
            },
            {
              ayahNumber: 5,
              wordPositionInAyah: 3,
              wordPositionOverall: 13,
              expectedWord: 'سَيَعْلَمُونَ',
              detectedWord: 'سَيَعْلَمُونَ',
              status: 'correct',
              confidence: 0.94,
              isUncertain: false,
              timestampSeconds: 22
            }
          ]
        }
      ],
      allWords: [
        {
          ayahNumber: 1,
          wordPositionInAyah: 1,
          wordPositionOverall: 1,
          expectedWord: 'عَمَّ',
          detectedWord: 'عَمَّ',
          status: 'correct',
          confidence: 0.98,
          isUncertain: false,
          timestampSeconds: 2,
          feedback: 'تلاوة صحيحة مع مراعاة الغنة في الميم المشددة',
          feedbackEn: 'Correct with proper ghunnah on shaddah meem'
        },
        {
          ayahNumber: 1,
          wordPositionInAyah: 2,
          wordPositionOverall: 2,
          expectedWord: 'يَتَسَاءَلُونَ',
          detectedWord: 'يَتَسَاءَلُونَ',
          status: 'correct',
          confidence: 0.97,
          isUncertain: false,
          timestampSeconds: 4,
          feedback: 'مد متصل ٤-٥ حركات متقن',
          feedbackEn: 'Accurate connected madd'
        },
        {
          ayahNumber: 2,
          wordPositionInAyah: 1,
          wordPositionOverall: 3,
          expectedWord: 'عَنِ',
          detectedWord: 'عَنِ',
          status: 'correct',
          confidence: 0.96,
          isUncertain: false,
          timestampSeconds: 6
        },
        {
          ayahNumber: 2,
          wordPositionInAyah: 2,
          wordPositionOverall: 4,
          expectedWord: 'النَّبَإِ',
          detectedWord: 'النَّبَإِ',
          status: 'correct',
          confidence: 0.95,
          isUncertain: false,
          timestampSeconds: 8
        },
        {
          ayahNumber: 2,
          wordPositionInAyah: 3,
          wordPositionOverall: 5,
          expectedWord: 'الْعَظِيمِ',
          detectedWord: 'الْعَظِيمِ',
          status: 'correct',
          confidence: 0.96,
          isUncertain: false,
          timestampSeconds: 10
        },
        {
          ayahNumber: 3,
          wordPositionInAyah: 1,
          wordPositionOverall: 6,
          expectedWord: 'الَّذِي',
          detectedWord: 'الَّذِي',
          status: 'correct',
          confidence: 0.95,
          isUncertain: false,
          timestampSeconds: 12
        },
        {
          ayahNumber: 3,
          wordPositionInAyah: 2,
          wordPositionOverall: 7,
          expectedWord: 'هُمْ',
          detectedWord: 'هُمْ',
          status: 'correct',
          confidence: 0.94,
          isUncertain: false,
          timestampSeconds: 13
        },
        {
          ayahNumber: 3,
          wordPositionInAyah: 3,
          wordPositionOverall: 8,
          expectedWord: 'فِيهِ',
          detectedWord: 'فِيهِ',
          status: 'correct',
          confidence: 0.96,
          isUncertain: false,
          timestampSeconds: 14
        },
        {
          ayahNumber: 3,
          wordPositionInAyah: 4,
          wordPositionOverall: 9,
          expectedWord: 'مُخْتَلِفُونَ',
          detectedWord: 'مُخْتَلِفُونَ',
          status: 'correct',
          confidence: 0.94,
          isUncertain: false,
          timestampSeconds: 16
        },
        {
          ayahNumber: 4,
          wordPositionInAyah: 1,
          wordPositionOverall: 10,
          expectedWord: 'كَلَّا',
          detectedWord: 'كَلَّا',
          status: 'correct',
          confidence: 0.96,
          isUncertain: false,
          timestampSeconds: 17
        },
        {
          ayahNumber: 5,
          wordPositionInAyah: 1,
          wordPositionOverall: 11,
          expectedWord: 'ثُمَّ',
          detectedWord: 'ثُمَّ',
          status: 'hesitation',
          confidence: 0.85,
          isUncertain: false,
          timestampSeconds: 18,
          feedback: 'تردد يسير قبل النطق بحرف الثاء. واصل التلاوة بثقة.',
          feedbackEn: 'Brief hesitation before verse start. Maintain rhythm.'
        },
        {
          ayahNumber: 5,
          wordPositionInAyah: 2,
          wordPositionOverall: 12,
          expectedWord: 'كَلَّا',
          detectedWord: 'كَلَّا',
          status: 'correct',
          confidence: 0.95,
          isUncertain: false,
          timestampSeconds: 20
        },
        {
          ayahNumber: 5,
          wordPositionInAyah: 3,
          wordPositionOverall: 13,
          expectedWord: 'سَيَعْلَمُونَ',
          detectedWord: 'سَيَعْلَمُونَ',
          status: 'correct',
          confidence: 0.94,
          isUncertain: false,
          timestampSeconds: 22
        }
      ],
      summaryEn: 'High memorization accuracy across the assigned passage with steady recitation rhythm.',
      summaryAr: 'حفظ متقن ومتميز للمقطع القرآني مع ضبط مخارج الحروف الأساسية والتسلسل السليم.',
      strengthsEn: [
        'Clear vocal projection and articulation of Makharij',
        'Accurate connected elongation (Madd Muttasil) on (يَتَسَاءَلُونَ)',
        'Steady recitation rhythm'
      ],
      strengthsAr: [
        'وضوح مخارج الحروف وصفاتها الأساسية',
        'إتقان المد المتصل في قوله تعالى (يَتَسَاءَلُونَ)',
        'استقامة الوزن والترتيل'
      ],
      recommendedPracticeSections: [
        {
          ayahNumber: 5,
          text: 'ثُمَّ كَلَّا سَيَعْلَمُونَ',
          reason: 'Reinforce smooth transition to avoid hesitation on verse 5',
          reasonAr: 'تثبيت الوصل لتجنب التردد في بداية الآية الخامسة'
        }
      ],
      isTeacherApproved: false,
      disclaimerEn: 'AI Practice Assessment • Formative Self-Study Tool. Official memorization scores and approvals are granted exclusively by Ustadh Muhammad Shaya\'u.',
      disclaimerAr: 'تقييم الحفظ بالذكاء الاصطناعي • أداة مساعدة للتدريب الذاتي فقط. الاعتماد الأكاديمي والدرجات الرسمية تصدر حصرياً من قبل المشرف الشيخ أ. محمد شايعو.',
      tajweed: {
        id: 'tajweed-sample-001',
        attemptId: 'practice-attempt-001',
        studentId: 'std-001',
        assessedAt: '2026-09-02T09:32:00.000Z',
        overallTajweedRating: 'jayyid_jiddan',
        overallTajweedRatingLabelEn: 'Very Good (Jayyid Jiddan)',
        overallTajweedRatingLabelAr: 'جيد جداً (إتقان طيب مع ملاحظات يسيرة)',
        overallTajweedScore: 92,
        categoryScores: {
          noon_sakinah_tanween: 95,
          meem_sakinah: 94,
          madd_elongation: 90,
          ghunnah: 92,
          qalqalah: 96,
          waqf_ibtida: 98,
          makharij_articulation: 88
        },
        totalObservations: 3,
        definiteCount: 1,
        suspectedCount: 1,
        uncertainCount: 1,
        teacherReviewedCount: 2,
        confirmedCount: 1,
        amendedCount: 1,
        rejectedCount: 0,
        issues: [
          {
            id: 'tajweed-iss-001',
            surahNumber: 78,
            ayahNumber: 1,
            wordPositionInAyah: 1,
            word: 'عَمَّ',
            timestampSeconds: 2,
            category: 'ghunnah',
            categoryLabelEn: 'Ghunnah Duration',
            categoryLabelAr: 'أحكام الغنة ومقدارها',
            specificRuleEn: 'Complete 2-count nasalization on Meem Mushaddadah',
            specificRuleAr: 'إعطاء الميم المشددة غنة حركتين من الخيشوم',
            confidence: 'definite',
            confidenceScore: 0.95,
            isSuspected: false,
            detectedVarianceEn: 'Slightly brisk release (estimated ~1.5 counts instead of full 2 counts)',
            detectedVarianceAr: 'استعجال يسير في زمن الغنة (نحو ١.٥ حركة بدلاً من حركتين كاملتين)',
            explanationEn: 'In (عَمَّ), the Meem is doubled with shaddah. The sound must resonate inside the nasal cavity for two steady beats before opening the mouth for fathah.',
            explanationAr: 'في قوله تعالى (عَمَّ)، الميم مشددة وتلزمها غنة أكمل ما تكون بمقدار حركتين في الخيشوم دون تعجل.',
            recommendedPracticeEn: 'Keep lips softly closed while mentally counting 1, 2 with relaxed breathing.',
            recommendedPracticeAr: 'إلزام النفس بالعد حركتين متوازنتين والخيشوم يهتز قبل فتح الفم بالألف.',
            referenceReciterGuideEn: 'Model benchmark: Sheikh Mahmoud Khalil Al-Hussary reciting Surah An-Naba, Ayah 1.',
            referenceReciterGuideAr: 'المعيار المعتمد: تلاوة الشيخ محمود خليل الحصري (مصحف الترتيل - سورة النبأ آية ١).',
            teacherReviewStatus: 'confirmed_by_teacher',
            reviewedByTeacherName: "Ustadh Muhammad Shaya'u",
            reviewedAt: '2026-09-02T11:15:00.000Z'
          },
          {
            id: 'tajweed-iss-002',
            surahNumber: 78,
            ayahNumber: 1,
            wordPositionInAyah: 2,
            word: 'يَتَسَاءَلُونَ',
            timestampSeconds: 4,
            category: 'madd_elongation',
            categoryLabelEn: 'Madd & Vowel Elongation',
            categoryLabelAr: 'أحكام المدود وأزمنتها',
            specificRuleEn: 'Madd Muttasil (Obligatory 4-5 counts in Hafs)',
            specificRuleAr: 'المد المتصل (واجب مده ٤ أو ٥ حركات من طريق الشاطبية)',
            confidence: 'suspected',
            confidenceScore: 0.84,
            isSuspected: true,
            detectedVarianceEn: 'Slightly short elongation (approaching 3 counts rather than 4 full counts)',
            detectedVarianceAr: 'قصر نسبي في زمن المد المتصل (يقارب ٣ حركات بدلاً من ٤ حركات)',
            explanationEn: 'The word (يَتَسَاءَلُونَ) has a madd letter followed by Hamzah in the same word. In Hafs \'an \'Asim, it must receive 4 to 5 counts.',
            explanationAr: 'اجتمع حرف المد والهمز في كلمة (يَتَسَاءَلُونَ)، وحكمه الوجوب بمقدار ٤ أو ٥ حركات عند حفص.',
            recommendedPracticeEn: 'Hold the vowel steadily with constant airflow before striking the Hamzah cleanly.',
            recommendedPracticeAr: 'مد الصوت بأربع حركات متصلة بانسياب قبل نطق الهمزة دون اهتزاز.',
            referenceReciterGuideEn: 'Model benchmark: Sheikh Al-Hussary Hafs murattal.',
            referenceReciterGuideAr: 'المعيار المعتمد: تلاوة الشيخ الحصري.',
            teacherReviewStatus: 'amended_by_teacher',
            teacherAmendedNote: 'Approved by Ustadh Muhammad Shaya\'u: Madd length is around 3.5 counts, which is very close. Practice maintaining full 4 counts.',
            reviewedByTeacherName: "Ustadh Muhammad Shaya'u",
            reviewedAt: '2026-09-02T11:18:00.000Z'
          },
          {
            id: 'tajweed-iss-003',
            surahNumber: 78,
            ayahNumber: 2,
            wordPositionInAyah: 3,
            word: 'الْعَظِيمِ',
            timestampSeconds: 10,
            category: 'makharij_articulation',
            categoryLabelEn: 'Letter Articulation & Tafkheem',
            categoryLabelAr: 'مخارج الحروف والتفخيم',
            specificRuleEn: 'Makhraj and Tafkheem of Dhaa (ظ)',
            specificRuleAr: 'مخرج حرف الظاء وتفخيمه باستعلاء أقصى اللسان',
            confidence: 'uncertain',
            confidenceScore: 0.55,
            isSuspected: true,
            detectedVarianceEn: 'Acoustic signal indicates possible slight thinning of Dhaa toward Zaa (ظ -> ز)',
            detectedVarianceAr: 'إشارة صوتية محتملة لترقيق الظاء والميل نحو الزاي المعجمة',
            explanationEn: 'The letter Dhaa (ظ) is articulated by placing the tongue tip against the edges of the upper incisors with rear tongue elevation. It must not sound like a standard Zaa (ز).',
            explanationAr: 'تخرج الظاء من طرف اللسان مع أطراف الثنايا العليا مع التفخيم، ويجب الحذر من إخراجها كالزاي.',
            recommendedPracticeEn: 'Place the tip of your tongue slightly between your front teeth and blow softly with deep resonance.',
            recommendedPracticeAr: 'إخراج رأس اللسان قليلاً مع أطراف الأسنان العليا وتفخيم الصوت دون إطباق الشفتين.',
            referenceReciterGuideEn: 'Listen to Sheikh Al-Hussary recite verse 2.',
            referenceReciterGuideAr: 'الاستماع لضبط الشيخ الحصري في مخرج الظاء.',
            teacherReviewStatus: 'pending_teacher_review'
          }
        ],
        positiveObservationsEn: [
          'Excellent nasal resonance in verse 1',
          'Disciplined stopping and natural Madd in verse 2',
          'Warm throat articulation on Ayn in (عَنِ)'
        ],
        positiveObservationsAr: [
          'رنين خيشومي متقن في مستهل السورة',
          'انضباط الوقف التام على رؤوس الآيات وحسن الاستئناف',
          'وضوح مخرج العين الحلقية في قوله تعالى (عَنِ النَّبَإِ)'
        ],
        makharijGuidance: [
          {
            letter: 'ع',
            letterNameAr: 'العين',
            articulationPointAr: 'وسط الحلق (عند لسان المزمار)',
            articulationPointEn: 'Middle of the throat (pharynx / epiglottis)',
            commonPitfallAr: 'إبدالها همزة رخوة، أو المبالغة في ضغطها حتى تختنق.',
            correctMethodAr: 'إرجاع لسان المزمار قليلاً إلى الخلف مع سريان الصوت دون انقطاع تام.'
          },
          {
            letter: 'ح',
            letterNameAr: 'الحاء',
            articulationPointAr: 'وسط الحلق أسفل من مخرج العين بقليل',
            articulationPointEn: 'Middle of the throat with abundant whisper (Hams)',
            commonPitfallAr: 'إضعافها حتى تشبه الهاء الصدرية أو نطقها جافة دون هواء.',
            correctMethodAr: 'جريان النفس والصوت معاً مع ضغط لطيف في وسط الحلق.'
          },
          {
            letter: 'ظ',
            letterNameAr: 'الظاء',
            articulationPointAr: 'طرف اللسان مع أطراف الثنايا العليا',
            articulationPointEn: 'Tongue tip against edges of upper incisors',
            commonPitfallAr: 'إدخال اللسان للداخل فتصبح زاياً، أو عدم تفخيمها.',
            correctMethodAr: 'ملامسة أطراف الثنايا العليا مع رفع أقصى اللسان وتفخيم الحرف.'
          }
        ],
        isTeacherReviewed: true,
        teacherReviewerName: "Ustadh Muhammad Shaya'u",
        teacherOverallFeedback: 'Excellent practice session by Abdullahi. The recitation shows disciplined rhythm. Work on sustaining the full 2 counts of Ghunnah on (عَمَّ) and ensuring full thickness on (الْعَظِيمِ).',
        disclaimerEn: 'Tajweed AI Layer • Preliminary Acoustic Guidance. Official review conducted and verified by Ustadh Muhammad Shaya\'u.',
        disclaimerAr: 'طبقة التجويد والمخارج بالذكاء الاصطناعي • إرشاد صوتي تمهيدي معتمد ومراجع من قبل المشرف الشيخ أ. محمد شايعو.'
      }
    },
    spokenFeedback: {
      id: 'spoken-sample-001',
      attemptId: 'practice-attempt-001',
      studentId: 'std-001',
      studentName: 'Abdullahi Ibrahim Rasheed',
      generatedAt: '2026-09-02T09:33:00.000Z',
      voiceEngine: 'gemini_tts',
      voiceEngineLabel: 'Gemini 3.8 Flash Lite Voice Note',
      voiceName: 'Kore (AI Tutor)',
      audioMimeType: 'audio/wav',
      audioStatus: 'ready',
      durationSeconds: 52,
      fullScriptEn: "Assalamu alaykum Abdullahi! Well done on reciting Surah An-Naba, Ayahs 1 to 16. You achieved an impressive 95% accuracy with 41 words correct. Ayah 1 had flawless flow. In Ayah 2, on the word 'الْعَظِيمِ', notice the heavy letter Za with tongue-tip contact. Also remember to hold the Ghunnah on 'عَمَّ' for a full two counts. Listen to Sheikh Al-Hussary's verified recitation below, repeat Ayah 1 and 2 three times calmly, and focus on steady breathing for your next attempt. May Allah bless your memorization!",
      fullScriptAr: "السلام عليكم ورحمة الله يا عبد الله! أحسنت في تلاوة سورة النبأ من الآية ١ إلى ١٦ محققاً نسبة إتقان ٩٥٪ ونطق ٤١ كلمة بدقة. تميزت الآية الأولى بانسيابية متقنة. وفي الآية ٢ عند كلمة 'الْعَظِيمِ' نبهك المشرف لتفخيم حرف الظاء وإخراجه من طرف اللسان مع الثنايا العليا، وإتمام زمن الغنة حركتين في 'عَمَّ'. استمع لتلاوة الشيخ الحصري المعتمدة أدناه وكرر الآيتين بهدوء ثلاث مرات. بارك الله في حفظك!",
      sections: {
        correctlyRecited: {
          titleEn: '1. What You Recited Correctly',
          titleAr: '١. ما أجدت فيه وأتقنته بالتلاوة',
          textEn: 'Assalamu alaykum Abdullahi! Excellent job on Surah An-Naba. You recited 41 out of 43 words accurately with confident voice projection and continuous flow. Ayah 1 was delivered with perfect rhythm.',
          textAr: 'السلام عليكم ورحمة الله يا عبد الله! أحسنت التلاوة في سورة النبأ، حيث أتقنت ٤١ كلمة من أصل ٤٣ كلمة بثقة وتدفق متصل. وأديت الآية الأولى بترتيل نموذجي.',
          bulletPointsEn: [
            'Overall memorization accuracy: 95% (EXCELLENT)',
            '41 words confirmed in exact canonical order',
            'Ayah 1 recited flawlessly without hesitation'
          ],
          bulletPointsAr: [
            'نسبة دقة الحفظ: ٩٥٪ (ممتاز)',
            '٤١ كلمة صحيحة ومطابقة للرسم العثماني',
            'الآية الأولى بدون أي خطأ أو توقف'
          ]
        },
        lexicalMistakes: {
          titleEn: '2. Words Omitted, Repeated, or Substituted',
          titleAr: '٢. فحص الكلمات (المحذوفة، المكررة، أو المستبدلة)',
          textEn: 'Looking closely at word accuracy: In Ayah 2, there was a slight vocal substitution where the vowel and letter articulation diverged slightly on "الْعَظِيمِ". No words were omitted or skipped throughout the entire 16 verses.',
          textAr: 'بالتدقيق في صحة الكلمات: في الآية ٢ لوحظ اختلاف طفيف في نطق الحرف والتشكيل عند كلمة "الْعَظِيمِ". ولم تُسقط أو تحذف أي كلمة على امتداد الآيات الست عشرة.',
          bulletPointsEn: [
            'Zero words omitted or skipped',
            'Ayah 2: Minor substitution variance detected on "الْعَظِيمِ"',
            'One brief hesitation noted before transition to Ayah 6'
          ],
          bulletPointsAr: [
            'صفر كلمات محذوفة أو ساقطة',
            'الآية ٢: ملاحظة استبدال صوتي جزئي عند "الْعَظِيمِ"',
            'وقفة تردد واحدة قبل الانتقال للآية ٦'
          ]
        },
        tajweedMakharij: {
          titleEn: '3. Possible Tajweed & Makharij Observations',
          titleAr: '٣. ملاحظات التجويد ومخارج الحروف',
          textEn: 'Regarding Tajweed: Notice in Ayah 1 on "عَمَّ", the Ghunnah on the shaddah meem was released slightly before completing a full two counts. In Ayah 2 on "الْعَظِيمِ", the letter Za (ظ) sounded closer to a light Zay (ز) rather than an emphatic heavy tongue-tip letter.',
          textAr: 'في أحكام التجويد والمخارج: في الآية ١ عند "عَمَّ"، قصر زمن الغنة في الميم المشددة قليلاً قبل إتمام الحركتين. وفي الآية ٢ عند "الْعَظِيمِ"، خرجت الظاء مرققة أقرب للزاي وتحتاج لتفخيم وإلصاق طرف اللسان بأطراف الثنايا.',
          bulletPointsEn: [
            'Ayah 1 [عَمَّ]: Ghunnah duration on shaddah meem (CONFIRMED BY TEACHER)',
            'Ayah 2 [الْعَظِيمِ]: Emphatic thickness of letter Za (CONFIRMED BY TEACHER)',
            'Qalqalah on stopping positions was executed clearly'
          ],
          bulletPointsAr: [
            'الآية ١ [عَمَّ]: زمن الغنة في الميم المشددة (معتمد ومؤكد من المعلم)',
            'الآية ٢ [الْعَظِيمِ]: تفخيم حرف الظاء الرخو المستعلي (معتمد من المعلم)',
            'قلقلة حروف الوقف جاءت واضحة ومتقنة'
          ]
        },
        correctPronunciation: {
          titleEn: '4. Correct Wording & Authentic Benchmark',
          titleAr: '٤. النطق القرآني السليم والمرجع المعتمد',
          textEn: 'Listen to Sheikh Mahmoud Khalil Al-Hussary\'s authentic Hafs \'an \'Asim recording for Ayahs 1 and 2 below. Pay special attention to how the Sheikh holds the 2-count nasal resonance on "عَمَّ" and how he elevates the back of the tongue for "الْعَظِيمِ".',
          textAr: 'استمع للتسجيل المعياري المعتمد للشيخ محمود خليل الحصري برواية حفص عن عاصم للآيتين ١ و ٢ أدناه. انتبه لثبات زمن الغنة حركتين في "عَمَّ" وكيف يرفع أقصى لسانه عند نطق الظاء المفخمة في "الْعَظِيمِ".',
          bulletPointsEn: [
            'Benchmark: Sheikh Mahmoud Khalil Al-Hussary (Murattal standard)',
            'Hold the nasal sound through the nose for 2 smooth beats',
            'Place tongue tip gently against upper teeth edge for letter Za (ظ)'
          ],
          bulletPointsAr: [
            'المرجع المعياري: فضيلة الشيخ محمود خليل الحصري',
            'جريان صوت الغنة من الخيشوم بمقدار حركتين متصلتين',
            'ملامسة طرف اللسان لأطراف الثنايا العليا عند حرف الظاء'
          ]
        },
        practiceDrill: {
          titleEn: '5. How to Practise This Section',
          titleAr: '٥. خطة التدريب العملي خطوة بخطوة',
          textEn: 'Your 3-step practice drill: 1. Play Sheikh Al-Hussary\'s recording of Ayah 1 and 2 twice. 2. Hold your finger against the bridge of your nose to feel the vibration while reciting "عَمَّ" for 2 seconds. 3. Repeat Ayah 2 three times slowly, emphasizing the fullness of "الْعَظِيمِ".',
          textAr: 'تدريبك العملي من ثلاث خطوات: ١. استمع لتسجيل الشيخ الحصري للآيتين ١ و ٢ مرتين. ٢. ضع إصبعك برفق على أرنبة الأنف لتشعر باهتزاز الغنة مدة ثانيتين عند "عَمَّ". ٣. كرر الآية ٢ ثلاث مرات ببطء مع تفخيم "الْعَظِيمِ".',
          bulletPointsEn: [
            'Listen twice to reference audio before opening the mic',
            '2-second tactile nasal vibration check on Ghunnah',
            '3 slow, deliberate repetitions of Ayah 2'
          ],
          bulletPointsAr: [
            'الاستماع مرتين للتسجيل المعتمد قبل تشغيل الميكروفون',
            'اختبار رنين الخيشوم مدة ثانيتين عند الغنة',
            'تكرار الآية ٢ ثلاث مرات بتؤدة وتفخيم سليم'
          ]
        },
        nextAttemptFocus: {
          titleEn: '6. Focus for Your Next Attempt',
          titleAr: '٦. الهدف المحدد للمحاولة القادمة',
          textEn: 'On your next recording: Prioritize giving "عَمَّ" full ghunnah and pronouncing "الْعَظِيمِ" with rich thickness. Take a calm breath between each ayah to avoid rushing.',
          textAr: 'في تسجيلك القادم: اجعل تركيزك الأساسي على إتمام زمن غنة "عَمَّ" وتفخيم ظاء "الْعَظِيمِ"، مع أخذ نفس هادئ بين الآيات لتجنب العجلة.',
          bulletPointsEn: [
            'Full 2-count ghunnah on the opening verse',
            'Rich, heavy articulation of letter Za',
            'Calm breathing pause at verse headers'
          ],
          bulletPointsAr: [
            'إتمام حركتي الغنة في الآية الافتتاحية',
            'تفخيم ناصع لحرف الظاء',
            'وقفة تنفس هادئة عند رأس كل آية'
          ]
        }
      },
      referenceAudios: [
        {
          reciterId: 'al_hussary',
          reciterNameEn: 'Sheikh Mahmoud Khalil Al-Hussary',
          reciterNameAr: 'الشيخ محمود خليل الحصري (رحمه الله)',
          surahNumber: 78,
          ayahNumber: 1,
          ayahText: 'عَمَّ يَتَسَاءَلُونَ',
          audioUrl: 'https://everyayah.com/data/Husary_128kbps/078001.mp3'
        },
        {
          reciterId: 'al_hussary',
          reciterNameEn: 'Sheikh Mahmoud Khalil Al-Hussary',
          reciterNameAr: 'الشيخ محمود خليل الحصري (رحمه الله)',
          surahNumber: 78,
          ayahNumber: 2,
          ayahText: 'عَنِ النَّبَإِ الْعَظِيمِ',
          audioUrl: 'https://everyayah.com/data/Husary_128kbps/078002.mp3'
        }
      ],
      isAutomated: true,
      teacherReviewStatus: 'approved_by_teacher',
      teacherNote: 'Ustadh Muhammad Shaya\'u reviewed and verified this spoken feedback. Good targeted drills for Abdullahi.',
      reviewedByTeacherName: "Ustadh Muhammad Shaya'u",
      reviewedAt: '2026-09-02T10:15:00.000Z',
      disclaimerEn: 'Automated pedagogical voice note for formative home practice. Official evaluation remains under the authority of Ustadh Muhammad Shaya\'u.',
      disclaimerAr: 'ملاحظة صوتية إرشادية آلية للتدريب المنزلي. التقييم والاعتماد الأكاديمي النهائي محصور في الشيخ أ. محمد شايعو.'
    }
  },
  {
    id: 'practice-attempt-002',
    studentId: 'std-001',
    studentName: 'Abdullahi Ibrahim Rasheed',
    surahNumber: 78,
    surahName: 'An-Naba',
    surahArabicName: 'النبأ',
    ayahStart: 17,
    ayahEnd: 30,
    startPage: 582,
    endPage: 583,
    totalAyahs: 14,
    durationSeconds: 65,
    recordedAt: '2026-09-03T16:15:00.000Z',
    status: 'recorded',
    statusLabelEn: 'Recorded (Draft / Ready to Submit)',
    statusLabelAr: 'مسجل (مسودة / جاهز للإرسال)',
    weeklyTargetId: 'target-001',
    notes: 'Self-practice before class session.',
    studentConsentGranted: true,
    retentionNoticeAcknowledged: true
  },
  {
    id: 'practice-attempt-003',
    studentId: 'std-002',
    studentName: 'Abubakar Misbah',
    surahNumber: 79,
    surahName: 'An-Nazi\'at',
    surahArabicName: 'النازعات',
    ayahStart: 1,
    ayahEnd: 15,
    startPage: 583,
    endPage: 583,
    totalAyahs: 15,
    durationSeconds: 72,
    recordedAt: '2026-09-03T10:45:00.000Z',
    status: 'submitted_for_review',
    statusLabelEn: 'Awaiting Assessment / Teacher Review',
    statusLabelAr: 'قيد مراجعة وتقييم المعلم',
    weeklyTargetId: 'target-002',
    notes: 'Practicing stopping marks and tajweed rules on (وَالنَّازِعَاتِ غَرْقًا).',
    studentConsentGranted: true,
    retentionNoticeAcknowledged: true
  }
];
