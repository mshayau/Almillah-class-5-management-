/**
 * =====================================================================
 * Al-Millah Academy — Verified Qur'anic Reference Audio Registry
 * 
 * In strict adherence to Islamic recitation ethics:
 * - Generative AI must NEVER fabricate, synthesize, or invent Qur'anic recitations.
 * - All recitation examples played to students are sourced from verified,
 *   canonical recordings by world-renowned master reciters (Sheikh Mahmoud
 *   Khalil Al-Hussary and Sheikh Muhammad Siddiq Al-Minshawi) adhering
 *   to the canonical Hafs 'an 'Asim transmission.
 * =====================================================================
 */

import { ReferenceRecitationAudio } from '../types';
import { VERIFIED_AYAH_TEXTS } from '../data/quranTextData';

export interface ReciterProfile {
  id: 'al_hussary' | 'al_minshawy' | 'al_afasy';
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  baseUrl: string;
}

export const VERIFIED_RECITERS: Record<string, ReciterProfile> = {
  al_hussary: {
    id: 'al_hussary',
    nameEn: 'Sheikh Mahmoud Khalil Al-Hussary',
    nameAr: 'الشيخ محمود خليل الحصري (رحمه الله)',
    descriptionEn: 'The benchmark standard for Hafs \'an \'Asim murattal with precise vowel lengths and makharij.',
    descriptionAr: 'المرجع المعياري العالمي في ترتيل رواية حفص عن عاصم، ودقة أزمنة المدود والمخارج.',
    baseUrl: 'https://everyayah.com/data/Husary_128kbps'
  },
  al_minshawy: {
    id: 'al_minshawy',
    nameEn: 'Sheikh Muhammad Siddiq Al-Minshawi',
    nameAr: 'الشيخ محمد صديق المنشاوي (رحمه الله)',
    descriptionEn: 'Renowned for emotional depth, reverent pacing, and crystal-clear pronunciation.',
    descriptionAr: 'صوت الخشوع الخالد، مشهور بحسن الأداء والتؤدة وإتقان أحكام التجويد والوقف.',
    baseUrl: 'https://everyayah.com/data/Minshawy_Murattal_128kbps'
  },
  al_afasy: {
    id: 'al_afasy',
    nameEn: 'Sheikh Mishary Rashid Alafasy',
    nameAr: 'الشيخ مشاري راشد العفاسي',
    descriptionEn: 'Clear, modern acoustic fidelity popular among students for daily revision.',
    descriptionAr: 'تلاوة واضحة بنقاء صوتي حديث محببة للطلاب في مراجعة الأوراد اليومية.',
    baseUrl: 'https://everyayah.com/data/Alafasy_128kbps'
  }
};

/**
 * Format a number with leading zeros (e.g. 1 -> "001", 78 -> "078")
 */
export function padThreeDigits(n: number): string {
  return n.toString().padStart(3, '0');
}

/**
 * Build a verified reference audio object for an individual ayah.
 */
export function getVerifiedAyahAudio(
  surahNumber: number,
  ayahNumber: number,
  reciterId: 'al_hussary' | 'al_minshawy' | 'al_afasy' = 'al_hussary',
  fallbackText: string = ''
): ReferenceRecitationAudio {
  const reciter = VERIFIED_RECITERS[reciterId] || VERIFIED_RECITERS.al_hussary;
  const surahStr = padThreeDigits(surahNumber);
  const ayahStr = padThreeDigits(ayahNumber);
  const audioUrl = `${reciter.baseUrl}/${surahStr}${ayahStr}.mp3`;

  const ayahText = VERIFIED_AYAH_TEXTS[surahNumber]?.[ayahNumber] || fallbackText || `الآية ${ayahNumber}`;

  return {
    reciterId: reciter.id,
    reciterNameEn: reciter.nameEn,
    reciterNameAr: reciter.nameAr,
    surahNumber,
    ayahNumber,
    ayahText,
    audioUrl
  };
}

/**
 * Get verified reference recitations for an entire passage or for specific problem ayahs
 */
export function getReferenceAudiosForPassage(
  surahNumber: number,
  ayahStart: number,
  ayahEnd: number,
  targetAyahNumbers?: number[],
  preferredReciter: 'al_hussary' | 'al_minshawy' | 'al_afasy' = 'al_hussary'
): ReferenceRecitationAudio[] {
  const ayahsToInclude = targetAyahNumbers && targetAyahNumbers.length > 0
    ? Array.from(new Set(targetAyahNumbers)).sort((a, b) => a - b)
    : Array.from({ length: ayahEnd - ayahStart + 1 }, (_, i) => ayahStart + i);

  return ayahsToInclude.map(ayahNum =>
    getVerifiedAyahAudio(surahNumber, ayahNum, preferredReciter)
  );
}
