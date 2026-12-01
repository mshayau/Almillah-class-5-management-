import React from 'react';
import { ArrowLeft, ArrowRight, Home, ChevronRight, ChevronLeft, Sparkles, RefreshCw, Layers } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ActiveTab } from '../types';

interface BreadcrumbItem {
  id?: string;
  labelEn: string;
  labelAr: string;
  onClick?: () => void;
  isCurrent?: boolean;
}

interface NavigationBackBarProps {
  currentTab: ActiveTab;
  previousTab?: ActiveTab | null;
  subSection?: string | null;
  onBack: () => void;
  onGoHome: () => void;
  onNavigateTab?: (tab: ActiveTab) => void;
  onClearDemoData?: () => void;
}

const TAB_METADATA: Record<ActiveTab, { nameEn: string; nameAr: string }> = {
  overview: { nameEn: 'Dashboard Overview', nameAr: 'لوحة التحكم العامة' },
  students: { nameEn: 'Students & Activities', nameAr: 'سجل الطلاب والأنشطة' },
  quran: { nameEn: 'Qur’an Tracker & Memorization', nameAr: 'متابعة حفظ وتلاوة القرآن' },
  attendance: { nameEn: 'Daily Attendance Roll Call', nameAr: 'رصد الحضور والغياب اليومي' },
  evaluations: { nameEn: 'Daily Adab & Participation', nameAr: 'تقييم الآداب والمشاركة اليومية' },
  activities: { nameEn: 'Daily Activities Tracker', nameAr: 'سجل الأنشطة والدرجات اليومية' },
  weekly_reports: { nameEn: 'Weekly Performance Reports', nameAr: 'تقارير الأداء الأسبوعية' },
  calendar: { nameEn: 'Academic Calendar & Terms', nameAr: 'التقويم الأكاديمي والفصول' },
  announcements: { nameEn: 'Announcements & Notices', nameAr: 'الإعلانات والتعاميم المدرسية' }
};

export const NavigationBackBar: React.FC<NavigationBackBarProps> = ({
  currentTab,
  previousTab,
  subSection,
  onBack,
  onGoHome,
  onNavigateTab,
  onClearDemoData
}) => {
  const { language, isRTL } = useLanguage();

  const currentMeta = TAB_METADATA[currentTab] || { nameEn: 'Section', nameAr: 'القسم' };
  const prevMeta = previousTab ? TAB_METADATA[previousTab] : { nameEn: 'Dashboard', nameAr: 'لوحة التحكم' };

  const currentTitle = language === 'ar' ? currentMeta.nameAr : currentMeta.nameEn;
  const prevTitle = language === 'ar' ? prevMeta.nameAr : prevMeta.nameEn;

  // Don't show back button only when already on overview without sub-sections,
  // but still show the breadcrumb and fresh state badge!
  const canGoBack = currentTab !== 'overview' || !!subSection;

  return (
    <nav 
      aria-label="Section Navigation Back Bar"
      className="mb-4 sm:mb-6 rounded-2xl bg-white/80 dark:bg-[#19100a]/90 backdrop-blur-md border border-[#ebdcd0] dark:border-[#3d2516] shadow-sm px-3.5 sm:px-5 py-2.5 sm:py-3 transition-colors duration-200"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        
        {/* Left Side: Back Button & Breadcrumbs */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
          
          {/* Prominent Back Button */}
          {canGoBack && (
            <button
              type="button"
              onClick={onBack}
              title={language === 'ar' ? `العودة إلى ${prevTitle}` : `Go back to ${prevTitle}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#854d2b]/10 dark:bg-[#df9b52]/15 text-[#854d2b] dark:text-[#f7cb8b] hover:bg-[#854d2b]/20 dark:hover:bg-[#df9b52]/25 font-bold text-xs sm:text-[13px] transition cursor-pointer border border-[#854d2b]/20 dark:border-[#df9b52]/30 active:scale-95 group shrink-0 min-h-[34px]"
            >
              {isRTL ? (
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              ) : (
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              )}
              <span>{language === 'ar' ? `الرجوع إلى ${prevTitle}` : `Back to ${prevTitle}`}</span>
            </button>
          )}

          {/* Home / Dashboard Quick Link (if not on overview) */}
          {currentTab !== 'overview' && (
            <button
              type="button"
              onClick={onGoHome}
              title={language === 'ar' ? 'الرئيسية' : 'Go to Dashboard'}
              className="p-1.5 rounded-lg text-[#8c7464] dark:text-[#c4a694] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#854d2b] dark:hover:text-[#df9b52] transition cursor-pointer shrink-0"
            >
              <Home className="h-4 w-4" />
            </button>
          )}

          {/* Breadcrumb Trail */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#8c7464] dark:text-[#a89080] overflow-hidden whitespace-nowrap">
            <button
              type="button"
              onClick={onGoHome}
              className="hover:text-[#854d2b] dark:hover:text-[#df9b52] transition cursor-pointer font-medium"
            >
              {language === 'ar' ? 'الرئيسية' : 'Dashboard'}
            </button>

            {currentTab !== 'overview' && (
              <>
                {isRTL ? (
                  <ChevronLeft className="h-3.5 w-3.5 text-[#b09684] shrink-0" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-[#b09684] shrink-0" />
                )}
                
                <span 
                  className={`font-semibold ${!subSection ? 'text-[#1b110b] dark:text-[#faedd9] font-bold' : 'hover:text-[#854d2b] dark:hover:text-[#df9b52] cursor-pointer'}`}
                  onClick={() => {
                    if (subSection && onNavigateTab) {
                      onNavigateTab(currentTab);
                    }
                  }}
                >
                  {currentTitle}
                </span>
              </>
            )}

            {subSection && (
              <>
                {isRTL ? (
                  <ChevronLeft className="h-3.5 w-3.5 text-[#b09684] shrink-0" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-[#b09684] shrink-0" />
                )}
                <span className="font-bold text-[#854d2b] dark:text-[#df9b52] capitalize">
                  {subSection === 'activities' 
                    ? (language === 'ar' ? 'سجل الأنشطة والدرجات' : 'Daily Activities') 
                    : subSection}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Side: Fresh Status Indicator & Quick Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-auto rtl:ml-0 rtl:mr-auto">
          {/* Active Academic Session Badge */}
          <div className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f5ede3] dark:bg-[#251710] text-[#70482b] dark:text-[#e4be95] text-[11px] font-semibold border border-[#e2d0bf] dark:border-[#42291b]">
            <Layers className="h-3 w-3 text-[#df9b52]" />
            <span>{language === 'ar' ? 'الفصل ١ • الأسبوع ٢' : 'Term 1 • Week 2'}</span>
          </div>

          {/* Fresh System Badge */}
          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-200 dark:border-emerald-800/60">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>{language === 'ar' ? 'بيانات نقية وجديدة' : 'Fresh Clean System'}</span>
          </div>

          {/* Quick Clear / Reset Demo Data Button */}
          {onClearDemoData && (
            <button
              type="button"
              onClick={onClearDemoData}
              title={language === 'ar' ? 'مسح بيانات العرض وبدء سجل جديد' : 'Clear all demo data & start fresh'}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#8c7464] dark:text-[#c4a694] hover:text-[#854d2b] dark:hover:text-[#df9b52] hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer border border-[#ebdcd0] dark:border-[#3d2516]"
            >
              <RefreshCw className="h-3 w-3" />
              <span className="hidden lg:inline">{language === 'ar' ? 'تصفير البيانات' : 'Fresh Reset'}</span>
            </button>
          )}
        </div>

      </div>
    </nav>
  );
};
