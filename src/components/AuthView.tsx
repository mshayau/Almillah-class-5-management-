import React, { useState } from 'react';
import { useAuth, AUTHORIZED_EMAIL, AUTHORIZED_PASSWORD } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { 
  User, 
  Lock, 
  Eye, 
  EyeOff, 
  GraduationCap, 
  Users, 
  LogIn, 
  ArrowLeft, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Globe, 
  Sparkles,
  HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ACADEMY_LOGO_URL, ACADEMY_LOGO_FALLBACK } from './AcademyLogo';
import { ThemeToggle } from './ThemeToggle';
import { INITIAL_STUDENTS } from '../data/initialData';
import { DEFAULT_STUDENT_PASSWORD } from '../data/studentCredentials';

interface AuthViewProps {
  onEnterDashboard: () => void;
  onReturnToHomepage: () => void;
}

type AuthRole = 'student' | 'teacher';

export const AuthView: React.FC<AuthViewProps> = ({
  onEnterDashboard,
  onReturnToHomepage
}) => {
  const { login, loginAsStudent } = useAuth();
  const { language, toggleLanguage, isRTL } = useLanguage();
  const { isDark } = useTheme();

  // Role selector: 'student' or 'teacher' (defaults to 'student' matching reference image)
  const [activeRole, setActiveRole] = useState<AuthRole>('student');
  const [identifier, setIdentifier] = useState('std-001');
  const [password, setPassword] = useState(DEFAULT_STUDENT_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Modals for secondary actions
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isSignUpModalOpen, setIsSignUpModalOpen] = useState(false);
  const [isForgotPasswordModalOpen, setIsForgotPasswordModalOpen] = useState(false);

  // Handle Role Switch
  const handleRoleChange = (role: AuthRole) => {
    setActiveRole(role);
    setErrorMessage(null);
    if (role === 'student') {
      setIdentifier('std-001');
      setPassword(DEFAULT_STUDENT_PASSWORD);
    } else {
      setIdentifier(AUTHORIZED_EMAIL);
      setPassword(AUTHORIZED_PASSWORD);
    }
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isSuccess) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await login(identifier, password, activeRole);
      if (res.success) {
        setIsSuccess(true);
        setTimeout(() => {
          onEnterDashboard();
        }, 500);
      } else {
        setIsLoading(false);
        setErrorMessage(
          res.error || (language === 'ar'
            ? 'بيانات الاعتماد غير متطابقة. يرجى مراجعة المعرف أو كلمة المرور.'
            : 'Invalid credentials. Please verify your ID or password.')
        );
      }
    } catch (err: unknown) {
      const error = err as { message?: string };
      setIsLoading(false);
      setErrorMessage(error.message || 'Authentication error.');
    }
  };

  // 1-Click quick account selector for testing
  const handleQuickSelectStudent = (stdId: string) => {
    setActiveRole('student');
    setIdentifier(stdId);
    setPassword(DEFAULT_STUDENT_PASSWORD);
    setIsAccountModalOpen(false);
    setErrorMessage(null);
  };

  const handleQuickSelectTeacher = (email: string, pass: string) => {
    setActiveRole('teacher');
    setIdentifier(email);
    setPassword(pass);
    setIsAccountModalOpen(false);
    setErrorMessage(null);
  };

  return (
    <div 
      dir={isRTL ? 'rtl' : 'ltr'}
      className={`min-h-screen w-full flex flex-col justify-between transition-colors duration-200 select-none ${
        isDark ? 'bg-[#140c07] text-[#faedd9]' : 'bg-[#F8F3EB] text-[#1b110b]'
      } ${language === 'ar' ? 'font-arabic' : 'font-sans'}`}
    >
      {/* =========================================================================
          TOP CANVAS BAR (Discreet Navigation & Accessibility Outside The Card)
          ========================================================================= */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 flex items-center justify-between z-20">
        <button
          type="button"
          onClick={onReturnToHomepage}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
            isDark 
              ? 'bg-[#22150e]/80 hover:bg-[#341e13] border-[#442817] text-[#faedd9]' 
              : 'bg-white/80 hover:bg-white border-[#DFD1C1] text-[#422416] shadow-xs'
          }`}
        >
          {isRTL ? <ArrowRight className="h-3.5 w-3.5 text-[#E4AD59]" /> : <ArrowLeft className="h-3.5 w-3.5 text-[#E4AD59]" />}
          <span>{language === 'ar' ? 'الرجوع للرئيسية' : 'Return to Homepage'}</span>
        </button>

        <div className="flex items-center gap-2">
          <ThemeToggle variant="pill" showLabel={false} />
          
          <button
            type="button"
            onClick={toggleLanguage}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
              isDark 
                ? 'bg-[#22150e]/80 hover:bg-[#331f14] border-[#442817] text-[#faedd9]' 
                : 'bg-white/80 hover:bg-white border-[#DFD1C1] text-[#422416] shadow-xs'
            }`}
          >
            <Globe className="h-3.5 w-3.5 text-[#E4AD59]" />
            <span className="text-[11px] font-bold">
              {language === 'en' ? 'العربية' : 'English'}
            </span>
          </button>
        </div>
      </header>

      {/* =========================================================================
          MAIN AUTHENTICATION CONTAINER (CENTERED CARD MATCHING REFERENCE IMAGE)
          ========================================================================= */}
      <main className="flex-1 flex items-center justify-center p-3 sm:p-6 lg:p-8">
        <div 
          className="w-full max-w-[1020px] bg-[#FFFDF9] rounded-[28px] sm:rounded-[36px] shadow-[0_25px_65px_-15px_rgba(66,36,22,0.18)] relative overflow-hidden flex flex-col md:flex-row transition-all border border-[#EFE4D6]/60"
          style={{ minHeight: '580px' }}
        >

          {/* ---------------------------------------------------------------------
              LEFT WELCOME PANEL (EXACTLY MATCHING REFERENCE IMAGE)
              --------------------------------------------------------------------- */}
          <div className="relative md:w-[53%] shrink-0 text-white flex flex-col justify-between p-7 sm:p-10 lg:p-12 overflow-hidden bg-[#3E2012]">
            
            {/* Background Decorative SVG Shapes (Curve, Spheres & Accents) */}
            <svg 
              className="absolute inset-0 w-full h-full pointer-events-none hidden md:block" 
              viewBox="0 0 540 600" 
              preserveAspectRatio="none"
            >
              <defs>
                {/* Large Gold Sphere Gradient */}
                <radialGradient id="leftGoldSphereGrad" cx="30%" cy="28%" r="72%">
                  <stop offset="0%" stopColor="#F7CD88" />
                  <stop offset="35%" stopColor="#E4AD59" />
                  <stop offset="70%" stopColor="#C28135" />
                  <stop offset="100%" stopColor="#874E18" />
                </radialGradient>
              </defs>

              {/* Convex Bulge extending into the right panel */}
              <path
                d="M 0 0 
                   L 460 0 
                   C 475 90, 545 170, 540 260 
                   C 535 340, 480 440, 360 520 
                   C 310 555, 250 585, 190 600 
                   L 0 600 
                   Z"
                fill="#3E2012"
              />
            </svg>

            {/* Large Gold Gradient Sphere (Centered near lower-middle boundary) */}
            <div 
              className="absolute pointer-events-none rounded-full shadow-2xl transition-transform duration-700"
              style={{
                width: '240px',
                height: '240px',
                left: '42%',
                bottom: '-25px',
                background: 'radial-gradient(circle at 32% 28%, #F7CD88 0%, #E4AD59 35%, #C28135 70%, #7E4612 100%)',
                boxShadow: '0 15px 35px rgba(0,0,0,0.3)',
                zIndex: 1
              }}
            />

            {/* Darker Chocolate Brown Circle (Partially cropped at bottom-left) */}
            <div 
              className="absolute pointer-events-none rounded-full"
              style={{
                width: '230px',
                height: '230px',
                left: '-40px',
                bottom: '-45px',
                backgroundColor: '#542B17',
                zIndex: 2
              }}
            />

            {/* Top Branding Area */}
            <div className="relative z-10 flex items-center gap-3.5">
              {/* Circular Emblem with Double Gold Ring Border */}
              <div className="w-12 h-12 rounded-full bg-white p-0.5 ring-2 ring-[#E4AD59] border-2 border-[#E4AD59]/50 shadow-md flex items-center justify-center shrink-0">
                <img 
                  src={ACADEMY_LOGO_URL} 
                  alt="Al-Millah Emblem" 
                  crossOrigin="anonymous"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = ACADEMY_LOGO_FALLBACK; }}
                  className="w-full h-full object-cover rounded-full"
                />
              </div>

              <div>
                <span className="font-serif font-black text-sm sm:text-base tracking-wider text-white block uppercase leading-tight">
                  AL-MILLAH ACADEMY
                </span>
                <span className="text-[11px] sm:text-xs text-[#E8DDD4] font-sans font-medium block leading-tight">
                  Class Management System
                </span>
              </div>
            </div>

            {/* Main Welcome Message Block */}
            <div className="relative z-10 my-8 sm:my-12">
              <h1 className="font-serif font-black text-3xl sm:text-4xl lg:text-[46px] tracking-tight text-white leading-none">
                WELCOME
              </h1>

              <h2 className="font-serif font-black text-lg sm:text-xl lg:text-[23px] tracking-wide text-[#F8F2EC] mt-1.5 leading-tight uppercase">
                AL-MILLAH ACADEMY
              </h2>

              {/* Short Elegant Gold Horizontal Line */}
              <div className="w-14 h-1 bg-[#E4AD59] rounded-full my-4 sm:my-5" />

              {/* Welcome Description */}
              <p className="text-xs sm:text-[13px] text-[#DDD0C4] leading-relaxed max-w-[340px] font-sans font-normal">
                {language === 'ar'
                  ? 'يسرنا تواجدك معنا. سجّل دخولك لإدارة صفوفك وطلابك وأنشطتك الأكاديمية وحِلقات التسميع.'
                  : 'We are glad to have you here. Access your account to manage your classes, students and academic activities.'}
              </p>
            </div>

            {/* Bottom Spacer to ensure visual balance with background circles */}
            <div className="relative z-10 h-6" />

          </div>


          {/* ---------------------------------------------------------------------
              RIGHT LOGIN PANEL (EXACTLY MATCHING REFERENCE IMAGE)
              --------------------------------------------------------------------- */}
          <div className="relative md:w-[47%] flex-1 bg-[#FFFDF9] flex flex-col justify-center p-7 sm:p-10 lg:p-12 overflow-hidden">
            
            {/* Small Gold Decorative Arc (Cropped at bottom-right corner) */}
            <div 
              className="absolute pointer-events-none rounded-full"
              style={{
                width: '105px',
                height: '105px',
                right: '-32px',
                bottom: '-32px',
                background: 'radial-gradient(circle at 35% 30%, #F5C478 0%, #E4AD59 50%, #9C5C20 100%)',
                zIndex: 0
              }}
            />

            <div className="relative z-10 w-full max-w-sm mx-auto">
              
              {/* Role Selector Pill */}
              <div className="bg-[#F0E7DB] p-1 rounded-2xl flex items-center justify-between gap-1 w-full max-w-[340px]">
                
                {/* Student Login Option */}
                <button
                  type="button"
                  onClick={() => handleRoleChange('student')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[38px] ${
                    activeRole === 'student'
                      ? 'bg-[#422416] text-white shadow-sm'
                      : 'bg-transparent text-[#422416] hover:bg-black/5'
                  }`}
                >
                  <GraduationCap className={`h-4 w-4 ${activeRole === 'student' ? 'text-white' : 'text-[#422416]'}`} />
                  <span>{language === 'ar' ? 'دخول الطالب' : 'Student Login'}</span>
                </button>

                {/* Teacher Login Option */}
                <button
                  type="button"
                  onClick={() => handleRoleChange('teacher')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[38px] ${
                    activeRole === 'teacher'
                      ? 'bg-[#422416] text-white shadow-sm'
                      : 'bg-transparent text-[#422416] hover:bg-black/5'
                  }`}
                >
                  <Users className={`h-4 w-4 ${activeRole === 'teacher' ? 'text-white' : 'text-[#422416]'}`} />
                  <span>{language === 'ar' ? 'دخول المعلم' : 'Teacher Login'}</span>
                </button>

              </div>

              {/* Title & Subtitle */}
              <div className="mt-6 mb-5">
                <h2 className="font-serif font-black text-3xl sm:text-[34px] text-[#422416] tracking-tight leading-none">
                  {language === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                </h2>
                <p className="text-xs text-[#78695E] font-medium mt-1.5">
                  {activeRole === 'student'
                    ? (language === 'ar' ? 'الوصول إلى حساب الطالب الأكاديمي' : 'Access your student account')
                    : (language === 'ar' ? 'الوصول إلى حساب المعلم والإدارة' : 'Access your teacher account')}
                </p>
              </div>

              {/* Error Message Banner */}
              {errorMessage && (
                <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 text-xs flex items-center gap-2 font-medium">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  <span className="flex-1">{errorMessage}</span>
                  <button type="button" onClick={() => setErrorMessage(null)} className="text-red-500 font-bold">✕</button>
                </div>
              )}

              {/* Success Notification */}
              {isSuccess && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 text-xs flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{language === 'ar' ? 'تم التحقق بنجاح! جاري الدخول...' : 'Authenticated! Redirecting to portal...'}</span>
                </div>
              )}

              {/* Form Elements */}
              <form onSubmit={handleSubmit} className="space-y-3.5">
                
                {/* 1. Identifier Field */}
                <div className="relative flex items-center bg-[#FFFDF9] border border-[#DFD1C1] focus-within:border-[#422416] rounded-xl px-3.5 py-3 transition-colors shadow-xs">
                  <User className="h-4 w-4 text-[#78695E] shrink-0 mr-3 rtl:mr-0 rtl:ml-3" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      activeRole === 'student'
                        ? (language === 'ar' ? 'رقم الطالب أو البريد الإلكتروني' : 'Student ID or Email Address')
                        : (language === 'ar' ? 'البريد الإلكتروني المعتمد للمعلّم' : 'Teacher Email or Username')
                    }
                    className="w-full bg-transparent text-xs sm:text-sm font-medium text-[#422416] placeholder-[#A29387] focus:outline-none"
                  />
                </div>

                {/* 2. Password Field with Visibility Toggle */}
                <div className="relative flex items-center bg-[#FFFDF9] border border-[#DFD1C1] focus-within:border-[#422416] rounded-xl px-3.5 py-3 transition-colors shadow-xs">
                  <Lock className="h-4 w-4 text-[#78695E] shrink-0 mr-3 rtl:mr-0 rtl:ml-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={language === 'ar' ? 'كلمة المرور' : 'Password'}
                    className="w-full bg-transparent text-xs sm:text-sm font-medium text-[#422416] placeholder-[#A29387] focus:outline-none pr-8 rtl:pr-0 rtl:pl-8"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 rtl:right-auto rtl:left-3 text-[#78695E] hover:text-[#422416] transition cursor-pointer p-0.5"
                    tabIndex={-1}
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {/* 3. Remember Me & Forgot Password Row */}
                <div className="flex items-center justify-between text-xs text-[#78695E] pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#422416] border-[#DFD1C1] cursor-pointer"
                    />
                    <span className="font-medium text-[#78695E]">
                      {language === 'ar' ? 'تذكرني' : 'Remember me'}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={() => setIsForgotPasswordModalOpen(true)}
                    className="font-medium text-[#78695E] hover:text-[#422416] transition cursor-pointer"
                  >
                    {language === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot Password?'}
                  </button>
                </div>

                {/* 4. Primary Sign In Button with Gold Icon */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isLoading || isSuccess}
                    className="w-full bg-[#422416] hover:bg-[#542B17] active:scale-[0.99] text-white font-bold text-xs sm:text-sm py-3.5 rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] disabled:opacity-70"
                  >
                    <LogIn className="h-4 w-4 text-[#E4AD59]" />
                    <span>
                      {isLoading
                        ? (language === 'ar' ? 'جاري التحقق...' : 'Signing In...')
                        : activeRole === 'student'
                        ? (language === 'ar' ? 'تسجيل الدخول إلى بوابة الطالب' : 'Sign In to Student Portal')
                        : (language === 'ar' ? 'تسجيل الدخول إلى بوابة المعلم' : 'Sign In to Teacher Portal')}
                    </span>
                  </button>
                </div>

              </form>

              {/* 5. Subtle "Or" Horizontal Divider */}
              <div className="relative my-4 flex items-center justify-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#E8DDD1]" />
                </div>
                <span className="relative px-3 bg-[#FFFDF9] text-[11px] font-semibold text-[#8C7B70] uppercase tracking-wider">
                  {language === 'ar' ? 'أو' : 'Or'}
                </span>
              </div>

              {/* 6. Secondary Outlined Button */}
              <button
                type="button"
                onClick={() => setIsAccountModalOpen(true)}
                className="w-full bg-transparent hover:bg-black/[0.02] active:scale-[0.99] border border-[#9C8778] text-[#422416] font-bold text-xs sm:text-sm py-3 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[42px]"
              >
                <User className="h-4 w-4 text-[#422416]" />
                <span>{language === 'ar' ? 'الدخول بحساب آخر' : 'Sign in with another account'}</span>
              </button>

              {/* 7. Sign Up Prompt Footer */}
              <div className="mt-4 text-center text-xs text-[#78695E]">
                <span>{language === 'ar' ? 'ليس لديك حساب؟ ' : "Don't have an account? "}</span>
                <button
                  type="button"
                  onClick={() => setIsSignUpModalOpen(true)}
                  className="font-bold text-[#A5681E] hover:underline cursor-pointer ml-1 rtl:ml-0 rtl:mr-1"
                >
                  {language === 'ar' ? 'إنشاء حساب جديد' : 'Sign Up'}
                </button>
              </div>

            </div>

          </div>

        </div>
      </main>

      {/* =========================================================================
          FOOTER (Discreet Institutional Copyright)
          ========================================================================= */}
      <footer className="w-full max-w-6xl mx-auto px-4 pb-4 sm:pb-6 text-center text-[11px] text-[#78695E]/80">
        © {new Date().getFullYear()} Al-Millah Islamic Academy • Class Five Management System
      </footer>

      {/* =========================================================================
          MODAL 1: "SIGN IN WITH ANOTHER ACCOUNT" (QUICK TEST ACCOUNT SWITCHER)
          ========================================================================= */}
      <AnimatePresence>
        {isAccountModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`max-w-md w-full rounded-3xl p-6 border shadow-2xl relative ${
                isDark ? 'bg-[#180f0a] border-[#3d2516] text-[#faedd9]' : 'bg-white border-[#ebdcd0] text-[#1b110b]'
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#ebdcd0]/60 dark:border-[#3d2516]/60 mb-4">
                <div className="flex items-center gap-2">
                  <User className="h-5 w-5 text-[#E4AD59]" />
                  <h3 className="font-bold text-sm sm:text-base">
                    {language === 'ar' ? 'اختر حساباً للدخول السريع' : 'Sign In With Another Account'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="p-1 rounded-lg hover:bg-black/5 text-[#78695E] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Student Accounts List */}
              <div className="space-y-3">
                <div>
                  <span className="text-[11px] font-bold text-[#E4AD59] uppercase tracking-wider block mb-1.5">
                    {language === 'ar' ? 'طلاب الصف الخامس (بوابة الطالب):' : 'Class Five Students (Student Portal):'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {INITIAL_STUDENTS.slice(0, 6).map((std) => (
                      <button
                        key={std.id}
                        type="button"
                        onClick={() => handleQuickSelectStudent(std.id)}
                        className="text-left rtl:text-right p-2.5 rounded-xl border border-[#DFD1C1] hover:border-[#422416] hover:bg-[#F8F3EB] dark:hover:bg-[#24150e] transition text-xs font-medium cursor-pointer"
                      >
                        <span className="font-bold block text-current">{std.fullName.split(' ')[0]}</span>
                        <span className="text-[10px] text-[#78695E] block font-mono">ID: {std.id} • #{std.rollNumber}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Faculty / Admin Accounts */}
                <div className="pt-2 border-t border-[#ebdcd0]/60 dark:border-[#3d2516]/60">
                  <span className="text-[11px] font-bold text-[#422416] dark:text-[#E4AD59] uppercase tracking-wider block mb-1.5">
                    {language === 'ar' ? 'الكادر التعليمي والإدارة:' : 'Faculty & Administration:'}
                  </span>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickSelectTeacher(AUTHORIZED_EMAIL, AUTHORIZED_PASSWORD)}
                      className="w-full text-left rtl:text-right p-2.5 rounded-xl border border-[#DFD1C1] hover:border-[#422416] hover:bg-[#F8F3EB] dark:hover:bg-[#24150e] transition text-xs font-medium cursor-pointer"
                    >
                      <span className="font-bold block text-current">Ustadh Muhammad Shaya'u (Supervisor)</span>
                      <span className="text-[10px] text-[#78695E] block">{AUTHORIZED_EMAIL}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickSelectTeacher('admin@almillah.edu.ng', AUTHORIZED_PASSWORD)}
                      className="w-full text-left rtl:text-right p-2.5 rounded-xl border border-[#DFD1C1] hover:border-[#422416] hover:bg-[#F8F3EB] dark:hover:bg-[#24150e] transition text-xs font-medium cursor-pointer"
                    >
                      <span className="font-bold block text-current">School Administration Office</span>
                      <span className="text-[10px] text-[#78695E] block">admin@almillah.edu.ng</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-5 text-right rtl:text-left">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#422416] text-white hover:bg-[#542B17] transition cursor-pointer"
                >
                  {language === 'ar' ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          MODAL 2: "FORGOT PASSWORD?" ASSISTANCE MODAL
          ========================================================================= */}
      <AnimatePresence>
        {isForgotPasswordModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`max-w-md w-full rounded-3xl p-6 border shadow-2xl relative ${
                isDark ? 'bg-[#180f0a] border-[#3d2516] text-[#faedd9]' : 'bg-white border-[#ebdcd0] text-[#1b110b]'
              }`}
            >
              <div className="flex items-center gap-2 mb-3">
                <HelpCircle className="h-5 w-5 text-[#E4AD59]" />
                <h3 className="font-bold text-base">
                  {language === 'ar' ? 'استعادة كلمة المرور' : 'Password Recovery Assistance'}
                </h3>
              </div>

              <div className="space-y-3 text-xs text-[#78695E] leading-relaxed">
                <div className="p-3 rounded-xl bg-black/5 dark:bg-black/20">
                  <strong className="text-[#422416] dark:text-[#E4AD59] block mb-1">
                    {language === 'ar' ? 'لطلاب الصف الخامس:' : 'For Class Five Students:'}
                  </strong>
                  <p>
                    {language === 'ar'
                      ? 'كلمة المرور الافتراضية الموحدة لجميع الطلاب هي: student123. إذا تم تغييرها ونسيتها، يرجى مراجعة أستاذ الحلقة الشيخ أ. محمد شايعو لإعادة تعيينها.'
                      : 'Default password for all students is student123. If changed or forgotten, please ask your Halaqah supervisor (Ustadh Muhammad Shaya\'u) to reset your PIN.'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-black/20">
                  <strong className="text-[#422416] dark:text-[#E4AD59] block mb-1">
                    {language === 'ar' ? 'للكادر التعليمي والإشرافي:' : 'For Faculty & Supervisors:'}
                  </strong>
                  <p>
                    {language === 'ar'
                      ? 'يرجى التواصل مع إدارة النظام عبر admin@almillah.edu.ng لاستعادة كلمة مرور المعلم المعتمدة.'
                      : 'Please contact the academy IT administration at admin@almillah.edu.ng to reset faculty portal credentials.'}
                  </p>
                </div>
              </div>

              <div className="mt-5 text-right rtl:text-left">
                <button
                  type="button"
                  onClick={() => setIsForgotPasswordModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#422416] text-white hover:bg-[#542B17] transition cursor-pointer"
                >
                  {language === 'ar' ? 'حسناً' : 'Got it'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          MODAL 3: "SIGN UP" INSTITUTIONAL ENROLLMENT INFO MODAL
          ========================================================================= */}
      <AnimatePresence>
        {isSignUpModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`max-w-md w-full rounded-3xl p-6 border shadow-2xl relative ${
                isDark ? 'bg-[#180f0a] border-[#3d2516] text-[#faedd9]' : 'bg-white border-[#ebdcd0] text-[#1b110b]'
              }`}
            >
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-5 w-5 text-[#E4AD59]" />
                <h3 className="font-bold text-base">
                  {language === 'ar' ? 'تسجيل طالب جديد أو حساب كادر' : 'New Account Registration'}
                </h3>
              </div>

              <div className="space-y-3 text-xs text-[#78695E] leading-relaxed">
                <p>
                  {language === 'ar'
                    ? 'يتم إصدار حسابات الطلاب والكادر التعليمي في أكاديمية المِلَّة الإسلامية حصرياً عن طريق إدارة شؤون الطلاب وإدارة المدرسة عند اعتماد التسجيل الأكاديمي.'
                    : 'Student and teacher portal accounts at Al-Millah Islamic Academy are provisioned exclusively by the academy admissions office upon formal enrollment.'}
                </p>
                <div className="p-3 rounded-xl bg-black/5 dark:bg-black/20">
                  <span className="font-semibold block text-current">Admissions Office Inquiries:</span>
                  <span className="font-mono text-[11px] text-[#A5681E]">admissions@almillah.edu.ng</span>
                </div>
              </div>

              <div className="mt-5 text-right rtl:text-left">
                <button
                  type="button"
                  onClick={() => setIsSignUpModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#422416] text-white hover:bg-[#542B17] transition cursor-pointer"
                >
                  {language === 'ar' ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default AuthView;
