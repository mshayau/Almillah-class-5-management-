import React, { useState, useMemo } from 'react';
import { useClass } from '../context/ClassContext';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { ActiveTab, Student } from '../types';
import { getStudentGroupName } from '../data/studentGroups';
import { getCurrentAcademicWeek } from '../data/academicCalendar';
import { motion } from 'motion/react';
import { 
  Users, 
  BookMarked, 
  CheckCircle2, 
  Star, 
  ArrowRight, 
  Activity, 
  Plus, 
  Sparkles, 
  FileText, 
  Award, 
  Calendar, 
  Clock, 
  BookOpen, 
  ChevronRight, 
  ShieldCheck, 
  Flame, 
  ExternalLink,
  RefreshCw,
  AlertCircle,
  User
} from 'lucide-react';
import { AddStudentModal } from './AddStudentModal';
import { BestStudentAwardModal } from './BestStudentAwardModal';

interface DashboardOverviewProps {
  onNavigate: (tab: ActiveTab) => void;
  onOpenQuranLog: (studentId?: string) => void;
  onOpenEvaluation?: (studentId?: string) => void;
  onOpenWeeklyReport?: (studentId?: string) => void;
  onOpenStudentPortal?: (studentId: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({ 
  onNavigate, 
  onOpenQuranLog,
  onOpenEvaluation,
  onOpenWeeklyReport,
  onOpenStudentPortal
}) => {
  const { 
    students, 
    selectedDate, 
    attendance, 
    quranLogs, 
    evaluations, 
    activities,
    weeklyTargets,
    activeSession,
    activeTerm,
    clearAllDemoData
  } = useClass();
  const { language, isRTL, t } = useLanguage();
  const { user } = useAuth();
  const currentAcademicWeek = getCurrentAcademicWeek();

  // Modals state
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [isAwardModalOpen, setIsAwardModalOpen] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearedNotice, setClearedNotice] = useState(false);

  // 1. Dynamic Real Attendance stats for today
  const todayAttendance = attendance.filter(a => a.date === selectedDate);
  const presentCount = todayAttendance.filter(a => a.status === 'present' || a.status === 'late').length;
  const lateCount = todayAttendance.filter(a => a.status === 'late').length;
  const absentCount = todayAttendance.filter(a => a.status === 'absent').length;
  const hasAttendanceRecorded = todayAttendance.length > 0;
  const attendanceRate = hasAttendanceRecorded && students.length > 0
    ? Math.round((presentCount / students.length) * 100)
    : 0;

  // 2. Dynamic Real Qur'an recitations today
  const todayRecitations = quranLogs.filter(q => q.date === selectedDate);
  const recitationStudentIds = new Set(todayRecitations.map(q => q.studentId));

  // 3. Dynamic Real Activities logged today
  const todayActivities = activities.filter(a => a.date === selectedDate);
  const activityStudentIds = new Set(todayActivities.map(a => a.studentId));

  // 4. Dynamic Real Evaluations
  const todayEvaluations = evaluations.filter(e => e.date === selectedDate);

  const handleTriggerClearDemo = () => {
    clearAllDemoData();
    setShowClearConfirm(false);
    setClearedNotice(true);
    setTimeout(() => setClearedNotice(false), 3500);
  };

  return (
    <div className="space-y-5 sm:space-y-6 pb-12">
      
      {/* =========================================================================
          1. SUMMARIZED & PRECISE EXECUTIVE BANNER
          ========================================================================= */}
      <motion.div 
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#df9b52]/40 shadow-xl p-5 sm:p-7 text-white backdrop-blur-xl bg-gradient-to-r from-[#170e08]/95 via-[#26160e]/90 to-[#351d11]/85"
      >
        <div className="relative z-10 max-w-4xl">
          
          {/* Islamic Greeting & Date */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="font-arabic text-[#f7cb8b] text-sm sm:text-base font-bold">
              بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
            </div>
            
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{language === 'ar' ? 'نظام نقي وجديد (بدون بيانات تجريبية)' : 'Fresh System • Zero Demo Data'}</span>
            </div>
          </div>

          {/* Teacher Title & Name */}
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl sm:text-3xl font-black text-white font-serif tracking-tight">
              {language === 'ar' ? 'الشيخ أ. محمد شايعو' : "Ustadh Muhammad Shaya'u"}
            </h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#df9b52]/20 border border-[#df9b52]/40 text-[#f7cb8b] font-bold">
              {language === 'ar' ? 'الصف الخامس (بنين)' : 'Class Five (Boys)'}
            </span>
          </div>

          {/* Concise Supporting Description */}
          <p className="mt-1.5 text-xs sm:text-sm text-[#e5d5c5] leading-relaxed font-sans">
            {language === 'ar'
              ? `ملخص المتابعة اليومية لتاريخ ${selectedDate} • الفصل الدراسي الأول • الأسبوع ${currentAcademicWeek.weekNumber}`
              : `Daily management summary for ${selectedDate} • ${activeSession?.name || '2026/2027'} • Term 1 • Week ${currentAcademicWeek.weekNumber}`}
          </p>

          {/* Key Metric Highlights */}
          <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3 text-xs pt-3 border-t border-[#df9b52]/20">
            <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#140c08]/70 border border-[#df9b52]/30 text-[#f5eee8]">
              <Users className="w-3.5 h-3.5 text-[#df9b52]" />
              <span className="font-bold">{students.length} {language === 'ar' ? 'طالباً مسجلاً' : 'Registered Students'}</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#140c08]/70 border border-[#df9b52]/30 text-[#f5eee8]">
              <Calendar className="w-3.5 h-3.5 text-[#f7cb8b]" />
              <span className="font-semibold">{language === 'ar' ? '٣ حِلقات قرآنية' : '3 Quran Halaqahs'}</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#140c08]/70 border border-[#df9b52]/30 text-[#f5eee8]">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-semibold">{selectedDate}</span>
            </div>

            {/* Clear Demo Data Confirmation trigger */}
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="ml-auto rtl:ml-0 rtl:mr-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[#f7cb8b] border border-white/20 text-[11px] font-bold transition cursor-pointer active:scale-95"
            >
              <RefreshCw className="w-3 h-3 text-[#df9b52]" />
              <span>{language === 'ar' ? 'تصفير البيانات' : 'Reset to Fresh'}</span>
            </button>
          </div>

        </div>
      </motion.div>

      {/* Clear Notice Banner */}
      {clearedNotice && (
        <motion.div 
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{language === 'ar' ? 'تم مسح كافة البيانات التجريبية بنجاح! النظام الآن نقي وجاهز للإدخال.' : 'All demo data cleared successfully! The system is now pristine and ready for fresh entries.'}</span>
          </div>
          <button onClick={() => setClearedNotice(false)} className="text-xs text-white underline cursor-pointer">OK</button>
        </motion.div>
      )}

      {/* Clear Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#1e140d] border border-[#df9b52]/50 p-6 rounded-2xl max-w-md w-full shadow-2xl text-white space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#df9b52]/20 text-[#df9b52]">
                <RefreshCw className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-bold text-sm sm:text-base">
                  {language === 'ar' ? 'تأكيد تصفير البيانات' : 'Confirm Fresh Reset'}
                </h3>
                <p className="text-xs text-[#a89282]">
                  {language === 'ar' ? 'مسح سجلات الحضور والتسميع والأنشطة' : 'Wipe all temporary logs and start fresh'}
                </p>
              </div>
            </div>
            <p className="text-xs text-[#d1c2b4] leading-relaxed">
              {language === 'ar'
                ? 'سيتم مسح أي سجلات حضور أو تسميع أو تقييمات تجريبية سابقة مع الاحتفاظ بقائمة الـ ٢٠ طالباً المسجلين في الصف الخامس.'
                : 'This will reset all attendance, Qur\'an recitations, and activity logs to zero, keeping your official 20 registered Class Five students pristine.'}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#c4b3a4] hover:bg-white/5 border border-white/10 cursor-pointer"
              >
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleTriggerClearDemo}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#df9b52] hover:bg-[#c9873d] text-[#18110c] cursor-pointer shadow-md"
              >
                {language === 'ar' ? 'نعم، تصفير الآن' : 'Yes, Reset to Fresh'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          2. FOUR PRECISE & DYNAMIC METRIC CARDS (REAL-TIME COUNTS)
          ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Card 1: Attendance */}
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.05 }}
          onClick={() => onNavigate('attendance')}
          className="group p-3.5 sm:p-5 rounded-2xl bg-gradient-to-b from-[#1f130c]/95 to-[#160d08]/90 border border-[#df9b52]/30 hover:border-[#df9b52] shadow-xl hover:shadow-[0_8px_30px_rgba(223,155,82,0.2)] transition-all cursor-pointer backdrop-blur-md"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] sm:text-xs font-bold text-[#c4b3a4] uppercase tracking-wider truncate">
              {language === 'ar' ? 'حضور اليوم' : 'Attendance Today'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#df9b52]/20 border border-[#df9b52]/40 text-[#df9b52] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-white font-serif tracking-tight">
              {presentCount}
            </span>
            <span className="text-xs text-[#a89282] font-semibold">
              / {students.length}
            </span>
            {hasAttendanceRecorded && (
              <span className="ml-auto rtl:ml-0 rtl:mr-auto text-[10px] sm:text-xs font-black text-[#f7cb8b] bg-[#df9b52]/20 border border-[#df9b52]/40 px-2 py-0.5 rounded-full">
                {attendanceRate}%
              </span>
            )}
          </div>

          <div className="mt-2.5 text-[11px] font-bold">
            {hasAttendanceRecorded ? (
              <span className="text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>{presentCount} {language === 'ar' ? 'حاضر' : 'Present'}, {absentCount} {language === 'ar' ? 'غائب' : 'Absent'}</span>
              </span>
            ) : (
              <span className="text-[#df9b52] hover:underline flex items-center gap-1">
                <span>{language === 'ar' ? 'اضغط لرصد الحضور ←' : 'Click to take roll call →'}</span>
              </span>
            )}
          </div>
        </motion.div>

        {/* Card 2: Qur'an Recitation */}
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          onClick={() => onOpenQuranLog()}
          className="group p-3.5 sm:p-5 rounded-2xl bg-gradient-to-b from-[#1f130c]/95 to-[#160d08]/90 border border-[#df9b52]/30 hover:border-[#df9b52] shadow-xl hover:shadow-[0_8px_30px_rgba(223,155,82,0.2)] transition-all cursor-pointer backdrop-blur-md"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] sm:text-xs font-bold text-[#c4b3a4] uppercase tracking-wider truncate">
              {language === 'ar' ? 'تسميع القرآن' : 'Recitations Today'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#df9b52]/20 border border-[#df9b52]/40 text-[#df9b52] flex items-center justify-center shrink-0">
              <BookMarked className="w-4 h-4" />
            </div>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-white font-serif tracking-tight">
              {todayRecitations.length}
            </span>
            <span className="text-xs text-[#a89282] font-semibold">
              {language === 'ar' ? 'تسميعاً مسجلاً' : 'Recorded'}
            </span>
          </div>

          <div className="mt-2.5 text-[11px] font-bold">
            {todayRecitations.length > 0 ? (
              <span className="text-[#f7cb8b] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#df9b52]" />
                <span>{recitationStudentIds.size} {language === 'ar' ? 'طلاب أتموا التسميع' : 'Students Completed'}</span>
              </span>
            ) : (
              <span className="text-[#df9b52] hover:underline flex items-center gap-1">
                <span>{language === 'ar' ? 'تدوين تسميع جديد ←' : 'Log first recitation →'}</span>
              </span>
            )}
          </div>
        </motion.div>

        {/* Card 3: Daily Activities */}
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.15 }}
          onClick={() => onNavigate('activities')}
          className="group p-3.5 sm:p-5 rounded-2xl bg-gradient-to-b from-[#1f130c]/95 to-[#160d08]/90 border border-[#df9b52]/30 hover:border-[#df9b52] shadow-xl hover:shadow-[0_8px_30px_rgba(223,155,82,0.2)] transition-all cursor-pointer backdrop-blur-md"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] sm:text-xs font-bold text-[#c4b3a4] uppercase tracking-wider truncate">
              {language === 'ar' ? 'الأنشطة والدرجات' : 'Daily Activities'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#df9b52]/20 border border-[#df9b52]/40 text-[#df9b52] flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-white font-serif tracking-tight">
              {todayActivities.length}
            </span>
            <span className="text-xs text-[#a89282] font-semibold">
              {language === 'ar' ? 'نشاطاً' : 'Entries'}
            </span>
          </div>

          <div className="mt-2.5 text-[11px] font-bold">
            {todayActivities.length > 0 ? (
              <span className="text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>{activityStudentIds.size} {language === 'ar' ? 'طلاب تم تقييمهم' : 'Students Scored'}</span>
              </span>
            ) : (
              <span className="text-[#df9b52] hover:underline flex items-center gap-1">
                <span>{language === 'ar' ? 'إدخال درجات الأنشطة ←' : 'Enter activity scores →'}</span>
              </span>
            )}
          </div>
        </motion.div>

        {/* Card 4: Academic Week & Reports */}
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2 }}
          onClick={() => onNavigate('weekly_reports')}
          className="group p-3.5 sm:p-5 rounded-2xl bg-gradient-to-b from-[#1f130c]/95 to-[#160d08]/90 border border-[#df9b52]/30 hover:border-[#df9b52] shadow-xl hover:shadow-[0_8px_30px_rgba(223,155,82,0.2)] transition-all cursor-pointer backdrop-blur-md"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] sm:text-xs font-bold text-[#c4b3a4] uppercase tracking-wider truncate">
              {language === 'ar' ? 'التقارير الأسبوعية' : 'Performance Reports'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#df9b52]/20 border border-[#df9b52]/40 text-[#df9b52] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-white font-serif tracking-tight">
              9:16
            </span>
            <span className="text-xs text-[#a89282] font-semibold">
              Word / Cards
            </span>
          </div>

          <div className="mt-2.5 text-[11px] font-bold text-[#f7cb8b] flex items-center gap-1">
            <Award className="w-3 h-3 text-[#df9b52]" />
            <span>{language === 'ar' ? 'بطاقات أداء وتقييم أسبوعية' : '9:16 Cards Ready to Export'}</span>
          </div>
        </motion.div>

      </div>

      {/* =========================================================================
          3. CLEAN QUICK ACTIONS BAR
          ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#19100a] border border-[#df9b52]/30 shadow-xl">
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#df9b52]" />
            <h3 className="text-xs sm:text-sm font-black text-[#faedd9] uppercase tracking-wider">
              {language === 'ar' ? 'إجراءات إدارة الصف السريعة' : 'Class Five Quick Actions'}
            </h3>
          </div>
          <span className="text-[11px] text-[#a89282]">
            {language === 'ar' ? 'رصد فوري متصل' : 'Real-Time Recording'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          
          {/* Action 1: Mark Attendance */}
          <button
            id="dash-action-mark-attendance"
            type="button"
            onClick={() => onNavigate('attendance')}
            className="group min-h-[42px] p-2.5 sm:p-3 rounded-xl bg-gradient-to-r from-[#df9b52] to-[#c88642] text-[#18110c] font-black text-xs transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-2 justify-center cursor-pointer shadow-md"
          >
            <CheckCircle2 className="w-4 h-4 text-[#18110c] shrink-0" />
            <span className="truncate">{language === 'ar' ? 'تسجيل الحضور' : 'Take Attendance'}</span>
          </button>

          {/* Action 2: Daily Activities Scores */}
          <button
            id="dash-action-activities"
            type="button"
            onClick={() => onNavigate('activities')}
            className="group min-h-[42px] p-2.5 sm:p-3 rounded-xl bg-[#26160e] hover:bg-[#382115] text-[#f7cb8b] border border-[#df9b52]/40 font-black text-xs transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-2 justify-center cursor-pointer shadow-md"
          >
            <Activity className="w-4 h-4 text-[#df9b52] shrink-0" />
            <span className="truncate">{language === 'ar' ? 'سجل الأنشطة والدرجات' : 'Daily Activities'}</span>
          </button>

          {/* Action 3: Log Qur'an Recitation */}
          <button
            id="dash-action-log-quran"
            type="button"
            onClick={() => onOpenQuranLog()}
            className="group min-h-[42px] p-2.5 sm:p-3 rounded-xl bg-[#26160e] hover:bg-[#382115] text-[#f7cb8b] border border-[#df9b52]/40 font-black text-xs transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-2 justify-center cursor-pointer shadow-md"
          >
            <BookMarked className="w-4 h-4 text-[#df9b52] shrink-0" />
            <span className="truncate">{language === 'ar' ? 'تدوين التسميع' : 'Record Recitation'}</span>
          </button>

          {/* Action 4: Weekly Reports */}
          <button
            id="dash-action-weekly-reports"
            type="button"
            onClick={() => onOpenWeeklyReport ? onOpenWeeklyReport() : onNavigate('weekly_reports')}
            className="group min-h-[42px] p-2.5 sm:p-3 rounded-xl bg-[#26160e] hover:bg-[#382115] text-[#f7cb8b] border border-[#df9b52]/40 font-black text-xs transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-2 justify-center cursor-pointer shadow-md"
          >
            <FileText className="w-4 h-4 text-[#df9b52] shrink-0" />
            <span className="truncate">{language === 'ar' ? 'تقارير الأداء' : 'Weekly Reports'}</span>
          </button>

        </div>
      </div>

      {/* =========================================================================
          4. COMPACT & PRECISE CLASS FIVE ROSTER (20 STUDENTS QUICK VIEW)
          ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#19100a] border border-[#df9b52]/30 shadow-xl space-y-4">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#352014] pb-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-[#faedd9] font-serif flex items-center gap-2">
              <Users className="w-4 h-4 text-[#df9b52]" />
              <span>{language === 'ar' ? 'قائمة طلاب الصف الخامس (٢٠ طالباً)' : 'Class Five Students Directory (20 Students)'}</span>
            </h3>
            <p className="text-xs text-[#a89282] mt-0.5">
              {language === 'ar' ? 'الحلقات: خليل الحصري، صديق المنشاوي، عبد الباسط عبد الصمد' : 'Halaqahs: Al-Hussary, Al-Minshawy, Abdul-Basit'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="text-xs font-bold text-[#df9b52] hover:text-[#f7cb8b] flex items-center gap-1 cursor-pointer"
            >
              <span>{language === 'ar' ? 'عرض السجل الكامل' : 'Open Full Records'}</span>
              <ChevronRight className={`w-3.5 h-3.5 ${isRTL ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {/* Compact Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left rtl:text-right text-xs">
            <thead>
              <tr className="border-b border-[#352014] text-[#a89282] text-[11px] uppercase tracking-wider font-bold">
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-3">{language === 'ar' ? 'اسم الطالب' : 'Student Name'}</th>
                <th className="py-2.5 px-3">{language === 'ar' ? 'الحلقة' : 'Halaqah Group'}</th>
                <th className="py-2.5 px-3 text-center">{language === 'ar' ? 'الجزء الحالي' : 'Current Juz'}</th>
                <th className="py-2.5 px-3 text-right rtl:text-left">{language === 'ar' ? 'إجراء سريع' : 'Quick Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a170d]">
              {students.slice(0, 10).map((st) => (
                <tr key={st.id} className="hover:bg-[#23150d]/80 transition">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#a89282] text-center">
                    {st.rollNumber}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-[#faedd9]">{st.fullName}</div>
                    <div className="text-[11px] text-[#df9b52] font-arabic">{st.arabicName}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[#c4b3a4]">
                    <span className="px-2 py-0.5 rounded-full bg-[#2a170d] border border-[#3b2518] text-[11px] font-medium">
                      {getStudentGroupName(st.group, language)}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-[#faedd9]">
                    Juz {st.currentJuz || 1}
                  </td>
                  <td className="py-2.5 px-3 text-right rtl:text-left">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenQuranLog(st.id)}
                        className="px-2 py-1 rounded-lg bg-[#2e1c12] hover:bg-[#df9b52] text-[#f7cb8b] hover:text-[#18110c] text-[11px] font-bold transition cursor-pointer"
                        title={language === 'ar' ? 'تدوين تسميع' : 'Log Recitation'}
                      >
                        {language === 'ar' ? 'تسميع' : 'Recite'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenWeeklyReport ? onOpenWeeklyReport(st.id) : onNavigate('weekly_reports')}
                        className="p-1.5 rounded-lg bg-[#2e1c12] hover:bg-[#df9b52] text-[#f7cb8b] hover:text-[#18110c] text-[11px] transition cursor-pointer"
                        title={language === 'ar' ? 'بطاقة التقرير' : 'Report Card'}
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                      {onOpenStudentPortal && (
                        <button
                          type="button"
                          onClick={() => onOpenStudentPortal(st.id)}
                          className="p-1.5 rounded-lg bg-[#2e1c12] hover:bg-[#df9b52] text-[#f7cb8b] hover:text-[#18110c] text-[11px] transition cursor-pointer"
                          title={language === 'ar' ? 'عرض بوابة الطالب' : 'View Student Portal'}
                        >
                          <User className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {students.length > 10 && (
          <div className="pt-2 flex items-center justify-between text-xs text-[#a89282] border-t border-[#352014]">
            <span>
              {language === 'ar' 
                ? `عرض أول ١٠ طلاب من أصل ${students.length}` 
                : `Showing first 10 of ${students.length} students`}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="font-bold text-[#df9b52] hover:underline cursor-pointer"
            >
              {language === 'ar' ? 'عرض السجل كاملاً ←' : 'View full roster (20 students) →'}
            </button>
          </div>
        )}

      </div>

      {/* Add Student Modal */}
      <AddStudentModal
        isOpen={isAddStudentOpen}
        onClose={() => setIsAddStudentOpen(false)}
      />

      {/* Best Student Award Modal */}
      <BestStudentAwardModal
        isOpen={isAwardModalOpen}
        onClose={() => setIsAwardModalOpen(false)}
      />

    </div>
  );
};

export default DashboardOverview;
