import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import {
  SpokenAIFeedback,
  ReferenceRecitationAudio,
  SpokenFeedbackSection
} from '../types';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  Headphones,
  Flame,
  Target,
  Award,
  Layers,
  Clock,
  Radio,
  FileText,
  UserCheck,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { VERIFIED_RECITERS, getVerifiedAyahAudio } from '../utils/quranReferenceAudio';

interface SpokenFeedbackPlayerProps {
  spokenFeedback: SpokenAIFeedback;
  attemptId: string;
  onFeedbackUpdated?: (updated: SpokenAIFeedback) => void;
}

export const SpokenFeedbackPlayer: React.FC<SpokenFeedbackPlayerProps> = ({
  spokenFeedback,
  attemptId,
  onFeedbackUpdated
}) => {
  const { language, isRTL } = useLanguage();
  const { isDark } = useTheme();
  const { user } = useAuth();

  const isTeacher = user && user.role !== 'student';

  // Feedback display language toggle (independent of general app language if desired)
  const [feedbackLang, setFeedbackLang] = useState<'en' | 'ar'>(language === 'ar' ? 'ar' : 'en');

  // Main voice note audio playback state
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(spokenFeedback.durationSeconds || 45);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [activeCardTab, setActiveCardTab] = useState<'all' | 'drills' | 'reference'>('all');

  // Audio elements ref
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);

  // Browser speech synthesis fallback state
  const [isUsingBrowserSynth, setIsUsingBrowserSynth] = useState(
    spokenFeedback.audioStatus === 'fallback_browser' || !spokenFeedback.audioBase64
  );

  // Reference recitation audio players (by index)
  const [activeRefAudioIndex, setActiveRefAudioIndex] = useState<number | null>(null);
  const [isRefPlaying, setIsRefPlaying] = useState(false);
  const refAudioElementRef = useRef<HTMLAudioElement | null>(null);

  // Selected reciter for reference audio
  const [selectedReciterId, setSelectedReciterId] = useState<'al_hussary' | 'al_minshawy'>('al_hussary');

  // Teacher review state
  const [isReviewing, setIsReviewing] = useState(false);
  const [teacherNoteInput, setTeacherNoteInput] = useState(spokenFeedback.teacherNote || '');
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);

  // Sync duration when available
  useEffect(() => {
    if (voiceAudioRef.current) {
      voiceAudioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (voiceAudioRef.current) {
        voiceAudioRef.current.pause();
      }
      if (refAudioElementRef.current) {
        refAudioElementRef.current.pause();
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Play / Pause Voice Note
  const togglePlayVoiceNote = () => {
    // If we have actual synthesized audio base64
    if (spokenFeedback.audioBase64 && voiceAudioRef.current) {
      if (isPlayingVoice) {
        voiceAudioRef.current.pause();
        setIsPlayingVoice(false);
      } else {
        // Pause any reference audio
        if (refAudioElementRef.current) {
          refAudioElementRef.current.pause();
          setIsRefPlaying(false);
        }
        voiceAudioRef.current.play().then(() => {
          setIsPlayingVoice(true);
        }).catch(err => {
          console.warn('Audio play failed, falling back to browser speech synthesis', err);
          playViaBrowserSynthesis();
        });
      }
      return;
    }

    // Fallback: Web Speech API synthesis
    playViaBrowserSynthesis();
  };

  const playViaBrowserSynthesis = () => {
    if (!('speechSynthesis' in window)) {
      alert(language === 'ar' ? 'المتصفح لا يدعم تشغيل الصوت التفاعلي.' : 'Your browser does not support speech synthesis.');
      return;
    }

    if (isPlayingVoice) {
      window.speechSynthesis.cancel();
      setIsPlayingVoice(false);
      return;
    }

    window.speechSynthesis.cancel();
    const scriptToSpeak = feedbackLang === 'ar' ? spokenFeedback.fullScriptAr : spokenFeedback.fullScriptEn;
    const utterance = new SpeechSynthesisUtterance(scriptToSpeak);
    utterance.lang = feedbackLang === 'ar' ? 'ar-SA' : 'en-US';
    utterance.rate = playbackRate;

    utterance.onstart = () => {
      setIsPlayingVoice(true);
    };

    utterance.onend = () => {
      setIsPlayingVoice(false);
      setCurrentTime(0);
    };

    utterance.onerror = () => {
      setIsPlayingVoice(false);
    };

    window.speechSynthesis.speak(utterance);
  };

  const handleReplayVoiceNote = () => {
    if (voiceAudioRef.current && spokenFeedback.audioBase64) {
      voiceAudioRef.current.currentTime = 0;
      setCurrentTime(0);
      voiceAudioRef.current.play().then(() => setIsPlayingVoice(true));
    } else {
      window.speechSynthesis?.cancel();
      playViaBrowserSynthesis();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (voiceAudioRef.current && spokenFeedback.audioBase64) {
      voiceAudioRef.current.currentTime = newTime;
    }
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${mins}:${s.toString().padStart(2, '0')}`;
  };

  // -------------------------------------------------------------------------
  // Reference Audio Player (Verified Master Reciters)
  // -------------------------------------------------------------------------
  const playReferenceAyah = (refAudio: ReferenceRecitationAudio, index: number) => {
    // If clicking currently playing audio, toggle pause
    if (activeRefAudioIndex === index && isRefPlaying) {
      if (refAudioElementRef.current) {
        refAudioElementRef.current.pause();
      }
      setIsRefPlaying(false);
      return;
    }

    // Stop voice note if playing
    if (isPlayingVoice) {
      if (voiceAudioRef.current) voiceAudioRef.current.pause();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setIsPlayingVoice(false);
    }

    // Prepare audio URL for selected reciter
    const dynamicAudio = getVerifiedAyahAudio(
      refAudio.surahNumber,
      refAudio.ayahNumber,
      selectedReciterId,
      refAudio.ayahText
    );

    if (refAudioElementRef.current) {
      refAudioElementRef.current.pause();
    }

    const audio = new Audio(dynamicAudio.audioUrl);
    refAudioElementRef.current = audio;
    setActiveRefAudioIndex(index);
    setIsRefPlaying(true);

    audio.onended = () => {
      setIsRefPlaying(false);
      setActiveRefAudioIndex(null);
    };

    audio.onerror = () => {
      console.warn('Could not stream reference audio directly from CDN:', dynamicAudio.audioUrl);
      setIsRefPlaying(false);
    };

    audio.play().catch(e => {
      console.warn('Playback error on reference audio:', e);
      setIsRefPlaying(false);
    });
  };

  // -------------------------------------------------------------------------
  // Teacher Review Action
  // -------------------------------------------------------------------------
  const handleTeacherReviewSubmit = async (action: 'approve' | 'amend') => {
    setIsReviewing(true);
    setReviewMessage(null);

    try {
      const token = user?.token || localStorage.getItem('almillah_auth_token');
      const res = await fetch('/api/teacher/spoken-feedback-review', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          attemptId,
          action,
          teacherNote: teacherNoteInput
        })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to submit teacher review.');
      }

      const data = await res.json();
      if (data.spokenFeedback && onFeedbackUpdated) {
        onFeedbackUpdated(data.spokenFeedback);
      }
      setReviewMessage(
        action === 'approve'
          ? (language === 'ar' ? 'تم اعتماد التوجيه الصوتي رسمياً من المعلم.' : 'Spoken AI feedback approved by Ustadh.')
          : (language === 'ar' ? 'تم حفظ تعديلات وملاحظات المعلم بنجاح.' : 'Teacher note and review saved.')
      );
    } catch (err: unknown) {
      const e = err as { message?: string };
      setReviewMessage(e.message || 'Error updating review.');
    } finally {
      setIsReviewing(false);
    }
  };

  const sections = spokenFeedback.sections;

  return (
    <div className="space-y-6">

      {/* Hidden audio element for voice note if base64 WAV exists */}
      {spokenFeedback.audioBase64 && (
        <audio
          ref={voiceAudioRef}
          src={`data:${spokenFeedback.audioMimeType || 'audio/wav'};base64,${spokenFeedback.audioBase64}`}
          onTimeUpdate={() => {
            if (voiceAudioRef.current) {
              setCurrentTime(voiceAudioRef.current.currentTime);
            }
          }}
          onLoadedMetadata={() => {
            if (voiceAudioRef.current) {
              setDuration(voiceAudioRef.current.duration || spokenFeedback.durationSeconds || 45);
            }
          }}
          onEnded={() => {
            setIsPlayingVoice(false);
            setCurrentTime(0);
          }}
        />
      )}

      {/* =========================================================================
          1. HEADER & INTEGRITY IDENTITY BANNER
          ========================================================================= */}
      <div className={`p-5 rounded-3xl border shadow-sm transition ${
        isDark ? 'bg-gradient-to-br from-[#241710] to-[#1a110a] border-[#442817]' : 'bg-gradient-to-br from-[#fffbf7] to-[#fbf2e9] border-[#ecdcd0]'
      }`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#df9b52]/20 border border-[#df9b52]/40 flex items-center justify-center text-[#854d2b] dark:text-[#df9b52] shadow-inner">
              <Headphones className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100">
                  {language === 'ar' ? 'الملاحظة الصوتية والتوجيه الشفهي الذكي' : 'Spoken AI Pedagogical Voice Note'}
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                  {spokenFeedback.voiceEngineLabel}
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {language === 'ar'
                  ? 'تسجيل صوتي إرشادي معتمد يشرح نقاط القوة والضعف، مع نماذج التلاوة المعتمدة للشيخ الحصري.'
                  : 'Spoken instructional feedback explaining strengths, mistakes, drills, and authentic master reciter examples.'}
              </p>
            </div>
          </div>

          {/* Language Switcher for Feedback Text & Audio */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 text-xs">
            <button
              type="button"
              onClick={() => setFeedbackLang('en')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                feedbackLang === 'en'
                  ? 'bg-white dark:bg-[#341d11] text-[#854d2b] dark:text-[#df9b52] shadow-sm'
                  : 'text-neutral-500 hover:text-current'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setFeedbackLang('ar')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                feedbackLang === 'ar'
                  ? 'bg-white dark:bg-[#341d11] text-[#854d2b] dark:text-[#df9b52] shadow-sm'
                  : 'text-neutral-500 hover:text-current'
              }`}
            >
              العربية
            </button>
          </div>
        </div>

        {/* Teacher Verification Badge */}
        <div className="mt-4 pt-4 border-t border-black/5 dark:border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            {spokenFeedback.teacherReviewStatus === 'approved_by_teacher' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>{language === 'ar' ? 'معتمد رسمياً من المشرف الشيخ أ. محمد شايعو' : 'Formally Approved by Ustadh Muhammad Shaya\'u'}</span>
              </span>
            ) : spokenFeedback.teacherReviewStatus === 'amended_by_teacher' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                <UserCheck className="w-4 h-4 text-blue-500" />
                <span>{language === 'ar' ? 'ملاحظات المعلم المشرف مضافة' : 'Reviewed with Teacher Direct Notes'}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                <Clock className="w-4 h-4 text-amber-500" />
                <span>{language === 'ar' ? 'توجيه آلي تمهيدي • قيد مراجعة الشيخ' : 'Automated AI Guidance • Pending Teacher Review'}</span>
              </span>
            )}

            {spokenFeedback.reviewedByTeacherName && (
              <span className="text-neutral-500 dark:text-neutral-400">
                • {spokenFeedback.reviewedByTeacherName}
              </span>
            )}
          </div>

          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
            <Radio className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
            <span>Voice Persona: {spokenFeedback.voiceName}</span>
          </div>
        </div>

        {spokenFeedback.teacherNote && (
          <div className={`mt-3 p-3 rounded-2xl border text-xs ${
            isDark ? 'bg-[#2b180f] border-[#442817] text-neutral-200' : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
          }`}>
            <div className="flex items-center gap-1.5 font-bold mb-1">
              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{language === 'ar' ? 'ملاحظة المعلم المشرف المباشرة:' : 'Direct Supervising Teacher Note:'}</span>
            </div>
            <p className="italic">{spokenFeedback.teacherNote}</p>
          </div>
        )}
      </div>

      {/* =========================================================================
          2. INTERACTIVE VOICE NOTE PLAYER CONSOLE
          ========================================================================= */}
      <div className={`p-6 rounded-3xl border shadow-md relative overflow-hidden ${
        isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ecdcd0]'
      }`}>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            {/* Primary Big Play / Pause Button */}
            <button
              type="button"
              onClick={togglePlayVoiceNote}
              className={`w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer shrink-0 ${
                isPlayingVoice
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-gradient-to-tr from-[#69391a] to-[#9e5c33] hover:from-[#572f15] hover:to-[#854d2b]'
              }`}
              title={isPlayingVoice ? 'Pause Voice Note' : 'Play Voice Note'}
            >
              {isPlayingVoice ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 translate-x-0.5" />}
            </button>

            {/* Title & Live Status */}
            <div>
              <h4 className="font-bold text-base text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <span>{language === 'ar' ? 'استمع إلى التوجيه الصوتي' : 'Listen to Spoken Feedback'}</span>
                {isPlayingVoice && (
                  <span className="flex items-center gap-0.5 text-emerald-500">
                    <span className="w-1 h-3 bg-emerald-500 rounded-full animate-bounce" />
                    <span className="w-1 h-5 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.15s]" />
                    <span className="w-1 h-4 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.3s]" />
                  </span>
                )}
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {isPlayingVoice
                  ? (language === 'ar' ? 'جاري التشغيل... استمع بإنصات' : 'Playing voice note... listen attentively')
                  : (language === 'ar' ? 'انقر لتشغيل التوجيه الصوتي والشرح خطوة بخطوة' : 'Click to hear the tutor explain your recitation')}
              </p>
            </div>
          </div>

          {/* Player Utility Actions (Replay, Speed) */}
          <div className="flex items-center gap-2 self-end sm:self-center">
            {/* Replay */}
            <button
              type="button"
              onClick={handleReplayVoiceNote}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-black/10 dark:border-white/10 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer"
              title="Replay from beginning"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'إعادة' : 'Replay'}</span>
            </button>

            {/* Speed Toggle */}
            <div className="flex items-center rounded-xl border border-black/10 dark:border-white/10 p-0.5 text-xs font-bold">
              {[0.75, 1.0, 1.25].map(rate => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlaybackRate(rate)}
                  className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                    playbackRate === rate
                      ? 'bg-[#854d2b] text-white shadow-xs'
                      : 'text-neutral-500 hover:text-current'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Timeline Scrubber */}
        <div className="mt-5 space-y-1.5">
          <input
            type="range"
            min={0}
            max={duration || 60}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            disabled={!spokenFeedback.audioBase64}
            className="w-full accent-[#854d2b] dark:accent-[#df9b52] cursor-pointer"
          />
          <div className="flex items-center justify-between text-[11px] text-neutral-400 font-mono">
            <span>{formatSeconds(currentTime)}</span>
            <span>{formatSeconds(duration)}</span>
          </div>
        </div>

        {/* Browser Synthesis Fallback Alert (if online audio wasn't generated) */}
        {spokenFeedback.audioStatus === 'fallback_browser' && (
          <div className="mt-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
            <Volume2 className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <strong>{language === 'ar' ? 'تشغيل صوتي تفاعلي محلي:' : 'Interactive In-Browser Voice Mode:'}</strong>{' '}
              {language === 'ar'
                ? 'يستخدم النظام قارئ الصوت التفاعلي المباشر لضمان تشغيل التوجيه الصوتي فوراً وبسلاسة تامة.'
                : 'Using responsive in-browser speech synthesis to deliver your voice explanation without server latency.'}
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          3. VERIFIED MASTER RECITER BENCHMARKS (Sheikh Al-Hussary & Al-Minshawi)
          ========================================================================= */}
      <div className={`p-6 rounded-3xl border shadow-sm ${
        isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
      }`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h4 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-neutral-100">
                {language === 'ar' ? 'محطة الاستماع المعتمدة (رواية حفص عن عاصم)' : 'Verified Qur’anic Recitation Benchmark'}
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {language === 'ar'
                  ? 'تسجيلات حقيقية موثقة من كبار القراء. لا يتم توليد أو اصطناع القرآن الكريم عبر الذكاء الاصطناعي.'
                  : 'Authentic master recordings. Generative AI never invents or synthesizes Qur\'anic recitation.'}
              </p>
            </div>
          </div>

          {/* Master Reciter Selector */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 text-xs">
            <button
              type="button"
              onClick={() => setSelectedReciterId('al_hussary')}
              className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                selectedReciterId === 'al_hussary'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-300 hover:text-current'
              }`}
            >
              {language === 'ar' ? 'الشيخ الحصري' : 'Sheikh Al-Hussary'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedReciterId('al_minshawy')}
              className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                selectedReciterId === 'al_minshawy'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-300 hover:text-current'
              }`}
            >
              {language === 'ar' ? 'الشيخ المنشاوي' : 'Sheikh Al-Minshawi'}
            </button>
          </div>
        </div>

        {/* Reference Audio Cards for Target Ayahs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {spokenFeedback.referenceAudios.map((refAudio, idx) => {
            const isThisAudioPlaying = activeRefAudioIndex === idx && isRefPlaying;
            return (
              <div
                key={idx}
                className={`p-4 rounded-2xl border transition ${
                  isThisAudioPlaying
                    ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-md ring-2 ring-emerald-500/20'
                    : isDark ? 'bg-[#241710] border-[#3d2516]' : 'bg-neutral-50/80 border-neutral-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-[#854d2b] dark:text-[#df9b52]">
                    {language === 'ar' ? `الآية الكريمة ${refAudio.ayahNumber}` : `Ayah ${refAudio.ayahNumber}`}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    {VERIFIED_RECITERS[selectedReciterId]?.nameEn.split(' ')[1]}
                  </span>
                </div>

                {/* Arabic Text Display */}
                <p
                  className="font-serif text-base sm:text-lg text-right text-neutral-900 dark:text-neutral-100 my-2 leading-loose"
                  dir="rtl"
                >
                  {refAudio.ayahText}
                </p>

                {/* Control Bar */}
                <div className="mt-3 pt-2.5 border-t border-black/5 dark:border-white/5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => playReferenceAyah(refAudio, idx)}
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer shadow-xs ${
                      isThisAudioPlaying
                        ? 'bg-rose-600 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {isThisAudioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>
                      {isThisAudioPlaying
                        ? (language === 'ar' ? 'إيقاف مؤقت' : 'Pause')
                        : (language === 'ar' ? 'استمع للشيخ' : 'Listen to Reciter')}
                    </span>
                  </button>

                  <span className="text-[11px] text-neutral-400">
                    {language === 'ar' ? 'تسجيل معتمد ١٠٠٪' : 'Verified Audio'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          4. WRITTEN FEEDBACK ALONGSIDE THE VOICE NOTE (ALL 6 REQUIREMENTS)
          ========================================================================= */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-bold text-base sm:text-lg flex items-center gap-2 text-neutral-900 dark:text-neutral-100">
            <FileText className="w-5 h-5 text-[#854d2b] dark:text-[#df9b52]" />
            <span>{language === 'ar' ? 'تقرير التوجيه المكتوب بالتفصيل' : 'Detailed Written Feedback & Drills'}</span>
          </h4>
          <span className="text-xs text-neutral-500">
            {language === 'ar' ? '٦ محاور تعليمية متكاملة' : '6 Key Pedagogical Pillars'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* 1. What was recited correctly */}
          <div className={`p-5 rounded-3xl border shadow-sm ${
            isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
          }`}>
            <div className="flex items-center gap-2 mb-2 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-5 h-5 shrink-0" />
              <h5 className="font-bold text-sm sm:text-base">
                {feedbackLang === 'ar' ? sections.correctlyRecited.titleAr : sections.correctlyRecited.titleEn}
              </h5>
            </div>
            <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {feedbackLang === 'ar' ? sections.correctlyRecited.textAr : sections.correctlyRecited.textEn}
            </p>
            {sections.correctlyRecited.bulletPointsEn && (
              <ul className="mt-3 space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                {(feedbackLang === 'ar' ? sections.correctlyRecited.bulletPointsAr : sections.correctlyRecited.bulletPointsEn)?.map((b, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 2. Lexical mistakes (omitted, repeated, substituted) */}
          <div className={`p-5 rounded-3xl border shadow-sm ${
            isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
          }`}>
            <div className="flex items-center gap-2 mb-2 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h5 className="font-bold text-sm sm:text-base">
                {feedbackLang === 'ar' ? sections.lexicalMistakes.titleAr : sections.lexicalMistakes.titleEn}
              </h5>
            </div>
            <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {feedbackLang === 'ar' ? sections.lexicalMistakes.textAr : sections.lexicalMistakes.textEn}
            </p>
            {sections.lexicalMistakes.bulletPointsEn && (
              <ul className="mt-3 space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                {(feedbackLang === 'ar' ? sections.lexicalMistakes.bulletPointsAr : sections.lexicalMistakes.bulletPointsEn)?.map((b, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 3. Tajweed and Makharij Observations */}
          <div className={`p-5 rounded-3xl border shadow-sm ${
            isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
          }`}>
            <div className="flex items-center gap-2 mb-2 text-[#854d2b] dark:text-[#df9b52]">
              <Award className="w-5 h-5 shrink-0" />
              <h5 className="font-bold text-sm sm:text-base">
                {feedbackLang === 'ar' ? sections.tajweedMakharij.titleAr : sections.tajweedMakharij.titleEn}
              </h5>
            </div>
            <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {feedbackLang === 'ar' ? sections.tajweedMakharij.textAr : sections.tajweedMakharij.textEn}
            </p>
            {sections.tajweedMakharij.bulletPointsEn && (
              <ul className="mt-3 space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                {(feedbackLang === 'ar' ? sections.tajweedMakharij.bulletPointsAr : sections.tajweedMakharij.bulletPointsEn)?.map((b, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#df9b52] mt-1.5 shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 4. Target Wording and Pronunciation Guidance */}
          <div className={`p-5 rounded-3xl border shadow-sm ${
            isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
          }`}>
            <div className="flex items-center gap-2 mb-2 text-blue-600 dark:text-blue-400">
              <BookOpen className="w-5 h-5 shrink-0" />
              <h5 className="font-bold text-sm sm:text-base">
                {feedbackLang === 'ar' ? sections.correctPronunciation.titleAr : sections.correctPronunciation.titleEn}
              </h5>
            </div>
            <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {feedbackLang === 'ar' ? sections.correctPronunciation.textAr : sections.correctPronunciation.textEn}
            </p>
            {sections.correctPronunciation.bulletPointsEn && (
              <ul className="mt-3 space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                {(feedbackLang === 'ar' ? sections.correctPronunciation.bulletPointsAr : sections.correctPronunciation.bulletPointsEn)?.map((b, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 5. How to practise the section (Practical 3-Step Drill) */}
          <div className={`p-5 rounded-3xl border shadow-sm ${
            isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
          }`}>
            <div className="flex items-center gap-2 mb-2 text-purple-600 dark:text-purple-400">
              <RotateCcw className="w-5 h-5 shrink-0" />
              <h5 className="font-bold text-sm sm:text-base">
                {feedbackLang === 'ar' ? sections.practiceDrill.titleAr : sections.practiceDrill.titleEn}
              </h5>
            </div>
            <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {feedbackLang === 'ar' ? sections.practiceDrill.textAr : sections.practiceDrill.textEn}
            </p>
            {sections.practiceDrill.bulletPointsEn && (
              <ul className="mt-3 space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                {(feedbackLang === 'ar' ? sections.practiceDrill.bulletPointsAr : sections.practiceDrill.bulletPointsEn)?.map((b, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-1.5 shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 6. Focus for the next attempt */}
          <div className={`p-5 rounded-3xl border shadow-sm ${
            isDark ? 'bg-[#1e130c] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
          }`}>
            <div className="flex items-center gap-2 mb-2 text-rose-600 dark:text-rose-400">
              <Target className="w-5 h-5 shrink-0" />
              <h5 className="font-bold text-sm sm:text-base">
                {feedbackLang === 'ar' ? sections.nextAttemptFocus.titleAr : sections.nextAttemptFocus.titleEn}
              </h5>
            </div>
            <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {feedbackLang === 'ar' ? sections.nextAttemptFocus.textAr : sections.nextAttemptFocus.textEn}
            </p>
            {sections.nextAttemptFocus.bulletPointsEn && (
              <ul className="mt-3 space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                {(feedbackLang === 'ar' ? sections.nextAttemptFocus.bulletPointsAr : sections.nextAttemptFocus.bulletPointsEn)?.map((b, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

        </div>
      </div>

      {/* =========================================================================
          5. TEACHER REVIEW CONSOLE (ONLY FOR SUPERVISORS & TEACHERS)
          ========================================================================= */}
      {isTeacher && (
        <div className={`p-5 rounded-3xl border shadow-sm ${
          isDark ? 'bg-[#2b180f] border-[#442817]' : 'bg-[#fffaf5] border-[#df9b52]/40'
        }`}>
          <div className="flex items-center gap-2 mb-3">
            <UserCheck className="w-5 h-5 text-[#854d2b] dark:text-[#df9b52]" />
            <h5 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-neutral-100">
              {language === 'ar' ? 'لوحة اعتماد ومراجعة المعلم المشرف' : 'Teacher Review & Endorsement Authority'}
            </h5>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-neutral-700 dark:text-neutral-300">
                {language === 'ar' ? 'إضافة توجيه خاص أو ملاحظة مباشرة للطالب:' : 'Add Supervising Teacher Remark for Student:'}
              </label>
              <textarea
                value={teacherNoteInput}
                onChange={e => setTeacherNoteInput(e.target.value)}
                placeholder={language === 'ar' ? 'اكتب ملاحظتك التوجيهية هنا...' : 'Write custom teacher instruction here...'}
                rows={2}
                className="w-full p-2.5 rounded-xl border border-black/10 dark:border-white/10 text-xs bg-white dark:bg-[#1a100a] focus:ring-2 focus:ring-[#854d2b] outline-hidden"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isReviewing}
                onClick={() => handleTeacherReviewSubmit('approve')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{language === 'ar' ? 'اعتماد التوجيه الصوتي رسمياً' : 'Approve Spoken Feedback'}</span>
              </button>

              <button
                type="button"
                disabled={isReviewing}
                onClick={() => handleTeacherReviewSubmit('amend')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#854d2b] hover:bg-[#69391a] text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
              >
                <UserCheck className="w-4 h-4" />
                <span>{language === 'ar' ? 'حفظ ملاحظة المعلم' : 'Save Teacher Note'}</span>
              </button>
            </div>

            {reviewMessage && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {reviewMessage}
              </p>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          6. FORMATIVE INTEGRITY DISCLAIMER
          ========================================================================= */}
      <div className={`p-4 rounded-2xl border flex items-start gap-3 text-xs ${
        isDark ? 'bg-[#180f0a] border-[#331e11] text-neutral-400' : 'bg-[#faf6f2] border-[#ebdcd0] text-neutral-600'
      }`}>
        <ShieldCheck className="w-5 h-5 text-[#854d2b] dark:text-[#df9b52] shrink-0 mt-0.5" />
        <div>
          <strong className="block text-neutral-800 dark:text-neutral-200 font-semibold mb-0.5">
            {language === 'ar' ? 'النزاهة الأكاديمية والتربوية الإسلامية' : 'Islamic Pedagogical Integrity & Verification Standard'}
          </strong>
          <p>
            {feedbackLang === 'ar' ? spokenFeedback.disclaimerAr : spokenFeedback.disclaimerEn}
          </p>
        </div>
      </div>

    </div>
  );
};
