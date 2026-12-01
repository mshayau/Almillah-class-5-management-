import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import {
  TajweedAssessmentResult,
  TajweedIssue,
  TajweedRuleCategory,
  TajweedConfidenceLevel,
  TajweedObservationStatus
} from '../types';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Clock,
  Volume2,
  ShieldCheck,
  Award,
  Layers,
  Edit3,
  ThumbsUp,
  ThumbsDown,
  RefreshCw,
  Info,
  BookOpen,
  Filter,
  Check,
  X,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface TajweedAssessmentViewerProps {
  tajweed: TajweedAssessmentResult;
  attemptId?: string;
  onJumpToAudioTimestamp?: (seconds: number) => void;
  onTajweedUpdated?: (updatedTajweed: TajweedAssessmentResult) => void;
}

export const TajweedAssessmentViewer: React.FC<TajweedAssessmentViewerProps> = ({
  tajweed,
  attemptId,
  onJumpToAudioTimestamp,
  onTajweedUpdated
}) => {
  const { language, isRTL } = useLanguage();
  const { isDark } = useTheme();
  const { user } = useAuth();

  const isTeacher = user?.role !== 'student';

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('all');
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(tajweed.issues[0]?.id || null);
  const [isReviewingId, setIsReviewingId] = useState<string | null>(null);
  const [editingNoteIssueId, setEditingNoteIssueId] = useState<string | null>(null);
  const [teacherCustomNote, setTeacherCustomNote] = useState<string>('');
  const [showMakharijGuide, setShowMakharijGuide] = useState<boolean>(false);

  // Filter issues
  const filteredIssues = tajweed.issues.filter(issue => {
    if (activeCategoryFilter === 'all') return true;
    return issue.category === activeCategoryFilter;
  });

  const selectedIssue = tajweed.issues.find(i => i.id === selectedIssueId) || tajweed.issues[0];

  // Teacher Review Actions (Confirm, Amend, Reject)
  const handleTeacherAction = async (issueId: string, action: 'confirm' | 'amend' | 'reject', customNote?: string) => {
    if (!attemptId) return;

    setIsReviewingId(issueId);
    try {
      const token = user?.token || localStorage.getItem('almillah_auth_token');
      const res = await fetch('/api/teacher/tajweed-review', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          attemptId,
          issueId,
          action,
          amendedNote: customNote || (action === 'amend' ? teacherCustomNote : undefined)
        })
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update teacher review.');
      }

      const result = await res.json();
      if (result.tajweed && onTajweedUpdated) {
        onTajweedUpdated(result.tajweed);
      }
      setEditingNoteIssueId(null);
      setTeacherCustomNote('');
    } catch (err: unknown) {
      const e = err as { message?: string };
      alert(e.message || 'Error updating review.');
    } finally {
      setIsReviewingId(null);
    }
  };

  const getConfidenceBadge = (confidence: TajweedConfidenceLevel, isSuspected: boolean) => {
    switch (confidence) {
      case 'definite':
        return {
          bg: isDark ? 'bg-red-950/40 text-red-300 border-red-800/80' : 'bg-red-50 text-red-800 border-red-300',
          labelEn: 'Definite Rule Variance',
          labelAr: 'ملاحظة صوتية مؤكدة',
          icon: AlertTriangle
        };
      case 'suspected':
        return {
          bg: isDark ? 'bg-amber-950/40 text-amber-300 border-amber-800/80' : 'bg-amber-50 text-amber-800 border-amber-300',
          labelEn: 'Suspected Acoustic Variance',
          labelAr: 'ملاحظة صوتية محتملة',
          icon: Info
        };
      case 'uncertain':
      default:
        return {
          bg: isDark ? 'bg-purple-950/40 text-purple-300 border-purple-800/80' : 'bg-purple-50 text-purple-800 border-purple-300',
          labelEn: 'Uncertain Signal (Needs Teacher)',
          labelAr: 'إشارة غير مؤكدة (تتطلب مشافهة)',
          icon: HelpCircle
        };
    }
  };

  const getTeacherReviewBadge = (status: TajweedObservationStatus, amendedNote?: string, reviewer?: string) => {
    switch (status) {
      case 'confirmed_by_teacher':
        return {
          bg: isDark ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800' : 'bg-emerald-100 text-emerald-800 border-emerald-300',
          labelEn: `Confirmed by ${reviewer || 'Teacher'}`,
          labelAr: `معتمدة من ${reviewer || 'المعلم'}`,
          icon: ThumbsUp
        };
      case 'amended_by_teacher':
        return {
          bg: isDark ? 'bg-blue-950/60 text-blue-300 border-blue-800' : 'bg-blue-100 text-blue-800 border-blue-300',
          labelEn: `Amended by ${reviewer || 'Teacher'}`,
          labelAr: `معدلة بتوجيه: ${amendedNote || ''}`,
          icon: Edit3
        };
      case 'rejected_by_teacher':
        return {
          bg: isDark ? 'bg-neutral-800 text-neutral-400 border-neutral-700' : 'bg-neutral-100 text-neutral-600 border-neutral-300',
          labelEn: 'Excluded by Teacher (False Positive)',
          labelAr: 'مستبعدة بقرار المعلم (أثر ميكروفون)',
          icon: ThumbsDown
        };
      case 'pending_teacher_review':
      default:
        return {
          bg: isDark ? 'bg-amber-950/30 text-amber-300 border-amber-800/50' : 'bg-amber-50 text-amber-800 border-amber-200',
          labelEn: 'Pending Teacher Verification',
          labelAr: 'قيد مراجعة الشيخ أ. محمد شايعو',
          icon: Clock
        };
    }
  };

  return (
    <div className="space-y-6">

      {/* =========================================================================
          1. HEADER & OVERALL TAJWEED SCORECARD
          ========================================================================= */}
      <div className={`p-5 sm:p-6 rounded-3xl border shadow-lg transition-all ${
        isDark ? 'bg-[#1f140d] border-[#442817]' : 'bg-[#fffdfa] border-[#ecdcd0]'
      }`}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#df9b52] to-[#854d2b] text-white flex items-center justify-center shadow-md shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg font-serif">
                  {language === 'ar' ? 'تحليل التجويد ومخارج الحروف الصوتي' : 'Dedicated Tajweed & Makharij Assessment Layer'}
                </h3>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#df9b52]/15 text-[#854d2b] dark:text-[#df9b52] font-bold border border-[#df9b52]/30">
                  Hafs 'an 'Asim (حفص عن عاصم)
                </span>
              </div>
              <p className="text-xs opacity-75 mt-0.5">
                {language === 'ar'
                  ? 'فحص صوتي دقيق لأحكام النون والميم والمدود والغنة والقلقلة والمخارج بمقارنة الأداء بالمرجع المعتمد'
                  : 'Acoustic inspection for Noon, Meem, Madd, Ghunnah, Qalqalah, and letter articulation.'}
              </p>
            </div>
          </div>

          {/* Overall Rating Badge */}
          <div className="flex items-center gap-3">
            <div className="text-right sm:text-left">
              <div className="text-2xl sm:text-3xl font-extrabold font-serif text-[#854d2b] dark:text-[#df9b52]">
                {tajweed.overallTajweedScore}%
              </div>
              <div className="text-[11px] font-semibold opacity-80">
                {language === 'ar' ? tajweed.overallTajweedRatingLabelAr : tajweed.overallTajweedRatingLabelEn}
              </div>
            </div>
            {tajweed.isTeacherReviewed && (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-500/30">
                <ShieldCheck className="w-4 h-4" />
                {language === 'ar' ? 'معتمد من الشيخ' : 'Teacher Verified'}
              </span>
            )}
          </div>
        </div>

        {/* Categories Score Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 mt-5">
          <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 text-center">
            <span className="text-[10px] font-medium opacity-70 block">
              {language === 'ar' ? 'النون والتنوين' : 'Noon / Tanween'}
            </span>
            <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              {tajweed.categoryScores.noon_sakinah_tanween}%
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 text-center">
            <span className="text-[10px] font-medium opacity-70 block">
              {language === 'ar' ? 'الميم الساكنة' : 'Meem Sakinah'}
            </span>
            <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              {tajweed.categoryScores.meem_sakinah}%
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 text-center">
            <span className="text-[10px] font-medium opacity-70 block">
              {language === 'ar' ? 'المدود' : 'Madd Duration'}
            </span>
            <span className="text-base font-bold text-[#854d2b] dark:text-[#df9b52]">
              {tajweed.categoryScores.madd_elongation}%
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 text-center">
            <span className="text-[10px] font-medium opacity-70 block">
              {language === 'ar' ? 'الغنة' : 'Ghunnah'}
            </span>
            <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              {tajweed.categoryScores.ghunnah}%
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 text-center">
            <span className="text-[10px] font-medium opacity-70 block">
              {language === 'ar' ? 'القلقلة' : 'Qalqalah'}
            </span>
            <span className="text-base font-bold text-[#854d2b] dark:text-[#df9b52]">
              {tajweed.categoryScores.qalqalah}%
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 text-center">
            <span className="text-[10px] font-medium opacity-70 block">
              {language === 'ar' ? 'الوقف والابتداء' : 'Waqf / Ibtida'}
            </span>
            <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              {tajweed.categoryScores.waqf_ibtida}%
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 text-center col-span-2 sm:col-span-1">
            <span className="text-[10px] font-medium opacity-70 block">
              {language === 'ar' ? 'مخارج الحروف' : 'Makharij'}
            </span>
            <span className="text-base font-bold text-amber-600 dark:text-amber-400">
              {tajweed.categoryScores.makharij_articulation}%
            </span>
          </div>
        </div>

        {/* Positive Observed Strengths */}
        {tajweed.positiveObservationsAr.length > 0 && (
          <div className="mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs">
            <span className="font-bold text-emerald-600 dark:text-emerald-400 mr-2 ml-2">
              {language === 'ar' ? 'مواضع الإتقان التجويدي المرصودة:' : 'Observed Tajweed Strengths:'}
            </span>
            <span className="opacity-80">
              {(language === 'ar' ? tajweed.positiveObservationsAr : tajweed.positiveObservationsEn).join(' • ')}
            </span>
          </div>
        )}
      </div>

      {/* =========================================================================
          2. CATEGORY FILTERS & MAKHARIJ ANATOMY TOGGLE
          ========================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-xs font-bold opacity-60 mr-1 ml-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" />
            {language === 'ar' ? 'تصفية الأحكام:' : 'Filter Rules:'}
          </span>
          {[
            { id: 'all', labelEn: 'All Observations', labelAr: 'جميع الملاحظات' },
            { id: 'ghunnah', labelEn: 'Ghunnah', labelAr: 'الغنة' },
            { id: 'madd_elongation', labelEn: 'Madd', labelAr: 'المدود' },
            { id: 'qalqalah', labelEn: 'Qalqalah', labelAr: 'القلقلة' },
            { id: 'noon_sakinah_tanween', labelEn: 'Noon/Tanween', labelAr: 'النون والتنوين' },
            { id: 'makharij_articulation', labelEn: 'Makharij', labelAr: 'المخارج' }
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setActiveCategoryFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer ${
                activeCategoryFilter === f.id
                  ? 'bg-[#854d2b] dark:bg-[#df9b52] text-white dark:text-[#180f0a] shadow-sm font-bold'
                  : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              {language === 'ar' ? f.labelAr : f.labelEn}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowMakharijGuide(prev => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#854d2b] dark:text-[#df9b52] hover:underline cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          {showMakharijGuide
            ? (language === 'ar' ? 'إخفاء دليل المخارج التشريحي' : 'Hide Makharij Anatomy Guide')
            : (language === 'ar' ? 'عرض دليل مخارج الحروف' : 'View Makharij Anatomy Guide')}
        </button>
      </div>

      {/* =========================================================================
          3. INTERACTIVE MAKHARIJ ANATOMY DRAWER
          ========================================================================= */}
      <AnimatePresence>
        {showMakharijGuide && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className={`p-5 rounded-3xl border overflow-hidden shadow-sm transition-all ${
              isDark ? 'bg-[#180f0a] border-[#382215]' : 'bg-[#faf6f2] border-[#ebdcd0]'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h4 className="font-bold text-sm sm:text-base font-serif flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#df9b52]" />
                {language === 'ar' ? 'دليل مخارج الحروف العربية المعتمدة وتصويب الأخطاء الشائعة' : 'Arabic Letter Articulation Points & Common Pitfalls Reference'}
              </h4>
              <span className="text-[11px] opacity-70">
                {language === 'ar' ? 'وفق متن الجزرية للإمام ابن الجزري' : 'Matn Al-Jazariyyah Standard'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4 text-xs">
              {tajweed.makharijGuidance.map((g, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl border space-y-1.5 ${
                    isDark ? 'bg-[#22150e] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="w-7 h-7 rounded-lg bg-[#df9b52]/20 text-[#df9b52] font-serif font-bold text-base flex items-center justify-center">
                      {g.letter}
                    </span>
                    <span className="font-bold text-current">{g.letterNameAr}</span>
                  </div>
                  <div>
                    <span className="opacity-70 block font-medium">
                      {language === 'ar' ? 'المخرج الدقيق:' : 'Articulation Point:'}
                    </span>
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                      {language === 'ar' ? g.articulationPointAr : g.articulationPointEn}
                    </span>
                  </div>
                  <div>
                    <span className="text-rose-600 dark:text-rose-400 font-medium block">
                      {language === 'ar' ? 'الخطأ الشائع:' : 'Common Pitfall:'}
                    </span>
                    <span className="opacity-80">
                      {g.commonPitfallAr}
                    </span>
                  </div>
                  <div className="pt-1 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-emerald-700 dark:text-emerald-300">
                    <strong>{language === 'ar' ? 'التطبيق الصحيح: ' : 'Correct Method: '}</strong>
                    {g.correctMethodAr}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          4. TAJWEED OBSERVATIONS LIST & TEACHER IN-THE-LOOP CONTROLS
          ========================================================================= */}
      <div className="space-y-4">
        {filteredIssues.length === 0 ? (
          <div className={`p-8 rounded-3xl border text-center text-xs ${
            isDark ? 'bg-[#180f0a] border-[#382215] text-neutral-400' : 'bg-white border-[#ebdcd0] text-neutral-600'
          }`}>
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <p className="font-bold text-sm text-neutral-800 dark:text-neutral-200">
              {language === 'ar' ? 'لا توجد ملاحظات مسجلة في هذا التصنيف' : 'No issues observed in this category.'}
            </p>
            <p className="opacity-80 mt-1">
              {language === 'ar' ? 'ما شاء الله، الأداء التجويدي سليم ومتقن.' : 'Recitation conforms with verified standard.'}
            </p>
          </div>
        ) : (
          filteredIssues.map((issue) => {
            const confBadge = getConfidenceBadge(issue.confidence, issue.isSuspected);
            const reviewBadge = getTeacherReviewBadge(issue.teacherReviewStatus, issue.teacherAmendedNote, issue.reviewedByTeacherName);
            const isEditingThis = editingNoteIssueId === issue.id;

            return (
              <div
                key={issue.id}
                className={`p-4 sm:p-5 rounded-3xl border shadow-sm transition-all ${
                  isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
                }`}
              >
                {/* Header: Ayah, Word, Category, and Confidence Badges */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center gap-2.5">
                    <span className="font-serif text-xl sm:text-2xl font-bold px-3 py-1 rounded-xl bg-[#faf6f0] dark:bg-[#140c07] border border-[#e8d9cc] dark:border-[#382215] text-[#854d2b] dark:text-[#df9b52]" dir="rtl">
                      {issue.word}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs sm:text-sm text-current">
                          {language === 'ar' ? issue.specificRuleAr : issue.specificRuleEn}
                        </span>
                        <span className="text-[11px] font-medium opacity-70">
                          ({language === 'ar' ? `الآية ${issue.ayahNumber}` : `Ayah ${issue.ayahNumber}`})
                        </span>
                      </div>
                      <div className="text-[11px] opacity-75 mt-0.5">
                        {language === 'ar' ? issue.categoryLabelAr : issue.categoryLabelEn}
                      </div>
                    </div>
                  </div>

                  {/* Confidence Badge & Teacher Status */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Confidence */}
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${confBadge.bg}`}>
                      <confBadge.icon className="w-3 h-3" />
                      <span>{language === 'ar' ? confBadge.labelAr : confBadge.labelEn}</span>
                    </span>

                    {/* Teacher Review State */}
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${reviewBadge.bg}`}>
                      <reviewBadge.icon className="w-3 h-3" />
                      <span>{language === 'ar' ? reviewBadge.labelAr : reviewBadge.labelEn}</span>
                    </span>

                    {/* Audio Timestamp Button */}
                    {typeof issue.timestampSeconds === 'number' && onJumpToAudioTimestamp && (
                      <button
                        type="button"
                        onClick={() => onJumpToAudioTimestamp(issue.timestampSeconds!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#854d2b] hover:bg-[#6c3e22] text-white text-[10px] font-bold cursor-pointer transition-colors shadow-sm"
                        title={language === 'ar' ? 'الاستماع لهذا الموضع في التسجيل' : 'Jump to this timestamp in audio'}
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{Math.floor(issue.timestampSeconds / 60)}:{(issue.timestampSeconds % 60).toString().padStart(2, '0')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Body: Explanation & Practice Guidance */}
                <div className="mt-3.5 space-y-2 text-xs sm:text-sm">
                  {/* Acoustic Variance */}
                  <div className="flex items-start gap-2">
                    <strong className="text-neutral-800 dark:text-neutral-200 shrink-0 font-semibold">
                      {language === 'ar' ? 'الملاحظة المرصودة:' : 'Observed Variance:'}
                    </strong>
                    <span className="opacity-90">
                      {language === 'ar' ? issue.detectedVarianceAr : issue.detectedVarianceEn}
                    </span>
                  </div>

                  {/* Student-Friendly Explanation */}
                  <div className="flex items-start gap-2">
                    <strong className="text-[#854d2b] dark:text-[#df9b52] shrink-0 font-semibold">
                      {language === 'ar' ? 'الشرح والتوضيح:' : 'Explanation:'}
                    </strong>
                    <span className="opacity-90">
                      {language === 'ar' ? issue.explanationAr : issue.explanationEn}
                    </span>
                  </div>

                  {/* Recommended Practice Drill */}
                  <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/5 text-xs text-neutral-800 dark:text-neutral-200 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#df9b52] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-semibold mb-0.5">
                        {language === 'ar' ? 'تمرين تدريبي مقترح للطالب:' : 'Recommended Practice Exercise:'}
                      </strong>
                      <p className="opacity-90">
                        {language === 'ar' ? issue.recommendedPracticeAr : issue.recommendedPracticeEn}
                      </p>
                    </div>
                  </div>

                  {/* Model Recitation Guide */}
                  {issue.referenceReciterGuideAr && (
                    <div className="text-[11px] opacity-75 flex items-center gap-1.5 pt-1">
                      <BookOpen className="w-3.5 h-3.5 text-[#df9b52]" />
                      <span>{language === 'ar' ? issue.referenceReciterGuideAr : issue.referenceReciterGuideEn}</span>
                    </div>
                  )}

                  {/* Teacher Amended Note Display */}
                  {issue.teacherAmendedNote && (
                    <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200">
                      <strong>{language === 'ar' ? 'توجيه المعلم الخاص: ' : 'Teacher Directive: '}</strong>
                      {issue.teacherAmendedNote}
                    </div>
                  )}
                </div>

                {/* =====================================================================
                    TEACHER IN-THE-LOOP ACTIONS (CONFIRM / AMEND / REJECT)
                    Visible exclusively to qualified teachers and supervisors
                    ===================================================================== */}
                {isTeacher && (
                  <div className="mt-4 pt-3.5 border-t border-neutral-200 dark:border-neutral-800">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <span className="text-[11px] font-bold text-[#854d2b] dark:text-[#df9b52] flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {language === 'ar' ? 'سلطة المعلم المشرف (الشيخ أ. محمد شايعو):' : 'Teacher Authority Review:'}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Confirm Button */}
                        <button
                          type="button"
                          disabled={isReviewingId === issue.id || issue.teacherReviewStatus === 'confirmed_by_teacher'}
                          onClick={() => handleTeacherAction(issue.id, 'confirm')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer transition shadow-sm disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{language === 'ar' ? 'اعتماد الملاحظة' : 'Confirm'}</span>
                        </button>

                        {/* Amend Button */}
                        <button
                          type="button"
                          disabled={isReviewingId === issue.id}
                          onClick={() => {
                            setEditingNoteIssueId(isEditingThis ? null : issue.id);
                            setTeacherCustomNote(issue.teacherAmendedNote || '');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer transition shadow-sm"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{language === 'ar' ? 'تعديل التوجيه' : 'Amend'}</span>
                        </button>

                        {/* Reject / False Positive Button */}
                        <button
                          type="button"
                          disabled={isReviewingId === issue.id || issue.teacherReviewStatus === 'rejected_by_teacher'}
                          onClick={() => handleTeacherAction(issue.id, 'reject')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-neutral-200 hover:bg-neutral-300 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 font-bold text-xs cursor-pointer transition disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{language === 'ar' ? 'استبعاد' : 'Reject'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Amend Note Input Form */}
                    {isEditingThis && (
                      <div className="mt-3 p-3 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/60 space-y-2">
                        <label className="block text-xs font-bold text-blue-950 dark:text-blue-200">
                          {language === 'ar' ? 'توجيه المعلم البديل أو الملاحظة الإضافية:' : 'Teacher Custom Directive / Adjustment:'}
                        </label>
                        <input
                          type="text"
                          value={teacherCustomNote}
                          onChange={(e) => setTeacherCustomNote(e.target.value)}
                          placeholder={language === 'ar' ? 'مثال: الغنة هنا سليمة ولكن احذر من ترقيق الحرف التالي...' : 'e.g. Madd length is acceptable, but ensure smooth connection...'}
                          className="w-full px-3 py-2 rounded-xl text-xs border border-blue-300 dark:border-blue-800 bg-white dark:bg-[#140c07]"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingNoteIssueId(null)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold text-neutral-600 hover:bg-neutral-200 dark:text-neutral-400 dark:hover:bg-neutral-800 cursor-pointer"
                          >
                            {language === 'ar' ? 'إلغاء' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            disabled={!teacherCustomNote.trim()}
                            onClick={() => handleTeacherAction(issue.id, 'amend', teacherCustomNote)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-sm disabled:opacity-50"
                          >
                            {language === 'ar' ? 'حفظ التوجيه' : 'Save Directive'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              </div>
            );
          })
        )}
      </div>

      {/* =========================================================================
          5. INTEGRITY & TEACHER SUBORDINATION NOTICE
          ========================================================================= */}
      <div className={`p-4 rounded-2xl border flex items-start gap-3 text-xs ${
        isDark ? 'bg-[#180f0a] border-[#331e11] text-neutral-400' : 'bg-[#faf6f2] border-[#ebdcd0] text-neutral-600'
      }`}>
        <ShieldCheck className="w-5 h-5 text-[#854d2b] dark:text-[#df9b52] shrink-0 mt-0.5" />
        <div>
          <strong className="block text-neutral-800 dark:text-neutral-200 font-semibold mb-0.5">
            {language === 'ar' ? 'منهجية التقييم الصوتي وحدود دقة الذكاء الاصطناعي' : 'Acoustic AI Assessment Methodology & Teacher Primacy'}
          </strong>
          <p>
            {language === 'ar' ? tajweed.disclaimerAr : tajweed.disclaimerEn}
          </p>
        </div>
      </div>

    </div>
  );
};
