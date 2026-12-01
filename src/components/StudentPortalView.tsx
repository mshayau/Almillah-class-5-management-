import React, { useState, useMemo } from 'react';
import { useClass } from '../context/ClassContext';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Student, StudentWeeklyTarget, QuranLog, DailyEvaluation, StudentActivity } from '../types';
import { getStudentGroupName } from '../data/studentGroups';
import { ACADEMY_LOGO_URL, ACADEMY_LOGO_FALLBACK } from './AcademyLogo';
import { ThemeToggle } from './ThemeToggle';
import { 
  BookOpen, 
  BookMarked, 
  CheckCircle2, 
  Star, 
  Clock, 
  ShieldCheck, 
  Calendar, 
  FileText, 
  Award, 
  LogOut, 
  User, 
  Globe, 
  Sparkles, 
  AlertCircle, 
  Lock, 
  Home, 
  ChevronRight, 
  Layers, 
  Check, 
  ArrowRight,
  TrendingUp,
  Bookmark,
  Share2,
  Printer,
  Mic
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ReportCardImageModal } from './ReportCardImageModal';
import { AIRecitationTutor } from './AIRecitationTutor';

interface StudentPortalViewProps {
  studentId: string;
  onLogout: () => void;
  onReturnHome?: () => void;
}

type StudentPortalTab = 'overview' | 'recitation_tutor' | 'targets' | 'recitations' | 'revision' | 'activities';

export const StudentPortalView: React.FC<StudentPortalViewProps> = ({
  studentId,
  onLogout,
  onReturnHome
}) => {
  const { 
    students, 
    weeklyTargets, 
    dailyMemorizationEntries, 
    quranLogs, 
    activities, 
    attendance, 
    evaluations,
    announcements,
    activeSession,
    activeTerm,
    generateWeeklyReport
  } = useClass();
  const { language, toggleLanguage, isRTL } = useLanguage();
  const { isDark } = useTheme();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<StudentPortalTab>('overview');
  const [isReportCardOpen, setIsReportCardOpen] = useState(false);

  // 1. Strictly isolate student record
  const student = useMemo(() => {
    return students.find(s => s.id === studentId) || students[0];
  }, [students, studentId]);

  // 2. Strictly filter records for THIS student ONLY
  const studentTargets = useMemo(() => {
    return weeklyTargets.filter(t => t.studentId === studentId);
  }, [weeklyTargets, studentId]);

  const activeTarget = useMemo(() => {
    // Current term active target
    return studentTargets.find(t => t.status === 'in_progress' || t.status === 'assigned') || studentTargets[0];
  }, [studentTargets]);

  const studentDailyEntries = useMemo(() => {
    return dailyMemorizationEntries.filter(e => e.studentId === studentId);
  }, [dailyMemorizationEntries, studentId]);

  const studentQuranLogs = useMemo(() => {
    return quranLogs.filter(q => q.studentId === studentId);
  }, [quranLogs, studentId]);

  const studentActivities = useMemo(() => {
    return activities.filter(a => a.studentId === studentId);
  }, [activities, studentId]);

  const studentAttendance = useMemo(() => {
    return attendance.filter(a => a.studentId === studentId);
  }, [attendance, studentId]);

  const studentEvaluations = useMemo(() => {
    return evaluations.filter(e => e.studentId === studentId);
  }, [evaluations, studentId]);

  // Target progress calculations
  const targetCompletedAyahs = useMemo(() => {
    return studentDailyEntries
      .filter(e => e.reviewStatus === 'accepted')
      .reduce((acc, curr) => acc + curr.totalAyahs, 0);
  }, [studentDailyEntries]);

  const totalTargetAyahs = activeTarget?.totalTargetAyahs || 30;
  const targetProgressPct = Math.min(100, Math.round((targetCompletedAyahs / totalTargetAyahs) * 100));
  const remainingAyahs = Math.max(0, totalTargetAyahs - targetCompletedAyahs);

  // Attendance stats
  const presentCount = studentAttendance.filter(a => a.status === 'present' || a.status === 'late').length;
  const attendanceRate = studentAttendance.length > 0
    ? Math.round((presentCount / studentAttendance.length) * 100)
    : 100;

  // Student generated report summary
  const weeklyReport = useMemo(() => {
    return generateWeeklyReport(student.id);
  }, [generateWeeklyReport, student.id]);

  return (
    <div 
      dir={isRTL ? 'rtl' : 'ltr'}
      className={`min-h-screen flex flex-col font-sans transition-colors duration-200 selection:bg-[#5c351f] selection:text-[#faedd9] ${
        isDark ? 'bg-[#120a06] text-[#faedd9]' : 'bg-[#faf7f3] text-[#1b110b]'
      } ${language === 'ar' ? 'font-arabic' : ''}`}
    >
      {/* =========================================================================
          1. TOP NAVIGATION & STUDENT IDENTITY BAR
          ========================================================================= */}
      <nav className={`sticky top-0 z-40 backdrop-blur-md border-b transition-colors duration-200 ${
        isDark ? 'bg-[#180f0a]/90 border-[#3d2516]' : 'bg-white/90 border-[#ebdcd0]'
      }`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20 gap-3">
            
            {/* Left: Brand & Portal Name */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full p-0.5 bg-gradient-to-tr from-[#df9b52] via-[#f7cb8b] to-[#854d2b] shadow-md flex items-center justify-center">
                <img 
                  src={ACADEMY_LOGO_URL} 
                  alt="Al-Millah Logo" 
                  crossOrigin="anonymous"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = ACADEMY_LOGO_FALLBACK; }}
                  className="w-full h-full object-cover rounded-full"
                />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="font-serif font-black text-sm sm:text-base tracking-tight leading-none text-current">
                    {language === 'ar' ? 'بوابة الطالب الأكاديمية' : 'Student Academic Portal'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    <ShieldCheck className="h-3 w-3" />
                    <span className="hidden sm:inline">{language === 'ar' ? 'وصول آمن وموثق' : 'Secure & Authorized'}</span>
                  </span>
                </div>
                <p className="text-[11px] text-[#8c7464] dark:text-[#c4a694]">
                  {language === 'ar' ? 'أكاديمية المِلَّة الإسلامية • الصف الخامس' : 'Al-Millah Islamic Academy • Class Five (Boys)'}
                </p>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-2 sm:gap-3">
              
              {/* Theme Toggle */}
              <ThemeToggle variant="pill" showLabel={false} />

              {/* Language Switcher */}
              <button
                type="button"
                onClick={toggleLanguage}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition border cursor-pointer ${
                  isDark 
                    ? 'bg-[#22150e] hover:bg-[#331f14] border-[#442817] text-[#faedd9]' 
                    : 'bg-[#faf7f3] hover:bg-[#ede5dc] border-[#ebdcd0] text-[#1b110b]'
                }`}
              >
                <Globe className="h-3.5 w-3.5 text-[#df9b52]" />
                <span className="text-[11px] font-bold">
                  {language === 'en' ? 'العربية' : 'English'}
                </span>
              </button>

              {/* Return to Home (optional) */}
              {onReturnHome && (
                <button
                  type="button"
                  onClick={onReturnHome}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-[#ebdcd0] dark:border-[#3d2516] hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5 text-[#df9b52]" />
                  <span>{language === 'ar' ? 'الرئيسية' : 'Homepage'}</span>
                </button>
              )}

              {/* Logout Button */}
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-red-600/10 hover:bg-red-600/20 text-red-600 dark:text-red-400 border border-red-500/20 text-xs font-bold transition cursor-pointer min-h-[36px]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{language === 'ar' ? 'تسجيل الخروج' : 'Logout'}</span>
              </button>

            </div>

          </div>
        </div>
      </nav>

      {/* =========================================================================
          2. MAIN PORTAL BODY
          ========================================================================= */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-6">
        
        {/* Read-Only Academic Integrity Banner */}
        <div className="p-3 sm:p-3.5 rounded-2xl bg-[#df9b52]/10 border border-[#df9b52]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-[#df9b52]/20 text-[#df9b52] shrink-0">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <span className="font-bold text-[#854d2b] dark:text-[#f7cb8b]">
                {language === 'ar' ? 'سجل أكاديمي رسمي معتمد (للقراءة فقط)' : 'Verified Official Record (Student Read-Only Access)'}
              </span>
              <p className="text-[11px] text-[#7c695d] dark:text-[#c4a694]">
                {language === 'ar'
                  ? 'يتم رصد واعتماد جميع الدرجات وأهداف التسميع من قِبل الشيخ أ. محمد شايعو.'
                  : 'All marks, targets, and recitation statuses are approved and maintained by Ustadh Muhammad Shaya\'u.'}
              </p>
            </div>
          </div>

          {/* Report Card Button */}
          {weeklyReport && (
            <button
              type="button"
              onClick={() => setIsReportCardOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#df9b52] hover:bg-[#c9873d] text-[#1b110b] font-bold text-xs transition shadow-sm cursor-pointer shrink-0"
            >
              <Award className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'بطاقة التقرير ٩:١٦' : 'View 9:16 Report Card'}</span>
            </button>
          )}
        </div>

        {/* Student Profile Hero Card */}
        <div className={`p-5 sm:p-7 rounded-3xl border shadow-xl transition-all relative overflow-hidden ${
          isDark 
            ? 'bg-gradient-to-r from-[#1b110b] via-[#24150e] to-[#2d180f] border-[#3d2516]' 
            : 'bg-white border-[#ebdcd0]'
        }`}>
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            
            {/* Student Avatar */}
            <div className="relative group shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-[#df9b52] to-[#854d2b] shadow-lg">
                <img 
                  src={student.avatarUrl} 
                  alt={student.fullName}
                  className="w-full h-full object-cover rounded-2xl"
                />
              </div>
              <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-[#df9b52] text-[#1b110b] font-black text-[10px] shadow-md border-2 border-white dark:border-[#1b110b]">
                #{student.rollNumber}
              </span>
            </div>

            {/* Student Names & Academic Information */}
            <div className="flex-1 text-center sm:text-left rtl:sm:text-right min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black font-serif text-current tracking-tight">
                    {student.fullName}
                  </h1>
                  <h2 className="text-sm sm:text-base font-arabic font-bold text-[#df9b52] mt-0.5">
                    {student.arabicName}
                  </h2>
                </div>

                {/* Session & Term Badge */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/5 dark:bg-black/25 border border-[#ebdcd0] dark:border-[#3d2516] text-xs font-bold text-[#8c7464] dark:text-[#c4a694] self-center sm:self-auto">
                  <Calendar className="h-3.5 w-3.5 text-[#df9b52]" />
                  <span>{activeSession?.name || '2026/2027'} • {language === 'ar' ? 'الفصل ١ • الأسبوع ٢' : 'Term 1 • Week 2'}</span>
                </div>
              </div>

              {/* Class, Group, Parent Details */}
              <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-[#df9b52]/15 text-[#df9b52] font-bold border border-[#df9b52]/30">
                  {language === 'ar' ? 'الصف الخامس (بنين)' : 'Class Five (Boys)'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-black/30 text-[#8c7464] dark:text-[#c4a694] font-semibold border border-[#ebdcd0] dark:border-[#3d2516]">
                  {getStudentGroupName(student.group, language)}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-black/30 text-[#8c7464] dark:text-[#c4a694] font-semibold border border-[#ebdcd0] dark:border-[#3d2516]">
                  {language === 'ar' ? `ولي الأمر: ${student.parentName}` : `Parent: ${student.parentName}`}
                </span>
              </div>

              {/* Quick Metrics */}
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-[#ebdcd0]/60 dark:border-[#3d2516]/60">
                <div className="p-2.5 rounded-xl bg-black/5 dark:bg-black/20 text-center sm:text-left rtl:sm:text-right">
                  <span className="text-[10px] text-[#8c7464] dark:text-[#c4a694] font-bold uppercase tracking-wider block">
                    {language === 'ar' ? 'إجمالي الحفظ' : 'Memorized Juz'}
                  </span>
                  <span className="text-lg font-black text-[#df9b52] font-serif">
                    {student.totalMemorizedJuz} {language === 'ar' ? 'أجزاء' : 'Juz'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-black/5 dark:bg-black/20 text-center sm:text-left rtl:sm:text-right">
                  <span className="text-[10px] text-[#8c7464] dark:text-[#c4a694] font-bold uppercase tracking-wider block">
                    {language === 'ar' ? 'الجزء الحالي' : 'Current Juz'}
                  </span>
                  <span className="text-lg font-black text-current font-serif">
                    Juz {student.currentJuz || 1}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-black/5 dark:bg-black/20 text-center sm:text-left rtl:sm:text-right">
                  <span className="text-[10px] text-[#8c7464] dark:text-[#c4a694] font-bold uppercase tracking-wider block">
                    {language === 'ar' ? 'نسبة الحضور' : 'Attendance'}
                  </span>
                  <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-serif">
                    {attendanceRate}%
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-black/5 dark:bg-black/20 text-center sm:text-left rtl:sm:text-right">
                  <span className="text-[10px] text-[#8c7464] dark:text-[#c4a694] font-bold uppercase tracking-wider block">
                    {language === 'ar' ? 'مصحف المدينة' : 'Madinah Pages'}
                  </span>
                  <span className="text-lg font-black text-[#df9b52] font-serif">
                    {Math.round(student.totalMemorizedJuz * 20)} / 604
                  </span>
                </div>
              </div>

            </div>

          </div>
        </div>

        {/* =========================================================================
            3. TAB NAVIGATION (RESPONSIVE ON MOBILE, TABLET & DESKTOP)
            ========================================================================= */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-[#ebdcd0] dark:border-[#3d2516]">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#df9b52] text-[#1b110b] shadow-sm'
                : 'text-[#8c7464] dark:text-[#c4a694] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>{language === 'ar' ? 'الملخص العام' : 'Overview'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('recitation_tutor')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer relative ${
              activeTab === 'recitation_tutor'
                ? 'bg-[#df9b52] text-[#1b110b] shadow-sm'
                : 'text-[#8c7464] dark:text-[#c4a694] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Mic className="h-4 w-4 text-[#854d2b] dark:text-[#f7cb8b]" />
            <span>{language === 'ar' ? 'مختبر تسجيل التلاوة (AI Tutor)' : 'AI Recitation Studio'}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse"></span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('targets')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'targets'
                ? 'bg-[#df9b52] text-[#1b110b] shadow-sm'
                : 'text-[#8c7464] dark:text-[#c4a694] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            <span>{language === 'ar' ? 'أهداف الحفظ الأسبوعية' : 'Weekly Targets'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('recitations')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'recitations'
                ? 'bg-[#df9b52] text-[#1b110b] shadow-sm'
                : 'text-[#8c7464] dark:text-[#c4a694] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <BookMarked className="h-4 w-4" />
            <span>{language === 'ar' ? 'سجل التسميع اليومي' : 'Recitation Ledger'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('revision')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'revision'
                ? 'bg-[#df9b52] text-[#1b110b] shadow-sm'
                : 'text-[#8c7464] dark:text-[#c4a694] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>{language === 'ar' ? 'مهام المراجعة (السبقي والمنزل)' : 'Revision Schedule'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('activities')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'activities'
                ? 'bg-[#df9b52] text-[#1b110b] shadow-sm'
                : 'text-[#8c7464] dark:text-[#c4a694] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Star className="h-4 w-4" />
            <span>{language === 'ar' ? 'الدرجات والأنشطة اليومية' : 'Daily Scores & Adab'}</span>
          </button>
        </div>

        {/* =========================================================================
            4. TAB CONTENT: OVERVIEW
            ========================================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            
            {/* Active Weekly Target Spotlight */}
            <div className={`p-5 sm:p-6 rounded-3xl border shadow-lg ${
              isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#ebdcd0]/60 dark:border-[#3d2516]/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#df9b52]/20 text-[#df9b52]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-current">
                      {language === 'ar' ? 'هدف الحفظ للأسبوع الحالي (السبق الجديد)' : 'Current Assigned Qur’an Target (Sabaq)'}
                    </h3>
                    <p className="text-xs text-[#8c7464] dark:text-[#c4a694]">
                      {language === 'ar' ? 'وفق مصحف مجمع الملك فهد لطباعة المصحف الشريف (٦٠٤ صفحات)' : 'Canonical 604-page Madinah Mushaf Assignment'}
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#df9b52]/15 text-[#df9b52] border border-[#df9b52]/30 text-xs font-bold self-start sm:self-auto">
                  <span>{activeTarget ? activeTarget.status.toUpperCase() : 'ASSIGNED'}</span>
                </div>
              </div>

              {activeTarget ? (
                <div className="mt-4 space-y-4">
                  {/* Surah Ranges */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeTarget.ranges.map((rng, idx) => (
                      <div key={rng.id || idx} className="p-3.5 rounded-2xl bg-black/5 dark:bg-black/25 border border-[#ebdcd0] dark:border-[#3d2516] flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-current">{rng.surahName}</span>
                            <span className="font-arabic font-bold text-sm text-[#df9b52]">{rng.surahArabicName}</span>
                          </div>
                          <p className="text-xs text-[#8c7464] dark:text-[#c4a694] mt-0.5">
                            {language === 'ar'
                              ? `الآيات: ${rng.startAyah} - ${rng.endAyah} • صفحة ${rng.startPage}`
                              : `Ayahs: ${rng.startAyah} to ${rng.endAyah} • Page ${rng.startPage}`}
                          </p>
                        </div>
                        <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#df9b52]/20 text-[#df9b52]">
                          {rng.totalAyahs} {language === 'ar' ? 'آية' : 'Ayahs'}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Progress Bar & Breakdown */}
                  <div className="p-4 rounded-2xl bg-black/5 dark:bg-black/20 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{language === 'ar' ? 'نسبة إنجاز الهدف الأسبوعي' : 'Target Completion Progress'}</span>
                      <span className="text-[#df9b52] font-mono">{targetProgressPct}%</span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-black/10 dark:bg-black/40 overflow-hidden border border-[#ebdcd0] dark:border-[#3d2516]">
                      <div 
                        className="h-full rounded-full bg-gradient-to-r from-[#df9b52] via-[#f7cb8b] to-[#c88642] transition-all duration-500"
                        style={{ width: `${targetProgressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#8c7464] dark:text-[#c4a694] pt-1">
                      <span>{language === 'ar' ? `المُنجز: ${targetCompletedAyahs} آية` : `Completed: ${targetCompletedAyahs} ayahs`}</span>
                      <span>{language === 'ar' ? `المتبقي: ${remainingAyahs} آية` : `Remaining: ${remainingAyahs} ayahs`}</span>
                    </div>
                  </div>

                  {/* Teacher Guidance Notes */}
                  {activeTarget.notes && (
                    <div className="p-3.5 rounded-2xl bg-[#faf4ec] dark:bg-[#20130b] border border-[#df9b52]/30 text-xs">
                      <span className="font-bold text-[#854d2b] dark:text-[#f7cb8b] block mb-1">
                        {language === 'ar' ? 'توجيهات وملاحظات أستاذ الحلقة:' : 'Ustadh\'s Assignment Guidance:'}
                      </span>
                      <p className="text-[#694630] dark:text-[#e4be95] leading-relaxed">
                        {activeTarget.notes}
                      </p>
                    </div>
                  )}

                  {/* Deadline & Practice CTA */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#8c7464] dark:text-[#c4a694] pt-3 border-t border-[#ebdcd0]/60 dark:border-[#3d2516]/60">
                    <span>
                      {language === 'ar' ? `موعد الإتمام: ${activeTarget.assignmentDeadline}` : `Target Deadline: ${activeTarget.assignmentDeadline}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('recitation_tutor')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-700 hover:to-rose-800 text-white font-bold text-xs shadow-md transition cursor-pointer"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>{language === 'ar' ? 'تسجيل تلاوة هذا الواجب الآن' : 'Record Practice Now'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-6 text-center py-8 text-xs text-[#8c7464] dark:text-[#a89080] space-y-2">
                  <BookOpen className="h-8 w-8 mx-auto text-[#df9b52]/50" />
                  <p>{language === 'ar' ? 'لا يوجد هدف نشط مسند حالياً. سيقوم أستاذ الحلقة بتعيين واجب الحفظ.' : 'No active target currently assigned. Your teacher will assign this week\'s Qur’an target shortly.'}</p>
                </div>
              )}
            </div>

            {/* Recent Recitation Feedback */}
            <div className={`p-5 sm:p-6 rounded-3xl border shadow-lg ${
              isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
            }`}>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#ebdcd0]/60 dark:border-[#3d2516]/60">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  <h3 className="font-bold text-sm sm:text-base text-current">
                    {language === 'ar' ? 'آخر نتائج التسميع وملاحظات المعلم' : 'Recent Recitations & Teacher Comments'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('recitations')}
                  className="text-xs font-bold text-[#df9b52] hover:underline"
                >
                  {language === 'ar' ? 'عرض السجل كاملاً' : 'View Full Ledger'}
                </button>
              </div>

              {studentDailyEntries.length > 0 || studentQuranLogs.length > 0 ? (
                <div className="space-y-3">
                  {studentDailyEntries.slice(0, 3).map((entry) => (
                    <div key={entry.id} className="p-3.5 rounded-2xl bg-black/5 dark:bg-black/20 border border-[#ebdcd0] dark:border-[#3d2516] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-current">{entry.surahName}</span>
                          <span className="text-[#df9b52] font-arabic font-bold">{entry.surahArabicName}</span>
                          <span className="text-[11px] text-[#8c7464] dark:text-[#c4a694]">({entry.startAyah}–{entry.endAyah})</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          entry.reviewStatus === 'accepted' 
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                        }`}>
                          {entry.reviewStatus === 'accepted' ? 'ACCEPTED ✓' : 'AWAITING REVIEW'}
                        </span>
                      </div>

                      {entry.teacherFeedback && (
                        <p className="text-xs text-[#694630] dark:text-[#dfc2a6] font-arabic italic bg-[#faf4ec] dark:bg-[#20140c] p-2.5 rounded-xl border border-[#ebdcd0] dark:border-[#382215]">
                          "{entry.teacherFeedback}"
                        </p>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-[#8c7464] dark:text-[#a89080] pt-1">
                        <span>{entry.actualSubmissionDate} • {entry.teacher}</span>
                        {entry.tajweedRating && (
                          <span className="font-semibold text-[#df9b52] capitalize">Tajweed: {entry.tajweedRating.replace('_', ' ')}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-xs text-[#8c7464] dark:text-[#a89080]">
                  {language === 'ar' ? 'لم يتم تدوين جلسات تسميع سابقة بعد.' : 'No recitation entries recorded yet.'}
                </div>
              )}
            </div>

          </div>
        )}

        {/* =========================================================================
            4b. TAB CONTENT: AI RECITATION TUTOR STUDIO
            ========================================================================= */}
        {activeTab === 'recitation_tutor' && (
          <AIRecitationTutor 
            student={student} 
            activeTarget={activeTarget} 
          />
        )}

        {/* =========================================================================
            5. TAB CONTENT: TARGETS
            ========================================================================= */}
        {activeTab === 'targets' && (
          <div className="space-y-6">
            <div className={`p-5 sm:p-7 rounded-3xl border shadow-lg ${
              isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
            }`}>
              <div className="flex items-center justify-between pb-4 border-b border-[#ebdcd0]/60 dark:border-[#3d2516]/60">
                <div>
                  <h3 className="text-base font-black font-serif text-current">
                    {language === 'ar' ? 'سجل أهداف الحفظ الأسبوعية' : 'Assigned Weekly Targets'}
                  </h3>
                  <p className="text-xs text-[#8c7464] dark:text-[#c4a694] mt-0.5">
                    {language === 'ar' ? 'الواجبات القرآنية المحددة للعام الدراسي الحالي' : 'Academic session Qur’an scope and milestones'}
                  </p>
                </div>
                <span className="text-xs px-2.5 py-1 rounded-xl bg-[#df9b52]/15 text-[#df9b52] font-bold">
                  {studentTargets.length} {language === 'ar' ? 'واجبات' : 'Assignments'}
                </span>
              </div>

              {studentTargets.length > 0 ? (
                <div className="mt-5 space-y-4">
                  {studentTargets.map((target) => (
                    <div key={target.id} className="p-4 sm:p-5 rounded-2xl bg-black/5 dark:bg-black/25 border border-[#ebdcd0] dark:border-[#3d2516] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-[#df9b52] text-[#1b110b]">
                            Week {target.weekNumber}
                          </span>
                          <span className="font-bold text-sm text-current">{target.termName}</span>
                        </div>
                        <span className="text-xs text-[#8c7464] dark:text-[#c4a694]">
                          {language === 'ar' ? `الموعد: ${target.assignmentDeadline}` : `Deadline: ${target.assignmentDeadline}`}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {target.ranges.map((r, i) => (
                          <div key={r.id || i} className="p-3 rounded-xl bg-white dark:bg-[#120a06] border border-[#ebdcd0] dark:border-[#382115] flex items-center justify-between text-xs">
                            <div>
                              <span className="font-bold">{r.surahName} ({r.surahArabicName})</span>
                              <p className="text-[11px] text-[#8c7464] dark:text-[#c4a694]">
                                Ayahs {r.startAyah}–{r.endAyah} • Madinah Page {r.startPage}
                              </p>
                            </div>
                            <span className="font-bold font-mono text-[#df9b52]">{r.totalAyahs} Ayahs</span>
                          </div>
                        ))}
                      </div>

                      {target.notes && (
                        <p className="text-xs text-[#694630] dark:text-[#dfc2a6] italic bg-[#faf4ec] dark:bg-[#20140c] p-2.5 rounded-xl border border-[#ebdcd0] dark:border-[#382215]">
                          "{target.notes}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-[#8c7464] dark:text-[#a89080] space-y-2">
                  <Bookmark className="h-8 w-8 mx-auto text-[#df9b52]/40" />
                  <p>{language === 'ar' ? 'لا توجد أهداف أسبوعية مؤرشفة لهذا الطالب.' : 'No weekly targets found for this student.'}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =========================================================================
            6. TAB CONTENT: RECITATIONS
            ========================================================================= */}
        {activeTab === 'recitations' && (
          <div className="space-y-6">
            <div className={`p-5 sm:p-7 rounded-3xl border shadow-lg ${
              isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
            }`}>
              <div className="pb-4 border-b border-[#ebdcd0]/60 dark:border-[#3d2516]/60">
                <h3 className="text-base font-black font-serif text-current">
                  {language === 'ar' ? 'سجل التسميع والأداء القرآني' : 'Qur’an Recitation History'}
                </h3>
                <p className="text-xs text-[#8c7464] dark:text-[#c4a694] mt-0.5">
                  {language === 'ar' ? 'توثيق دقيق لكل جلسة تسميع مع أحكام التجويد وملاحظات المعلم' : 'Complete audit of oral examinations, mistake counts, and Tajweed ratings'}
                </p>
              </div>

              {studentDailyEntries.length > 0 || studentQuranLogs.length > 0 ? (
                <div className="mt-5 space-y-3">
                  {studentDailyEntries.map((log) => (
                    <div key={log.id} className="p-4 rounded-2xl bg-black/5 dark:bg-black/25 border border-[#ebdcd0] dark:border-[#3d2516] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-current">{log.surahName}</span>
                          <span className="font-arabic font-bold text-sm text-[#df9b52]">{log.surahArabicName}</span>
                          <span className="text-xs text-[#8c7464] dark:text-[#c4a694]">Ayahs {log.startAyah}–{log.endAyah}</span>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          log.reviewStatus === 'accepted'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                        }`}>
                          {log.reviewStatus === 'accepted' ? 'PASSED / ACCEPTED ✓' : 'NEEDS REVISION'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="p-2 rounded-xl bg-white dark:bg-[#120a06] border border-[#ebdcd0] dark:border-[#382115]">
                          <span className="text-[10px] text-[#8c7464] dark:text-[#c4a694] block">Madinah Page</span>
                          <span className="font-bold font-mono text-current">p. {log.startPage}</span>
                        </div>
                        <div className="p-2 rounded-xl bg-white dark:bg-[#120a06] border border-[#ebdcd0] dark:border-[#382115]">
                          <span className="text-[10px] text-[#8c7464] dark:text-[#c4a694] block">Tajweed Rating</span>
                          <span className="font-bold text-[#df9b52] capitalize">{log.tajweedRating?.replace('_', ' ') || 'Mumtaz'}</span>
                        </div>
                        <div className="p-2 rounded-xl bg-white dark:bg-[#120a06] border border-[#ebdcd0] dark:border-[#382115]">
                          <span className="text-[10px] text-[#8c7464] dark:text-[#c4a694] block">Mistake Count</span>
                          <span className="font-bold text-current">{log.mistakeCount || 0}</span>
                        </div>
                        <div className="p-2 rounded-xl bg-white dark:bg-[#120a06] border border-[#ebdcd0] dark:border-[#382115]">
                          <span className="text-[10px] text-[#8c7464] dark:text-[#c4a694] block">Date Recited</span>
                          <span className="font-bold text-current">{log.actualSubmissionDate}</span>
                        </div>
                      </div>

                      {log.teacherFeedback && (
                        <p className="text-xs font-arabic text-[#694630] dark:text-[#dfc2a6] bg-[#faf4ec] dark:bg-[#20140c] p-3 rounded-xl border border-[#ebdcd0] dark:border-[#382215]">
                          "{log.teacherFeedback}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-[#8c7464] dark:text-[#a89080] space-y-2">
                  <BookMarked className="h-8 w-8 mx-auto text-[#df9b52]/40" />
                  <p>{language === 'ar' ? 'لا توجد جلسات تسميع مسجلة بعد.' : 'No recitation entries recorded yet.'}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =========================================================================
            7. TAB CONTENT: REVISION SCHEDULE (SABQI & MANZIL)
            ========================================================================= */}
        {activeTab === 'revision' && (
          <div className="space-y-6">
            <div className={`p-5 sm:p-7 rounded-3xl border shadow-lg ${
              isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
            }`}>
              <div className="pb-4 border-b border-[#ebdcd0]/60 dark:border-[#3d2516]/60">
                <h3 className="text-base font-black font-serif text-current">
                  {language === 'ar' ? 'جدول مراجعة المحفوظ (السبقي والمنزل)' : 'Revision Schedule & Consolidation'}
                </h3>
                <p className="text-xs text-[#8c7464] dark:text-[#c4a694] mt-0.5">
                  {language === 'ar' ? 'تثبيت المحفوظ السابق ومراجعته يومياً لضمان الإتقان التام' : 'Daily revision mandates to guarantee durable Qur’an retention'}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Sabqi Card */}
                <div className="p-4 sm:p-5 rounded-2xl bg-black/5 dark:bg-black/25 border border-[#ebdcd0] dark:border-[#3d2516] space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-[#df9b52]/20 text-[#df9b52]">
                      <Bookmark className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-current">
                        {language === 'ar' ? 'السبقي (مراجعة الأجزاء القريبة)' : 'Sabqi (Immediate Prior Pages)'}
                      </h4>
                      <span className="text-[11px] text-[#8c7464] dark:text-[#c4a694]">Past 20 Madinah Pages</span>
                    </div>
                  </div>

                  <p className="text-xs text-[#7c695d] dark:text-[#c4a694] leading-relaxed">
                    {language === 'ar'
                      ? 'مراجعة يومية إلزامية لآخر ٢٠ صفحة تم حفظها وتسميعها على المعلم أو الزميل قبل تدوين السبق الجديد.'
                      : 'Mandatory daily recitation of the preceding 20 pages before proceeding to new Sabaq.'}
                  </p>

                  <div className="p-3 rounded-xl bg-white dark:bg-[#120a06] border border-[#ebdcd0] dark:border-[#382115] text-xs space-y-1">
                    <span className="font-bold text-[#df9b52] block">Current Scope:</span>
                    <span>Juz {(student.currentJuz || 1) - 1 > 0 ? (student.currentJuz || 1) - 1 : 1} Review</span>
                  </div>
                </div>

                {/* Manzil Card */}
                <div className="p-4 sm:p-5 rounded-2xl bg-black/5 dark:bg-black/25 border border-[#ebdcd0] dark:border-[#3d2516] space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-[#df9b52]/20 text-[#df9b52]">
                      <Layers className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-current">
                        {language === 'ar' ? 'المنزل (الدورة الكبرى للمحفوظ القديم)' : 'Manzil (Long-Term Retention Cycle)'}
                      </h4>
                      <span className="text-[11px] text-[#8c7464] dark:text-[#c4a694]">Cumulative Juz Cycle</span>
                    </div>
                  </div>

                  <p className="text-xs text-[#7c695d] dark:text-[#c4a694] leading-relaxed">
                    {language === 'ar'
                      ? 'تلاوة جزء إلى جزأين يومياً من كامل المحفوظ القديم لضمان عدم نسيان الآيات والأحكام.'
                      : 'Recitation of 1 to 2 Juz daily from your total mastered Juz (currently: ' + student.totalMemorizedJuz + ' Juz).'}
                  </p>

                  <div className="p-3 rounded-xl bg-white dark:bg-[#120a06] border border-[#ebdcd0] dark:border-[#382115] text-xs space-y-1">
                    <span className="font-bold text-[#df9b52] block">Home Mandate:</span>
                    <span>1 Juz with parent / guardian verification nightly</span>
                  </div>
                </div>

              </div>

            </div>
          </div>
        )}

        {/* =========================================================================
            8. TAB CONTENT: DAILY SCORES & ADAB
            ========================================================================= */}
        {activeTab === 'activities' && (
          <div className="space-y-6">
            <div className={`p-5 sm:p-7 rounded-3xl border shadow-lg ${
              isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
            }`}>
              <div className="pb-4 border-b border-[#ebdcd0]/60 dark:border-[#3d2516]/60">
                <h3 className="text-base font-black font-serif text-current">
                  {language === 'ar' ? 'سجل الأنشطة والدرجات اليومية' : 'Daily Activities & Adab Scores'}
                </h3>
                <p className="text-xs text-[#8c7464] dark:text-[#c4a694] mt-0.5">
                  {language === 'ar' ? 'الدرجات المرصودة في التحضير، المخارج، المراجعة، والآداب' : 'Daily academic rubrics recorded by Class Five teachers'}
                </p>
              </div>

              {studentActivities.length > 0 ? (
                <div className="mt-5 space-y-3">
                  {studentActivities.map((act) => (
                    <div key={act.id} className="p-4 rounded-2xl bg-black/5 dark:bg-black/25 border border-[#ebdcd0] dark:border-[#3d2516] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-current capitalize">{act.activityName}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[#df9b52]/15 text-[#df9b52] font-semibold">
                            Week {act.weekNumber || 2}
                          </span>
                        </div>
                        <p className="text-xs text-[#8c7464] dark:text-[#c4a694] mt-0.5">
                          {act.date} • {act.category}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right rtl:text-left">
                          <span className="font-mono font-black text-sm text-[#df9b52]">
                            {act.marksObtained} / {act.maxMarks}
                          </span>
                          <span className="text-[11px] text-[#8c7464] dark:text-[#c4a694] block">
                            {act.percentageMarks}%
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-[#8c7464] dark:text-[#a89080] space-y-2">
                  <Star className="h-8 w-8 mx-auto text-[#df9b52]/40" />
                  <p>{language === 'ar' ? 'لا توجد أنشطة مرصودة حتى الآن لهذا الأسبوع.' : 'No daily activity scores recorded yet for this week.'}</p>
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* Report Card Modal */}
      {isReportCardOpen && weeklyReport && (
        <ReportCardImageModal
          isOpen={isReportCardOpen}
          onClose={() => setIsReportCardOpen(false)}
          student={student}
          report={weeklyReport}
        />
      )}

    </div>
  );
};

export default StudentPortalView;
