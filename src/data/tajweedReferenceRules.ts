/**
 * =====================================================================
 * Al-Millah Academy — Authoritative Hafs 'an 'Asim Tajweed Knowledge Base
 * 
 * Verified reference rules according to classical treatises:
 * (Matn Al-Jazariyyah by Imam Ibn Al-Jazari & Tuhfat Al-Atfal by Imam Al-Jamzuri)
 * =====================================================================
 */

import { TajweedMakhrajGuidance, TajweedRuleCategory } from '../types';

export interface TajweedRuleDefinition {
  category: TajweedRuleCategory;
  nameEn: string;
  nameAr: string;
  subRules: {
    code: string;
    nameEn: string;
    nameAr: string;
    letters: string[];
    harakatCount?: number;
    descriptionEn: string;
    descriptionAr: string;
    exampleWords: string[];
    commonStudentMistakesEn: string;
    commonStudentMistakesAr: string;
    practiceAdviceEn: string;
    practiceAdviceAr: string;
  }[];
}

export const TAJWEED_CANONICAL_RULES: Record<TajweedRuleCategory, TajweedRuleDefinition> = {
  noon_sakinah_tanween: {
    category: 'noon_sakinah_tanween',
    nameEn: 'Rules of Noon Sakinah & Tanween',
    nameAr: 'أحكام النون الساكنة والتنوين',
    subRules: [
      {
        code: 'noon_idhhar',
        nameEn: 'Idh-har Halqi (Clear Pronunciation)',
        nameAr: 'الإظهار الحلقي',
        letters: ['ء', 'هـ', 'ع', 'ح', 'غ', 'خ'],
        descriptionEn: 'Pronounce the Noon Sakinah or Tanween clearly from its makhraj without ghunnah or hesitation before the six throat letters.',
        descriptionAr: 'إخراج النون الساكنة أو التنوين من مخرجها نطقاً ظاهراً بغير غنة زائدة قبل حروف الحلق الستة (همز فهاء ثم عين حاء مهملتان ثم غين خاء).',
        exampleWords: ['مَنْ ءَامَنَ', 'مِنْ هَادٍ', 'عَنْهُمْ', 'أَنْعَمْتَ', 'عَلِيمٌ حَكِيمٌ'],
        commonStudentMistakesEn: 'Adding an unintended ghunnah pause or hesitation (sakt) between the Noon and the throat letter.',
        commonStudentMistakesAr: 'إطالة الغنة في النون أو التنوين عند الإظهار، أو السكت والقطع بين النون وحرف الحلق.',
        practiceAdviceEn: 'Touch the tongue tip gently to the upper gums, release promptly, and transition directly into the throat letter.',
        practiceAdviceAr: 'قرع طرف اللسان في لثة الأسنان العليا دون حبس الصوت أو تمطيط الغنة، والانتقال الفوري لحرف الحلق.'
      },
      {
        code: 'noon_idgham_ghunnah',
        nameEn: 'Idgham with Ghunnah (Assimilation with Nasalization)',
        nameAr: 'الإدغام بغنة (ينمو)',
        letters: ['ي', 'ن', 'م', 'و'],
        harakatCount: 2,
        descriptionEn: 'Merge the Noon Sakinah or Tanween into the following letter while holding a 2-count resonant ghunnah from the nasal cavity.',
        descriptionAr: 'دمج النون الساكنة أو التنوين في الحرف الذي يليها مع بقاء الغنة بمقدار حركتين متقنتين من الخيشوم.',
        exampleWords: ['فَمَن يَعْمَلْ', 'مِن وَالٍ', 'عَمَدٍ مُّمَدَّدَةٍ', 'حِطَّةٌ نَّغْفِرْ'],
        commonStudentMistakesEn: 'Rushing through the letter without holding the complete 2-count ghunnah, or omitting nasal resonance on Waw and Yaa.',
        commonStudentMistakesAr: 'استعجال النطق دون إعطاء الغنة حقها من الزمن (حركتان)، أو إطباق الشفتين تماماً عند الواو والياء مما يعطل مخرج الحرف.',
        practiceAdviceEn: 'Do not hurry off the merged letter. Feel the vibration in the nasal cavity for a relaxed two beats before releasing the vowel.',
        practiceAdviceAr: 'التمكين من الخيشوم مدة حركتين متوازنتين كقولك (مِمَّن يَّشاء) مع سريان الصوت بين الفم والخيشوم.'
      },
      {
        code: 'noon_idgham_no_ghunnah',
        nameEn: 'Idgham without Ghunnah (Complete Merging)',
        nameAr: 'الإدغام بغير غنة (ل، ر)',
        letters: ['ل', 'ر'],
        descriptionEn: 'Completely assimilate the Noon or Tanween into Laam or Raa with no residual nasalization or ghunnah.',
        descriptionAr: 'إدغام النون الساكنة أو التنوين في اللام أو الراء إدغاماً كاملاً تذهب معه ذات الحرف وصفته دون أي غنة.',
        exampleWords: ['مِّن لَّدُنْهُ', 'غَفُورٌ رَّحِيمٌ', 'أَن رَّآهُ'],
        commonStudentMistakesEn: 'Letting sound leak into the nose, leaving a faint ghunnah before the Laam or Raa.',
        commonStudentMistakesAr: 'تسريب بعض الصوت إلى الخيشوم وإبقاء أثر الغنة عند نطق اللام أو الراء المشددة.',
        practiceAdviceEn: 'Pinch your nostrils lightly to ensure zero nasal vibration occurs when pronouncing (مِّن لَّدُنْهُ) or (غَفُورٌ رَّحِيمٌ).',
        practiceAdviceAr: 'التأكد من خروج الصوت نقياً خالصاً من مخرج اللام أو الراء دون أدنى ارتداد في الأنف.'
      },
      {
        code: 'noon_iqlab',
        nameEn: 'Iqlab (Conversion to Hidden Meem)',
        nameAr: 'الإقلاب (ب)',
        letters: ['ب'],
        harakatCount: 2,
        descriptionEn: 'Convert the Noon Sakinah or Tanween into a hidden Meem with a 2-count ghunnah when followed by Baa.',
        descriptionAr: 'قلب النون الساكنة أو التنوين ميماً مخفاة مع بقاء الغنة بمقدار حركتين عند ملاقاة حرف الباء.',
        exampleWords: ['مِن بَعْدِ', 'أَنبِئْهُم', 'سَمِيعٌ بَصِيرٌ'],
        commonStudentMistakesEn: 'Clamping the lips too tightly (pressing Meem firmly) or leaving a wide open gap between lips.',
        commonStudentMistakesAr: 'الضغط الشديد على الشفتين (الكَزّ) أو تركهما مفتوحتين تماماً، والصواب تلامس لطيف خفيف.',
        practiceAdviceEn: 'Bring the lips together with a soft, natural touch without forceful pressure, and sound the 2-count ghunnah.',
        practiceAdviceAr: 'تلامس الشفتين برقة ولطف دون كزّ مع إتمام زمن الغنة حركتين من الخيشوم.'
      },
      {
        code: 'noon_ikhfa',
        nameEn: 'Ikhfa Haqiqi (Concealment)',
        nameAr: 'الإخفاء الحقيقي (١٥ حرفاً)',
        letters: ['ص', 'ذ', 'ث', 'ك', 'ج', 'ش', 'ق', 'س', 'د', 'ط', 'ز', 'ف', 'ت', 'ض', 'ظ'],
        harakatCount: 2,
        descriptionEn: 'Pronounce the Noon in an intermediate state between Idh-har and Idgham with a 2-count ghunnah, adapting the mouth shape toward the following letter.',
        descriptionAr: 'النطق بالنون الساكنة أو التنوين بصفة بين الإظهار والإدغام عارٍ عن التشديد مع بقاء الغنة، وتهيئة الفم لمخرج الحرف الآتي.',
        exampleWords: ['مَن كَانَ', 'أَنفُسَكُمْ', 'مِن قَبْلُ', 'كِتَابًا كَرِيمًا', 'عَن صَلَاتِهِمْ'],
        commonStudentMistakesEn: 'Touching the tongue tip to the gums (turning it into Idh-har) or failing to make the ghunnah heavy (Tafkheem) before heavy letters (ص، ض، ط، ظ، ق).',
        commonStudentMistakesAr: 'إلصاق طرف اللسان بأعلى الحنك (فينقلب إظهاراً) أو عدم تفخيم الغنة قبل حروف الاستعلاء.',
        practiceAdviceEn: 'Keep the tongue tip free and suspended near the makhraj of the next letter. Match ghunnah heaviness to the letter.',
        practiceAdviceAr: 'إبعاد طرف اللسان عن اللثة وتهيئته عند مخرج الحرف الآتي، وتفخيم الغنة مع المفخم وترقيقها مع المرقق.'
      }
    ]
  },
  meem_sakinah: {
    category: 'meem_sakinah',
    nameEn: 'Rules of Meem Sakinah',
    nameAr: 'أحكام الميم الساكنة',
    subRules: [
      {
        code: 'meem_ikhfa_shafawi',
        nameEn: 'Ikhfa Shafawi (Labial Concealment)',
        nameAr: 'الإخفاء الشفوي (ب)',
        letters: ['ب'],
        harakatCount: 2,
        descriptionEn: 'Conceal the Meem Sakinah with a 2-count ghunnah when followed by Baa.',
        descriptionAr: 'إخفاء الميم الساكنة مع بقاء الغنة حركتين إذا وقع بعدها حرف الباء.',
        exampleWords: ['تَرْمِيهِم بِحِجَارَةٍ', 'يَعْتَصِم بِاللَّهِ'],
        commonStudentMistakesEn: 'Clamping lips tightly or rushing the ghunnah duration.',
        commonStudentMistakesAr: 'الكزّ على الشفتين أو اختلاس زمن الغنة.',
        practiceAdviceEn: 'Touch lips gently and sustain the ghunnah for two counts before releasing into the Baa.',
        practiceAdviceAr: 'تلامس الشفتين بلطف دون ضغط مفرط وإعطاء الغنة حركتين كاملتين.'
      },
      {
        code: 'meem_idgham_mithlayn',
        nameEn: 'Idgham Shafawi / Mithlayn Saghir',
        nameAr: 'إدغام المتماثلين الصغير (م)',
        letters: ['م'],
        harakatCount: 2,
        descriptionEn: 'Merge the Meem Sakinah into an identical following Meem with a complete 2-count ghunnah.',
        descriptionAr: 'دمج الميم الساكنة في الميم التي تليها ليصيرا ميماً واحدة مشددة بغنة حركتين.',
        exampleWords: ['لَهُم مَّا', 'فِي قُلُوبِهِم مَّرَضٌ'],
        commonStudentMistakesEn: 'Pronouncing two distinct separate Meems without smooth shaddah fusion.',
        commonStudentMistakesAr: 'فصل الميمين بدل دمجهما في ميم مشددة واحدة كاملة الغنة.',
        practiceAdviceEn: 'Form one single shaddah Meem with 2-count nasal resonance.',
        practiceAdviceAr: 'إدغام تام في ميم مشددة واحدة مع غنة مستقرة حركتين.'
      },
      {
        code: 'meem_idhhar_shafawi',
        nameEn: 'Idh-har Shafawi (Labial Clarification)',
        nameAr: 'الإظهار الشفوي (سائر الحروف)',
        letters: ['جميع الحروف عدا ب، م'],
        descriptionEn: 'Clearly close and release the Meem Sakinah without extended ghunnah. Extreme caution before Waw and Faa.',
        descriptionAr: 'نطق الميم الساكنة ظاهرة واضحة دون غنة مطولة عند سائر الحروف، وأشد ما تكون إظهاراً عند الواو والفاء لقرب المخرج.',
        exampleWords: ['عَلَيْهِمْ غَيْرِ', 'أَمْوَالُكُمْ', 'هُمْ فِيهَا'],
        commonStudentMistakesEn: 'Accidentally hiding the Meem into Faa or Waw because of shared lip makhraj.',
        commonStudentMistakesAr: 'إخفاء الميم عند الفاء أو الواو لاتحاد المخرج مع الواو وقربه من الفاء.',
        practiceAdviceEn: 'Close lips cleanly on the Meem and promptly open into the Faa or Waw without blending.',
        practiceAdviceAr: 'الحذر الشديد عند الواو والفاء: أطبق الشفتين بدقة على الميم وافصلهما فوراً لنطق الفاء.'
      }
    ]
  },
  madd_elongation: {
    category: 'madd_elongation',
    nameEn: 'Madd & Vowel Elongation Rules',
    nameAr: 'أحكام المدود وأزمنتها',
    subRules: [
      {
        code: 'madd_tabeei',
        nameEn: 'Madd Asli / Tabee\'i (Natural Elongation)',
        nameAr: 'المد الطبيعي (الأصلي)',
        letters: ['ا', 'و', 'ي'],
        harakatCount: 2,
        descriptionEn: 'Natural 2-count elongation with no hamzah or sukun before or after.',
        descriptionAr: 'المد الذي لا تقوم ذات الحرف إلا به ولا يتوقف على سبب من همز أو سكون، ومقداره حركتان.',
        exampleWords: ['قَالَ', 'يَقُولُ', 'قِيلَ'],
        commonStudentMistakesEn: 'Stretching beyond 2 counts or truncating into a single short vowel.',
        commonStudentMistakesAr: 'الزيادة على حركتين أو بلع حرف المد واختصاره إلى حركة واحدة.',
        practiceAdviceEn: 'Keep the pace disciplined: 2 beats equal to the time of opening and closing a finger at standard recitation tempo.',
        practiceAdviceAr: 'ضبط الميزان: حركتان معتدلتان دون تمطيط أو بتر.'
      },
      {
        code: 'madd_muttasil',
        nameEn: 'Madd Muttasil (Obligatory Connected Madd)',
        nameAr: 'المد المتصل (واجب ٤-٥ حركات)',
        letters: ['ا', 'و', 'ي'],
        harakatCount: 4, // 4-5
        descriptionEn: 'Madd letter followed by hamzah within the same word. Obligatory 4 to 5 counts in Hafs \'an \'Asim.',
        descriptionAr: 'أن يأتي حرف المد والهمز بعده في كلمة واحدة، وحكمه الوجوب ومقداره ٤ أو ٥ حركات.',
        exampleWords: ['يَتَسَاءَلُونَ', 'السَّمَاءِ', 'جِيءَ', 'سُوءَ'],
        commonStudentMistakesEn: 'Dropping to 2 counts (under-elongation) or pushing past 6 counts.',
        commonStudentMistakesAr: 'نقصان المد عن ٤ حركات وقراءته كالمد الطبيعي، أو المبالغة فيه.',
        practiceAdviceEn: 'Count four distinct harmonic beats smoothly without shaking or sudden pitch jumps.',
        practiceAdviceAr: 'تمكين مد الصوت بأربع حركات متصلة بانسيابية دون تكلف أو تقطيع.'
      },
      {
        code: 'madd_munfasil',
        nameEn: 'Madd Munfasil (Permissible Separated Madd)',
        nameAr: 'المد المنفصل (جائز ٤-٥ حركات)',
        letters: ['ا', 'و', 'ي'],
        harakatCount: 4,
        descriptionEn: 'Madd letter at the end of a word followed by hamzah at the start of the next word.',
        descriptionAr: 'أن يكون حرف المد في آخر الكلمة والهمز في أول الكلمة التالية، ومقداره ٤ أو ٥ حركات من طريق الشاطبية.',
        exampleWords: ['إِنَّا أَعْطَيْنَاكَ', 'قُوا أَنفُسَكُمْ', 'فِي أَنفُسِكُمْ'],
        commonStudentMistakesEn: 'Inconsistency: lengthening one Munfasil to 4 counts and shortening the next to 2 in the same reading.',
        commonStudentMistakesAr: 'عدم توحيد زمن المد في التلاوة الواحدة (الخلط بين القصر والتوسط).',
        practiceAdviceEn: 'Maintain consistency: if reading with 4 counts (Tawassut), keep every Munfasil identical.',
        practiceAdviceAr: 'المحافظة على تسوية المدود: ما دمت تقرأ بالتوسط (٤ حركات) فاجعل جميع المنفصل متساوياً.'
      },
      {
        code: 'madd_arid_sukun',
        nameEn: 'Madd \'Arid li-s-Sukun (Incidental Madd at Stop)',
        nameAr: 'المد العارض للسكون (٢ أو ٤ أو ٦ حركات)',
        letters: ['ا', 'و', 'ي'],
        harakatCount: 4,
        descriptionEn: 'Madd letter followed by a letter made sukun incidentally due to stopping (Waqf).',
        descriptionAr: 'أن يأتي حرف المد وبعده حرف سكن سكوناً عارضاً لأجل الوقف، ويجوز فيه القصر (٢) أو التوسط (٤) أو الطول (٦).',
        exampleWords: ['الْعَالَمِينَ', 'نَسْتَعِينُ', 'الْمُفْلِحُونَ', 'عَذَابٌ'],
        commonStudentMistakesEn: 'Fluctuating erratically between 2 and 6 counts on consecutive verse endings.',
        commonStudentMistakesAr: 'التذبذب العشوائي في نهايات الآيات: قصر آية ثم مد أخرى ستاً في نفس الجلسة.',
        practiceAdviceEn: 'Standardize your recitation on 4 counts (Tawassut) across all verse pauses for harmony.',
        practiceAdviceAr: 'اختر وجهاً واحداً (كالتوسط ٤ حركات) وسر عليه في كافة فواصل السورة.'
      },
      {
        code: 'madd_lazim',
        nameEn: 'Madd Lazim (Compulsory 6-Count Madd)',
        nameAr: 'المد اللازم (٦ حركات لزوماً)',
        letters: ['ا', 'و', 'ي'],
        harakatCount: 6,
        descriptionEn: 'Madd letter followed by an original permanent sukun or shaddah. Must be held strictly for 6 counts.',
        descriptionAr: 'أن يأتي بعد حرف المد سكون أصلي لازم وصلاً ووقفاً، ومقداره ٦ حركات وجوباً ولزوماً.',
        exampleWords: ['وَلَا الضَّالِّينَ', 'الصَّاخَّةُ', 'الطَّامَّةُ', 'الْآنَ'],
        commonStudentMistakesEn: 'Under-elongating before the shaddah, failing to reach 6 full counts.',
        commonStudentMistakesAr: 'نقصان المد عن ٦ حركات حباً في العجلة والتخفيف.',
        practiceAdviceEn: 'Give the madd full breadth for 6 counts, then apply Nabrah (emphasis) onto the shaddah without disconnecting.',
        practiceAdviceAr: 'استيفاء ٦ حركات تامة ثم الضغط بلطف (النبر) على الحرف المشدد الموالي.'
      }
    ]
  },
  ghunnah: {
    category: 'ghunnah',
    nameEn: 'Rules of Ghunnah (Nasalization)',
    nameAr: 'أحكام الغنة ومراتبها',
    subRules: [
      {
        code: 'ghunnah_mushaddadah',
        nameEn: 'Ghunnah on Noon & Meem Mushaddadah',
        nameAr: 'الغنة في النون والميم المشددتين (أكمل ما تكون)',
        letters: ['نّ', 'مّ'],
        harakatCount: 2,
        descriptionEn: 'Peak level of ghunnah: complete 2-count nasal resonance on every Noon and Meem with shaddah.',
        descriptionAr: 'أعلى مراتب الغنة: غنة كاملة بمقدار حركتين في كل نون أو ميم مشددة وصلاً ووقفاً.',
        exampleWords: ['إِنَّ', 'عَمَّ', 'النَّاسِ', 'مُحَمَّدٌ'],
        commonStudentMistakesEn: 'Abbreviating the shaddah and skipping the 2-beat nasal resonance.',
        commonStudentMistakesAr: 'المرور السريع على الشدة وإسقاط زمن الغنة الواجب.',
        practiceAdviceEn: 'Linger on the nasal resonance for two steady beats before opening to the vowel.',
        practiceAdviceAr: 'إلزام النفس بالتريث حركتين كاملتين خارجتين من الخيشوم قبل الانتقال للحركة.'
      }
    ]
  },
  qalqalah: {
    category: 'qalqalah',
    nameEn: 'Qalqalah (Echo / Resonance on Sakin Letters)',
    nameAr: 'أحكام القلقلة ومراتبها',
    subRules: [
      {
        code: 'qalqalah_sughra',
        nameEn: 'Qalqalah Sughra (Minor Echo in Continuation)',
        nameAr: 'القلقلة الصغرى (في وسط الكلمة أو وصلاً)',
        letters: ['ق', 'ط', 'ب', 'ج', 'د'],
        descriptionEn: 'A sharp, crisp bounce on a sakin qalqalah letter in the middle of a word or continuous recitation.',
        descriptionAr: 'اضطراب المخرج عند النطق بالحرف الساكن في وسط الكلمة أو درج الكلام دون تفخيم للمرقق.',
        exampleWords: ['يَقْطَعُونَ', 'أَبْصَارُهُمْ', 'يَجْعَلُونَ', 'يَدْخُلُونَ', 'إِطْعَامٌ'],
        commonStudentMistakesEn: 'Swallowing the bounce, making it silent, or blending a vowel sound (fathah/kasrah) into the qalqalah.',
        commonStudentMistakesAr: 'كتم القلقلة وحبس المخرج تماماً، أو إمالة القلقلة نحو الفتح أو الكسر أو الضم.',
        practiceAdviceEn: 'Part the articulators cleanly without vowel bias: neither opening toward fathah nor tightening toward kasrah.',
        practiceAdviceAr: 'فك المخرج بانسياب دون شائبة حركة: تخلّص من السكون باهتزاز لطيف دون ميل لفتح أو كسر.'
      },
      {
        code: 'qalqalah_kubra',
        nameEn: 'Qalqalah Kubra (Major Echo at Stopping Waqf)',
        nameAr: 'القلقلة الكبرى (عند الوقف على الحرف الساكن)',
        letters: ['ق', 'ط', 'ب', 'ج', 'د'],
        descriptionEn: 'Pronounced, full-bodied release of the qalqalah letter at the end of a verse or stopping position.',
        descriptionAr: 'قلقلة قوية واضحة المخرج عند الوقف على الحرف المخفف المتطرف في الآية.',
        exampleWords: ['الْفَلَقِ', 'مُحِيطٌ', 'كَسَبَ', 'بَهِيجٍ', 'أَحَدٌ'],
        commonStudentMistakesEn: 'Weak muffled release or cutting off the sound abruptly like a glottal stop (Hamzah).',
        commonStudentMistakesAr: 'ضعف القلقلة أو قلبها إلى همزة مسكوتة في نهاية الآية.',
        practiceAdviceEn: 'Stop fully on the letter, lock the makhraj for a split second, then release with an audible acoustic burst.',
        practiceAdviceAr: 'احبس الصوت في المخرج برهة يسيرة ثم اطلقه بقوة ووضوح دون همز.'
      }
    ]
  },
  waqf_ibtida: {
    category: 'waqf_ibtida',
    nameEn: 'Stopping & Continuation (Waqf & Ibtida)',
    nameAr: 'أحكام الوقف والابتداء',
    subRules: [
      {
        code: 'waqf_hasan_kamil',
        nameEn: 'Sound Stopping & Meaning Preservation',
        nameAr: 'الوقف التام والكافي وحسن الاستئناف',
        letters: ['مـ', 'قلي', 'ج', 'صلي'],
        descriptionEn: 'Pausing at complete conceptual boundaries, taking breath, and starting from a meaningful word.',
        descriptionAr: 'الوقف على كلام تام المعنى دون إخلال أو تشويه للمعنى الشرعي، وحسن البدء بما بعده.',
        exampleWords: ['﴿١﴾ ... ﴿٢﴾', 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ۝'],
        commonStudentMistakesEn: 'Running out of breath in the middle of a construct (e.g. Mudaf without Mudaf Ilayh) and continuing without repeating.',
        commonStudentMistakesAr: 'انقطاع النفس في وسط الكلمات المرتبطة والابتداء بما يفسد المعنى دون الرجوع كلمة أو كلمتين.',
        practiceAdviceEn: 'If breath runs out midway through a verse, pause cleanly, take a breath, back up 1 or 2 words, and continue smoothly.',
        practiceAdviceAr: 'إذا ضاق النفس، قف بسلام ثم ارجع كلمة أو كلمتين لاستقامة المعنى.'
      }
    ]
  },
  makharij_articulation: {
    category: 'makharij_articulation',
    nameEn: 'Arabic Letter Articulation & Makharij',
    nameAr: 'مخارج الحروف وصفاتها الأساسية',
    subRules: [
      {
        code: 'makhraj_halq',
        nameEn: 'Throat Articulation (Ayn, Haa, Ghayn, Khaa)',
        nameAr: 'مخارج الحلق (ع، ح، غ، خ)',
        letters: ['ع', 'ح', 'غ', 'خ'],
        descriptionEn: 'Precise vocal tract constriction in the middle and upper pharynx.',
        descriptionAr: 'خروج العين والحاء من وسط الحلق (المضيق الصوتي)، والغين والخاء من أدناه.',
        exampleWords: ['الْعَالَمِينَ', 'الرَّحْمَٰنِ', 'غَيْرِ', 'خَاسِئًا'],
        commonStudentMistakesEn: 'Weakening Ayn into Hamzah (ء), softening Haa into weak air (هـ), or turning Khaa into English K.',
        commonStudentMistakesAr: 'تحويل العين إلى همزة، أو إضعاف الحاء لتصير هاءً، أو كتم الخاء دون رخاوة.',
        practiceAdviceEn: 'Tighten the middle throat muscles intentionally for Ayn and Haa to project warm acoustic resonance.',
        practiceAdviceAr: 'عصر وسط الحلق بانقباض متوازن لإخراج بحة الحاء وصفاء العين.'
      },
      {
        code: 'makhraj_lisan_tafkheem',
        nameEn: 'Heavy Tongue Letters (Saad, Daad, Taa, Dhaa, Qaaf)',
        nameAr: 'حروف الاستعلاء والإطباق (ص، ض، ط، ظ، ق)',
        letters: ['ص', 'ض', 'ط', 'ظ', 'ق'],
        descriptionEn: 'Elevating the rear tongue (Istila\') and cupping the mouth ceiling (Itbaq) to create dark, resonant acoustic timbre (Tafkheem).',
        descriptionAr: 'استعلاء أقصى اللسان مع إطباق وسطه لتفخيم الحرف تفخيماً مميزاً عن قسيمه المرقق.',
        exampleWords: ['الصِّرَاطَ', 'الْمَغْضُوبِ', 'الضَّالِّينَ', 'مُسْتَقِيمَ'],
        commonStudentMistakesEn: 'Thinning Saad into Seen (ص -> س), Daad into Dal (ض -> د), Taa into Taa (ط -> ت), or rounding the lips (incurring Ishmam).',
        commonStudentMistakesAr: 'ترقيق الصاد فتصبح سيناً، أو قلب الضاد دالاً، أو ضم الشفتين لتوليد التفخيم بدلاً من رفع أقصى اللسان.',
        practiceAdviceEn: 'Keep the lips flat; generate the depth purely by elevating the back of the tongue toward the soft palate.',
        practiceAdviceAr: 'لا تحرك الشفتين مع الحرف المفخم، بل ارفع أقصى اللسان وقعّر وسطه ليمتلئ الفم بصدى الحرف.'
      }
    ]
  },
  sifat_huruf: {
    category: 'sifat_huruf',
    nameEn: 'Characteristic Letter Attributes (Sifat)',
    nameAr: 'صفات الحروف (الهمس، الشدة، الرخاوة)',
    subRules: []
  }
};

/**
 * Standard Makharij Anatomy Guidance for Interactive Visual Displays
 */
export const MAKHARIJ_ANATOMY_GUIDES: TajweedMakhrajGuidance[] = [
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
    letter: 'ص',
    letterNameAr: 'الصاد',
    articulationPointAr: 'طرف اللسان مع أسفل صفحتي الثنيتين السفليتين',
    articulationPointEn: 'Tongue tip against back of lower incisors with elevation',
    commonPitfallAr: 'ترقيقها فتصير سيناً، أو ضم الشفتين عند نطقها.',
    correctMethodAr: 'رفع أقصى اللسان وإطباق وسطه مع بقاء الشفتين في وضعهما الطبيعي وإخراج صفير صافٍ.'
  },
  {
    letter: 'ض',
    letterNameAr: 'الضاد',
    articulationPointAr: 'إحدى حافتي اللسان أو كلتيهما مع ما يحاذيها من الأضراس العليا',
    articulationPointEn: 'Lateral edge of the tongue against upper molars with elongation (Istitalah)',
    commonPitfallAr: 'إخراجها من طرف اللسان فتنقلب ظاءً أو دالاً مفخمة.',
    correctMethodAr: 'الاعتماد على حافة اللسان مع الأضراس العليا وتمديد الصوت برهة في المخرج.'
  },
  {
    letter: 'ط',
    letterNameAr: 'الطاء',
    articulationPointAr: 'طرف اللسان مع أصول الثنايا العليا',
    articulationPointEn: 'Tongue tip against root of upper incisors (strongest Arabic letter)',
    commonPitfallAr: 'همسها فتنقلب تاءً، أو إضعاف شدتها وإطباقها.',
    correctMethodAr: 'حبس النفس والصوت تماماً في المخرج مع استعلاء أقصى اللسان وإطباقه، ثم القلقلة إن كانت ساكنة.'
  },
  {
    letter: 'ق',
    letterNameAr: 'القاف',
    articulationPointAr: 'أقصى اللسان مع ما يحاذيه من الحنك اللحمي الرخو',
    articulationPointEn: 'Extreme back of tongue against soft palate',
    commonPitfallAr: 'تقديم المخرج للأمام قليلاً فتنقلب كافاً، أو همسها.',
    correctMethodAr: 'قرع أقصى اللسان في أقصى الحنك اللحمي بقوة مع التفخيم والجهر.'
  }
];
