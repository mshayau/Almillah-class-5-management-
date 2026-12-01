import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import {
  RecitationAssessmentResult,
  RecitationWordAssessment,
  WordAssessmentStatus,
  TajweedAssessmentResult,
  SpokenAIFeedback
} from '../types';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Clock,
  Sparkles,
  RotateCcw,
  Volume2,
  VolumeX,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  Activity,
  Award,
  Layers,
  BookOpen,
  Headphones
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toArabicNumeral } from '../data/quranTextData';
import { TajweedAssessmentViewer } from './TajweedAssessmentViewer';
import { SpokenFeedbackPlayer } from './SpokenFeedbackPlayer';

interface RecitationAssessmentViewerProps {
  assessment: RecitationAssessmentResult;
  onRetryRecording?: () => void;
  onJumpToAudioTimestamp?: (seconds: number) => void;
  onTajweedUpdated?: (updatedTajweed: TajweedAssessmentResult) => void;
  onSpokenFeedbackUpdated?: (updatedSpoken: SpokenAIFeedback) => void;
}

export const RecitationAssessmentViewer: React.FC<RecitationAssessmentViewerProps> = ({
  assessment,
  onRetryRecording,
  onJumpToAudioTimestamp,
  onTajweedUpdated,
  onSpokenFeedbackUpdated
}) => {
  const { language, isRTL } = useLanguage();
  const { isDark } = useTheme();

  const [currentSpokenFeedback, setCurrentSpokenFeedback] = useState<SpokenAIFeedback | undefined>(
    assessment.spokenFeedback
  );

  const [activeTab, setActiveTab] = useState<'memorization' | 'tajweed' | 'spoken_feedback'>(
    assessment.spokenFeedback ? 'spoken_feedback' : 'memorization'
  );
  const [currentTajweed, setCurrentTajweed] = useState<TajweedAssessmentResult | undefined>(assessment.tajweed);

  const [selectedWord, setSelectedWord] = useState<RecitationWordAssessment | null>(
    // Default to the first word that has an issue, or the first word
    assessment.allWords.find(w => w.status !== 'correct') || assessment.allWords[0] || null
  );

  const getStatusBadge = (status: WordAssessmentStatus, isUncertain: boolean) => {
    switch (status) {
      case 'correct':
        return {
          bg: isDark ? 'bg-emerald-950/40 text-emerald-300 border-emerald-800/60 hover:bg-emerald-900/50' : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100',
          dot: 'bg-emerald-500',
          labelEn: 'Correct',
          labelAr: 'صحيح'
        };
      case 'substituted':
        return {
          bg: isDark ? 'bg-rose-950/50 text-rose-300 border-rose-800/80 hover:bg-rose-900/60' : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100',
          dot: 'bg-rose-500',
          labelEn: 'Substituted',
          labelAr: 'خطأ لفظي / استبدال'
        };
      case 'omitted':
        return {
          bg: isDark ? 'bg-amber-950/40 text-amber-300 border-amber-800/80 hover:bg-amber-900/50' : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100',
          dot: 'bg-amber-500',
          labelEn: 'Omitted / Skipped',
          labelAr: 'سقطت / محذوفة'
        };
      case 'repeated':
        return {
          bg: isDark ? 'bg-purple-950/40 text-purple-300 border-purple-800/80 hover:bg-purple-900/50' : 'bg-purple-50 text-purple-800 border-purple-300 hover:bg-purple-100',
          dot: 'bg-purple-500',
          labelEn: 'Repetition',
          labelAr: 'تكرار غير مقصود'
        };
      case 'hesitation':
        return {
          bg: isDark ? 'bg-amber-950/30 text-amber-200 border-amber-700/60 border-dashed hover:bg-amber-900/40' : 'bg-amber-100 text-amber-900 border-amber-400 border-dashed hover:bg-amber-200',
          dot: 'bg-amber-400',
          labelEn: 'Hesitation',
          labelAr: 'تردد / توقف'
        };
      default:
        return {
          bg: 'bg-neutral-100 text-neutral-800 border-neutral-300',
          dot: 'bg-neutral-400',
          labelEn: 'Unchecked',
          labelAr: 'غير محدد'
        };
    }
  };

  return (
    <div className="space-y-6">

      {/* Tab Switcher: Memorization Alignment vs Dedicated Tajweed & Makharij Layer vs Spoken AI Feedback */}
      {(currentTajweed || currentSpokenFeedback) && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('memorization')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm transition cursor-pointer ${
                activeTab === 'memorization'
                  ? 'bg-white dark:bg-[#2b1a11] text-[#854d2b] dark:text-[#df9b52] shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-current'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>{language === 'ar' ? 'مطابقة الحفظ والكلمات' : 'Memorization & Words'}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                {assessment.overallAccuracy}%
              </span>
            </button>

            {currentTajweed && (
              <button
                type="button"
                onClick={() => setActiveTab('tajweed')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm transition cursor-pointer ${
                  activeTab === 'tajweed'
                    ? 'bg-white dark:bg-[#2b1a11] text-[#854d2b] dark:text-[#df9b52] shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-current'
                }`}
              >
                <Award className="w-4 h-4" />
                <span>{language === 'ar' ? 'طبقة التجويد والمخارج' : 'Tajweed & Makharij'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#df9b52]/20 text-[#854d2b] dark:text-[#df9b52] font-bold">
                  {currentTajweed.overallTajweedScore}%
                </span>
                {currentTajweed.isTeacherReviewed && (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                )}
              </button>
            )}

            {currentSpokenFeedback && (
              <button
                type="button"
                onClick={() => setActiveTab('spoken_feedback')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm transition cursor-pointer ${
                  activeTab === 'spoken_feedback'
                    ? 'bg-white dark:bg-[#2b1a11] text-[#854d2b] dark:text-[#df9b52] shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-current'
                }`}
              >
                <Headphones className="w-4 h-4" />
                <span>{language === 'ar' ? 'التوجيه الصوتي والشفهي' : 'Spoken Voice Note'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold">
                  {currentSpokenFeedback.durationSeconds ? `${currentSpokenFeedback.durationSeconds}s` : 'Voice'}
                </span>
                {currentSpokenFeedback.teacherReviewStatus === 'approved_by_teacher' && (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                )}
              </button>
            )}
          </div>

          <div className="text-[11px] px-3 py-1 opacity-75 hidden sm:block">
            {language === 'ar' ? 'رواية حفص عن عاصم من طريق الشاطبية' : 'Hafs \'an \'Asim standard'}
          </div>
        </div>
      )}

      {/* Render Active View Tab */}
      {activeTab === 'spoken_feedback' && currentSpokenFeedback ? (
        <SpokenFeedbackPlayer
          spokenFeedback={currentSpokenFeedback}
          attemptId={assessment.attemptId || 'active-attempt'}
          onFeedbackUpdated={(updated) => {
            setCurrentSpokenFeedback(updated);
            if (onSpokenFeedbackUpdated) onSpokenFeedbackUpdated(updated);
          }}
        />
      ) : activeTab === 'tajweed' && currentTajweed ? (
        <TajweedAssessmentViewer
          tajweed={currentTajweed}
          attemptId={assessment.attemptId}
          onJumpToAudioTimestamp={onJumpToAudioTimestamp}
          onTajweedUpdated={(updated) => {
            setCurrentTajweed(updated);
            if (onTajweedUpdated) onTajweedUpdated(updated);
          }}
        />
      ) : (
        <>
          {/* Quick Voice Note Callout Banner if Spoken Feedback exists and currently on Memorization */}
          {currentSpokenFeedback && (
            <div
              onClick={() => setActiveTab('spoken_feedback')}
              className={`p-3.5 sm:p-4 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition hover:scale-[1.005] ${
                isDark ? 'bg-[#2b180f] border-[#442817]' : 'bg-[#fffaf5] border-[#df9b52]/40 shadow-xs'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#df9b52]/20 flex items-center justify-center text-[#854d2b] dark:text-[#df9b52] shrink-0">
                  <Headphones className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-neutral-100">
                      {language === 'ar' ? 'استمع إلى الملاحظة الصوتية الموجهة من المعلم الذكي' : 'Listen to Spoken Voice Note Feedback'}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                      {currentSpokenFeedback.durationSeconds}s
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {language === 'ar' ? 'انقر للاستماع إلى الشرح ونماذج تلاوة الشيخ الحصري' : 'Click to hear the tutor explain your strengths, drills, and Sheikh Al-Hussary benchmark'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </div>
          )}
      {/* =========================================================================
          1. AUDIO RELIABILITY / CLARITY BANNER (If noisy, inaudible, or retry advised)
          ========================================================================= */}
      {assessment.retryRecommended && (
        <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all ${
          isDark ? 'bg-amber-950/30 border-amber-800/60 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-900'
        }`}>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <VolumeX className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm sm:text-base">
                {language === 'ar' ? 'تنبيه جودة الصوت: يوصى بإعادة التسجيل' : 'Audio Quality Notice: Re-recording Recommended'}
              </h4>
              <p className="text-xs sm:text-sm opacity-90 mt-0.5">
                {language === 'ar'
                  ? (assessment.retryReasonAr || 'كان التسجيل الصوتي ضعيفاً أو تخلله تشويش في الخلفية يمنع التقييم الدقيق.')
                  : (assessment.retryReason || 'Audio was too noisy, quiet, or brief for confident lexical alignment.')}
              </p>
            </div>
          </div>
          {onRetryRecording && (
            <button
              onClick={onRetryRecording}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs sm:text-sm shadow shrink-0 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              {language === 'ar' ? 'إعادة التسجيل الآن' : 'Re-record Now'}
            </button>
          )}
        </div>
      )}

      {/* =========================================================================
          2. ASSESSMENT SCOREBOARD & METRIC CARDS
          ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Overall Accuracy */}
        <div className={`p-4 rounded-2xl border flex flex-col justify-between col-span-2 sm:col-span-1 lg:col-span-1 shadow-sm ${
          isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
        }`}>
          <div className="flex items-center justify-between text-xs font-medium text-[#854d2b] dark:text-[#df9b52]">
            <span>{language === 'ar' ? 'نسبة الإتقان' : 'Memorization Accuracy'}</span>
            <Award className="w-4 h-4" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-extrabold font-serif text-current">
              {assessment.overallAccuracy}%
            </span>
          </div>
          <p className="text-[11px] opacity-75 mt-1 font-medium">
            {language === 'ar' ? assessment.memorizationStrengthAr : assessment.memorizationStrength.toUpperCase()}
          </p>
        </div>

        {/* Correct Words */}
        <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-sm ${
          isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
        }`}>
          <div className="flex items-center justify-between text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <span>{language === 'ar' ? 'صحيحة' : 'Correct Words'}</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400">
            {assessment.correctCount}
            <span className="text-xs font-normal opacity-70 ml-1">/ {assessment.totalExpectedWords}</span>
          </div>
          <p className="text-[11px] opacity-75 mt-1 text-emerald-700 dark:text-emerald-300">
            {Math.round((assessment.correctCount / Math.max(1, assessment.totalExpectedWords)) * 100)}% {language === 'ar' ? 'من المقطع' : 'of passage'}
          </p>
        </div>

        {/* Substitutions */}
        <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-sm ${
          isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
        }`}>
          <div className="flex items-center justify-between text-xs font-medium text-rose-600 dark:text-rose-400">
            <span>{language === 'ar' ? 'أخطاء لفظية' : 'Substituted'}</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-rose-600 dark:text-rose-400">
            {assessment.substitutionCount}
          </div>
          <p className="text-[11px] opacity-75 mt-1 text-rose-700 dark:text-rose-300">
            {language === 'ar' ? 'كلمات مستبدلة' : 'word mismatch'}
          </p>
        </div>

        {/* Omissions */}
        <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-sm ${
          isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
        }`}>
          <div className="flex items-center justify-between text-xs font-medium text-amber-600 dark:text-amber-400">
            <span>{language === 'ar' ? 'محذوفة / سقطت' : 'Omitted Words'}</span>
            <Layers className="w-4 h-4" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-amber-600 dark:text-amber-400">
            {assessment.omissionCount}
          </div>
          <p className="text-[11px] opacity-75 mt-1 text-amber-700 dark:text-amber-300">
            {language === 'ar' ? 'كلمات ناقصة' : 'skipped tokens'}
          </p>
        </div>

        {/* Hesitations & Repetitions */}
        <div className={`p-4 rounded-2xl border flex flex-col justify-between shadow-sm ${
          isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
        }`}>
          <div className="flex items-center justify-between text-xs font-medium text-purple-600 dark:text-purple-400">
            <span>{language === 'ar' ? 'تردد / تكرار' : 'Hesitations'}</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-purple-600 dark:text-purple-400">
            {assessment.hesitationCount + assessment.repetitionCount}
          </div>
          <p className="text-[11px] opacity-75 mt-1 text-purple-700 dark:text-purple-300">
            {assessment.hesitationCount} {language === 'ar' ? 'تردد' : 'pause'}, {assessment.repetitionCount} {language === 'ar' ? 'تكرار' : 'repeat'}
          </p>
        </div>
      </div>

      {/* =========================================================================
          3. INTERACTIVE WORD-BY-WORD QUR'ANIC PASSAGE VIEW
          ========================================================================= */}
      <div className={`p-5 sm:p-6 rounded-3xl border shadow-lg transition-all ${
        isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
      }`}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#854d2b] dark:text-[#df9b52]" />
            <h3 className="font-bold text-base sm:text-lg">
              {language === 'ar' ? 'مطابقة الكلمات مع النص القرآني المعتمد' : 'Word-by-Word Canonical Text Alignment'}
            </h3>
          </div>
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              {language === 'ar' ? 'صحيح' : 'Correct'}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-medium">
              <span className="w-2 h-2 rounded-full bg-rose-500"></span>
              {language === 'ar' ? 'استبدال' : 'Substituted'}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              {language === 'ar' ? 'محذوف' : 'Omitted'}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 font-medium">
              <span className="w-2 h-2 rounded-full bg-purple-500"></span>
              {language === 'ar' ? 'تكرار' : 'Repeat'}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-medium border border-dashed border-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              {language === 'ar' ? 'تردد' : 'Hesitation'}
            </span>
          </div>
        </div>

        {/* Qur'anic Mushaf Flow Container */}
        <div className="mt-5 p-4 sm:p-6 rounded-2xl bg-[#faf6f0] dark:bg-[#140c07] border border-[#e8d9cc] dark:border-[#382215] text-right font-serif leading-loose" dir="rtl">
          {assessment.ayahs.map(ayah => (
            <span key={ayah.ayahNumber} className="inline leading-[2.8]">
              {ayah.words.map(token => {
                const badge = getStatusBadge(token.status, token.isUncertain);
                const isSelected = selectedWord?.wordPositionOverall === token.wordPositionOverall;

                return (
                  <button
                    key={token.wordPositionOverall}
                    onClick={() => setSelectedWord(token)}
                    type="button"
                    title={token.status !== 'correct' ? `${token.expectedWord} (${badge.labelAr})` : token.expectedWord}
                    className={`inline-flex items-center px-2 py-1 mx-1 my-1 rounded-xl text-lg sm:text-xl border cursor-pointer transition-all ${badge.bg} ${
                      isSelected
                        ? 'ring-2 ring-[#854d2b] dark:ring-[#df9b52] scale-105 shadow-md font-bold'
                        : 'shadow-sm'
                    } ${token.isUncertain ? 'underline decoration-dotted decoration-amber-500 underline-offset-4' : ''}`}
                  >
                    <span>{token.expectedWord}</span>
                    {token.status !== 'correct' && (
                      <span className={`w-1.5 h-1.5 rounded-full mr-1 ${badge.dot}`}></span>
                    )}
                    {token.isUncertain && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 mr-0.5" title="نتيجة غير مؤكدة صوتياً">
                        ؟
                      </span>
                    )}
                  </button>
                );
              })}
              {/* Canonical Ayah Number Ornament ﴿١﴾ */}
              <span className="inline-block text-[#854d2b] dark:text-[#df9b52] font-bold text-base sm:text-lg px-2 select-none">
                ﴿{toArabicNumeral(ayah.ayahNumber)}﴾
              </span>
            </span>
          ))}
        </div>

        {/* Word Detail Drawer / Inspector */}
        <AnimatePresence>
          {selectedWord && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`mt-4 p-4 rounded-2xl border transition-all ${
                isDark ? 'bg-[#26170f] border-[#422919]' : 'bg-[#fffaf5] border-[#f0ded0]'
              }`}
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-serif text-lg font-bold border ${getStatusBadge(selectedWord.status, selectedWord.isUncertain).bg}`}>
                    {selectedWord.expectedWord.slice(0, 1)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-serif font-bold text-current">
                        {selectedWord.expectedWord}
                      </span>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${getStatusBadge(selectedWord.status, selectedWord.isUncertain).bg}`}>
                        {language === 'ar'
                          ? getStatusBadge(selectedWord.status, selectedWord.isUncertain).labelAr
                          : getStatusBadge(selectedWord.status, selectedWord.isUncertain).labelEn}
                      </span>
                      {selectedWord.isUncertain && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-medium">
                          {language === 'ar' ? 'احتمالية غير مؤكدة' : 'Acoustic Uncertainty'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs opacity-70 mt-0.5">
                      {language === 'ar'
                        ? `الآية ${selectedWord.ayahNumber} • الموضع ${selectedWord.wordPositionInAyah} في الآية`
                        : `Ayah ${selectedWord.ayahNumber} • Word ${selectedWord.wordPositionInAyah} in Ayah`}
                      {typeof selectedWord.timestampSeconds === 'number' && (
                        <span className="ml-2 mr-2">
                          • {language === 'ar' ? 'التوقيت الصوتي:' : 'Audio timestamp:'} {Math.floor(selectedWord.timestampSeconds / 60)}:{(selectedWord.timestampSeconds % 60).toString().padStart(2, '0')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Detected Audio Comparison */}
                <div className="flex items-center gap-3 self-stretch sm:self-auto justify-between sm:justify-end border-t sm:border-t-0 pt-2 sm:pt-0 border-neutral-200 dark:border-neutral-800">
                  {selectedWord.status === 'substituted' && selectedWord.detectedWord && (
                    <div className="text-right sm:text-left text-xs">
                      <span className="opacity-70 block">{language === 'ar' ? 'اللفظ المرصود صوتياً:' : 'Detected in audio:'}</span>
                      <span className="font-serif font-bold text-rose-600 dark:text-rose-400 text-sm">
                        {selectedWord.detectedWord}
                      </span>
                    </div>
                  )}

                  {typeof selectedWord.timestampSeconds === 'number' && onJumpToAudioTimestamp && (
                    <button
                      onClick={() => onJumpToAudioTimestamp(selectedWord.timestampSeconds!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#854d2b] hover:bg-[#6c3e22] text-white text-xs font-medium cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {language === 'ar' ? 'استماع للموضع' : 'Listen here'}
                    </button>
                  )}
                </div>
              </div>

              {/* Feedback Advice */}
              {(selectedWord.feedback || selectedWord.feedbackEn) && (
                <div className="mt-3 pt-3 border-t border-neutral-200 dark:border-neutral-800/80 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                  <p>
                    <strong className="text-[#854d2b] dark:text-[#df9b52] font-semibold mr-1 ml-1">
                      {language === 'ar' ? 'إرشاد الترتيل والحفظ:' : 'Tutor Guidance:'}
                    </strong>
                    {language === 'ar' ? selectedWord.feedback : (selectedWord.feedbackEn || selectedWord.feedback)}
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* =========================================================================
          4. PRACTICE RECOMMENDATIONS & STRENGTHS
          ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Sections needing practice */}
        <div className={`p-5 rounded-3xl border shadow-sm ${
          isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
        }`}>
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h4 className="font-bold text-sm sm:text-base">
              {language === 'ar' ? 'مواضع يوصى بمراجعتها وتكرارها' : 'Sections Needing Another Attempt'}
            </h4>
          </div>
          {assessment.recommendedPracticeSections.length === 0 ? (
            <p className="text-xs sm:text-sm text-emerald-600 dark:text-emerald-400 font-medium">
              {language === 'ar'
                ? 'ما شاء الله تبارك الله، تلاوتك متقنة ومكتملة دون أخطاء تستوجب الإعادة!'
                : 'Excellent recitation! No critical errors detected in this practice attempt.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {assessment.recommendedPracticeSections.map((sec, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl border text-xs sm:text-sm ${
                    isDark ? 'bg-[#26170f] border-[#3d2516]' : 'bg-neutral-50 border-neutral-200'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-[#854d2b] dark:text-[#df9b52]">
                    <span>{language === 'ar' ? `الآية الكريمة ${sec.ayahNumber}` : `Ayah ${sec.ayahNumber}`}</span>
                  </div>
                  {sec.text && (
                    <p className="font-serif text-sm mt-1 text-right text-neutral-800 dark:text-neutral-200" dir="rtl">
                      {sec.text}
                    </p>
                  )}
                  <p className="opacity-80 mt-1 text-[11px] sm:text-xs">
                    {language === 'ar' ? sec.reasonAr : sec.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recitation Strengths */}
        <div className={`p-5 rounded-3xl border shadow-sm ${
          isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
        }`}>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h4 className="font-bold text-sm sm:text-base">
              {language === 'ar' ? 'نقاط القوة والإتقان المرصودة' : 'Observed Recitation Strengths'}
            </h4>
          </div>
          <ul className="space-y-2 text-xs sm:text-sm">
            {(language === 'ar' ? assessment.strengthsAr : assessment.strengthsEn).map((str, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{str}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* =========================================================================
          5. INTEGRITY SAFEGUARD & FORMATIVE SEPARATION BANNER
          ========================================================================= */}
      <div className={`p-4 rounded-2xl border flex items-start gap-3 text-xs ${
        isDark ? 'bg-[#180f0a] border-[#331e11] text-neutral-400' : 'bg-[#faf6f2] border-[#ebdcd0] text-neutral-600'
      }`}>
        <ShieldCheck className="w-5 h-5 text-[#854d2b] dark:text-[#df9b52] shrink-0 mt-0.5" />
        <div>
          <strong className="block text-neutral-800 dark:text-neutral-200 font-semibold mb-0.5">
            {language === 'ar' ? 'فصل تقييم التدريب الذاتي عن السجل الرسمي المعتمد' : 'Formative Practice & Academic Separation'}
          </strong>
          <p>
            {language === 'ar' ? assessment.disclaimerAr : assessment.disclaimerEn}
          </p>
        </div>
      </div>

        </>
      )}

    </div>
  );
};
