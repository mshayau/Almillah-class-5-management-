import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Student, StudentWeeklyTarget, RecitationPracticeAttempt, RecitationAssessmentResult } from '../types';
import { VERIFIED_SURAHS, getSurahByNumber, getPageForAyah } from '../data/quranReferenceData';
import { getQuranPassage, QuranPassageResult, toArabicNumeral } from '../data/quranTextData';
import { INITIAL_PRACTICE_ATTEMPTS } from '../data/initialPracticeAttempts';
import { RecitationAssessmentViewer } from './RecitationAssessmentViewer';
import {
  Mic,
  Square,
  Pause,
  Play,
  RotateCcw,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  VolumeX,
  Clock,
  BookOpen,
  Trash2,
  Shield,
  HelpCircle,
  Sparkles,
  Info,
  ChevronDown,
  ChevronUp,
  FileAudio,
  Radio,
  RefreshCw,
  Bookmark
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AIRecitationTutorProps {
  student: Student;
  activeTarget?: StudentWeeklyTarget;
}

type RecordingState = 'idle' | 'recording' | 'paused' | 'stopped';
type SubmissionStatus = 'unsubmitted' | 'submitting' | 'submitted' | 'error';

export const AIRecitationTutor: React.FC<AIRecitationTutorProps> = ({
  student,
  activeTarget
}) => {
  const { language, isRTL } = useLanguage();
  const { isDark } = useTheme();
  const { user } = useAuth();

  // 1. Selected Passage State (pre-populated from active weekly target)
  const defaultRange = activeTarget?.ranges?.[0];
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(defaultRange?.surahNumber || 78);
  const [startAyah, setStartAyah] = useState<number>(defaultRange?.startAyah || 1);
  const [endAyah, setEndAyah] = useState<number>(defaultRange?.endAyah || 16);
  const [studentNotes, setStudentNotes] = useState<string>('');

  // 2. Microphone & Audio Recording State
  const [micPermission, setMicPermission] = useState<'prompt' | 'granted' | 'denied' | 'unsupported'>('prompt');
  const [showPermissionModal, setShowPermissionModal] = useState<boolean>(false);
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [recordingDuration, setRecordingDuration] = useState<number>(0);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [isNoiseTipsOpen, setIsNoiseTipsOpen] = useState<boolean>(false);
  const [submissionStatus, setSubmissionStatus] = useState<SubmissionStatus>('unsubmitted');
  const [statusMessage, setStatusMessage] = useState<string>('');

  // 3. Audio Playback State for preview
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);
  const [previewProgress, setPreviewProgress] = useState<number>(0);
  const [previewCurrentTime, setPreviewCurrentTime] = useState<number>(0);

  // 4. Saved Practice Attempts Ledger
  const [practiceAttempts, setPracticeAttempts] = useState<RecitationPracticeAttempt[]>(() => {
    return INITIAL_PRACTICE_ATTEMPTS.filter(a => a.studentId === student.id);
  });
  const [playingAttemptId, setPlayingAttemptId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

  // 5. AI Recitation Assessment State
  const [currentAssessment, setCurrentAssessment] = useState<RecitationAssessmentResult | null>(null);
  const [isAssessing, setIsAssessing] = useState<boolean>(false);
  const [assessmentError, setAssessmentError] = useState<string | null>(null);
  const [expandedAttemptAssessmentId, setExpandedAttemptAssessmentId] = useState<string | null>(null);

  // References
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const attemptAudioRef = useRef<HTMLAudioElement | null>(null);

  // Selected passage text calculation
  const passage: QuranPassageResult = useMemo(() => {
    return getQuranPassage(selectedSurahNumber, startAyah, endAyah);
  }, [selectedSurahNumber, startAyah, endAyah]);

  const currentSurah = useMemo(() => {
    return getSurahByNumber(selectedSurahNumber) || VERIFIED_SURAHS[0];
  }, [selectedSurahNumber]);

  // Sync with default range if activeTarget changes
  useEffect(() => {
    if (activeTarget?.ranges?.[0]) {
      const range = activeTarget.ranges[0];
      setSelectedSurahNumber(range.surahNumber);
      setStartAyah(range.startAyah);
      setEndAyah(range.endAyah);
    }
  }, [activeTarget]);

  // Fetch student practice attempts from backend on mount
  useEffect(() => {
    async function fetchAttempts() {
      try {
        const token = user?.token || localStorage.getItem('almillah_auth_token');
        if (!token) return;

        const res = await fetch(`/api/student/practice-attempts?studentId=${student.id}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.attempts)) {
            setPracticeAttempts(data.attempts);
          }
        }
      } catch (e) {
        console.warn('Could not fetch practice attempts from server:', e);
      }
    }
    fetchAttempts();
  }, [student.id, user]);

  // Check browser MediaRecorder support
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
        setMicPermission('unsupported');
      }
    }
  }, []);

  // Format seconds to MM:SS
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // -------------------------------------------------------------------------
  // Recording Lifecycle Management
  // -------------------------------------------------------------------------
  const startRecording = async () => {
    setRecordError(null);
    setRecordedAudioUrl(null);
    setRecordedBlob(null);
    setSubmissionStatus('unsubmitted');
    audioChunksRef.current = [];

    // Check media support
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicPermission('unsupported');
      setRecordError(
        language === 'ar'
          ? 'المتصفح الحالي لا يدعم تسجيل الصوت. يرجى استخدام متصفح حديث (مثل Chrome أو Edge أو Firefox).'
          : 'Your browser does not support audio recording. Please use modern Chrome, Edge, or Firefox.'
      );
      return;
    }

    try {
      // Request mic with echo cancellation & noise suppression
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      streamRef.current = stream;
      setMicPermission('granted');

      // Set up Web Audio Analyser for live visualizer
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateMeter = () => {
          if (analyserRef.current) {
            analyserRef.current.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i];
            }
            const average = sum / dataArray.length;
            setAudioLevel(Math.min(100, Math.round((average / 128) * 100)));
            animationFrameRef.current = requestAnimationFrame(updateMeter);
          }
        };
        updateMeter();
      } catch (err) {
        console.warn('AudioContext visualizer not available:', err);
      }

      // Pick supported mimeType
      const mimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/aac',
        'audio/ogg'
      ];
      let selectedMimeType = '';
      for (const mime of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mime)) {
          selectedMimeType = mime;
          break;
        }
      }

      const recorder = new MediaRecorder(stream, selectedMimeType ? { mimeType: selectedMimeType } : undefined);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm'
        });
        setRecordedBlob(audioBlob);
        const url = URL.createObjectURL(audioBlob);
        setRecordedAudioUrl(url);

        // Stop stream tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }
        if (audioContextRef.current) {
          audioContextRef.current.close().catch(() => {});
          audioContextRef.current = null;
        }
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
          animationFrameRef.current = null;
        }
        setAudioLevel(0);
      };

      recorder.onerror = () => {
        setRecordError(
          language === 'ar'
            ? 'حدث خطأ أثناء تسجيل الصوت. يرجى المحاولة مرة أخرى.'
            : 'An unexpected audio recording error occurred. Please try again.'
        );
      };

      recorder.start(250); // Slice every 250ms
      setRecordingState('recording');
      setRecordingDuration(0);

      // Start elapsed timer
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

    } catch (err: unknown) {
      const error = err as { name?: string };
      console.error('Microphone access failed:', err);
      if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
        setMicPermission('denied');
        setRecordError(
          language === 'ar'
            ? 'تم رفض إذن استخدام الميكروفون. يرجى النقر على أيقونة القفل في شريط العنوان والسماح بالوصول للميكروفون.'
            : 'Microphone permission was denied. Please click the lock icon in your browser address bar and allow microphone access.'
        );
      } else if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
        setRecordError(
          language === 'ar'
            ? 'لم يتم العثور على ميكروفون متصل بجهازك. يرجى توصيل ميكروفون أو سماعة رأس.'
            : 'No microphone was detected on your device. Please plug in a microphone or headset.'
        );
      } else {
        setRecordError(
          language === 'ar'
            ? 'تعذر الوصول إلى الميكروفون. يرجى التحقق من إعدادات المتصفح والجهاز.'
            : 'Could not access the microphone. Please check your browser and system permissions.'
        );
      }
      setRecordingState('idle');
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
      setRecordingState('paused');
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
      setRecordingState('recording');
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && (mediaRecorderRef.current.state === 'recording' || mediaRecorderRef.current.state === 'paused')) {
      mediaRecorderRef.current.stop();
      setRecordingState('stopped');
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    }
  };

  const resetRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setRecordingState('idle');
    setRecordingDuration(0);
    setRecordedAudioUrl(null);
    setRecordedBlob(null);
    setIsPlayingPreview(false);
    setAudioLevel(0);
    setSubmissionStatus('unsubmitted');
    setStatusMessage('');
    setCurrentAssessment(null);
    setAssessmentError(null);
  };

  // Convert Blob to Base64 Data URL for persistence
  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  // -------------------------------------------------------------------------
  // Run AI Recitation Memorization Assessment on Current Recording
  // -------------------------------------------------------------------------
  const handleAssessCurrentRecording = async () => {
    if (!recordedBlob && !recordedAudioUrl) return;

    setIsAssessing(true);
    setAssessmentError(null);

    try {
      let base64Audio = '';
      if (recordedBlob) {
        try {
          base64Audio = await blobToBase64(recordedBlob);
        } catch (e) {
          console.warn('Could not encode audio to base64, using fallback', e);
        }
      }

      const token = user?.token || localStorage.getItem('almillah_auth_token');
      const res = await fetch('/api/student/assess-recitation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          studentId: student.id,
          surahNumber: selectedSurahNumber,
          ayahStart: startAyah,
          ayahEnd: endAyah,
          audioBase64: base64Audio || recordedAudioUrl,
          audioMimeType: recordedBlob?.type || 'audio/webm',
          durationSeconds: recordingDuration
        })
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to complete recitation assessment.');
      }

      const data = await res.json();
      if (data.assessment) {
        setCurrentAssessment(data.assessment);
      }
    } catch (err: unknown) {
      const error = err as { message?: string };
      console.error('Assessment failed:', err);
      setAssessmentError(
        error.message ||
        (language === 'ar'
          ? 'تعذر إتمام تقييم التلاوة عبر محرك الذكاء الاصطناعي. يرجى المحاولة ثانية.'
          : 'Could not complete AI recitation assessment. Please try again.')
      );
    } finally {
      setIsAssessing(false);
    }
  };

  // -------------------------------------------------------------------------
  // Assess a previously saved recording from the ledger
  // -------------------------------------------------------------------------
  const handleAssessSavedAttempt = async (attempt: RecitationPracticeAttempt) => {
    setIsAssessing(true);
    setAssessmentError(null);

    try {
      const token = user?.token || localStorage.getItem('almillah_auth_token');
      const res = await fetch('/api/student/assess-recitation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          attemptId: attempt.id,
          studentId: attempt.studentId,
          surahNumber: attempt.surahNumber,
          ayahStart: attempt.ayahStart,
          ayahEnd: attempt.ayahEnd,
          audioBase64: attempt.audioUrl,
          audioMimeType: attempt.audioMimeType || 'audio/webm',
          durationSeconds: attempt.durationSeconds
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to assess saved recording.');
      }

      const data = await res.json();
      if (data.assessment) {
        setPracticeAttempts(prev =>
          prev.map(a => (a.id === attempt.id ? { ...a, assessment: data.assessment } : a))
        );
        setExpandedAttemptAssessmentId(attempt.id);
      }
    } catch (err: unknown) {
      const e = err as { message?: string };
      alert(e.message || 'Failed to assess saved recording.');
    } finally {
      setIsAssessing(false);
    }
  };

  // -------------------------------------------------------------------------
  // Submit Recording to Teacher & Assessment Ledger
  // -------------------------------------------------------------------------
  const handleSubmitRecording = async () => {
    if (!recordedBlob && !recordedAudioUrl) return;

    setSubmissionStatus('submitting');
    setStatusMessage(
      language === 'ar'
        ? 'جارٍ حفظ وتسجيل التلاوة في سجلك الأكاديمي...'
        : 'Saving and registering recitation into your student ledger...'
    );

    try {
      let base64Audio = '';
      if (recordedBlob) {
        try {
          base64Audio = await blobToBase64(recordedBlob);
        } catch (e) {
          console.warn('Could not encode audio to base64, using blob url', e);
        }
      }

      const token = user?.token || localStorage.getItem('almillah_auth_token');
      const startPage = getPageForAyah(selectedSurahNumber, startAyah);
      const endPage = getPageForAyah(selectedSurahNumber, endAyah);

      const payload = {
        studentId: student.id,
        studentName: student.fullName,
        surahNumber: selectedSurahNumber,
        surahName: currentSurah.name,
        surahArabicName: currentSurah.arabicName,
        ayahStart: startAyah,
        ayahEnd: endAyah,
        startPage,
        endPage,
        totalAyahs: endAyah - startAyah + 1,
        durationSeconds: recordingDuration,
        audioUrl: base64Audio || recordedAudioUrl,
        audioMimeType: recordedBlob?.type || 'audio/webm',
        weeklyTargetId: activeTarget?.id,
        notes: studentNotes,
        status: 'submitted_for_review',
        studentConsentGranted: true,
        retentionNoticeAcknowledged: true,
        assessment: currentAssessment || undefined
      };

      const res = await fetch('/api/student/practice-attempts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Server rejected recitation submission.');
      }

      const result = await res.json();
      const newAttempt: RecitationPracticeAttempt = result.attempt || {
        ...payload,
        id: `practice-${Date.now()}`,
        recordedAt: new Date().toISOString(),
        statusLabelEn: 'Submitted for Assessment & Review',
        statusLabelAr: 'تم الإرسال للتقييم ومراجعة المعلم'
      };

      // Update local ledger
      setPracticeAttempts(prev => [newAttempt, ...prev]);
      setSubmissionStatus('submitted');
      setStatusMessage(
        language === 'ar'
          ? 'تم حفظ التلاوة بنجاح وإرسالها للمراجعة والتقييم من قبل الشيخ أ. محمد شايعو.'
          : 'Recitation practice saved successfully and queued for review by Ustadh Muhammad Shaya\'u.'
      );
    } catch (err: unknown) {
      const error = err as { message?: string };
      console.error('Submission failed:', err);
      setSubmissionStatus('error');
      setStatusMessage(
        error.message ||
        (language === 'ar'
          ? 'تعذر حفظ التسجيل على الخادم. يرجى المحاولة مرة أخرى.'
          : 'Failed to save recording to the server. Please try again.')
      );
    }
  };

  // -------------------------------------------------------------------------
  // Delete Recording (Student Self-Management & Retention Control)
  // -------------------------------------------------------------------------
  const handleDeleteAttempt = async (attemptId: string) => {
    setIsDeletingId(attemptId);
    try {
      const token = user?.token || localStorage.getItem('almillah_auth_token');
      const res = await fetch(`/api/student/practice-attempts/${attemptId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to delete practice recording.');
      }

      setPracticeAttempts(prev => prev.filter(a => a.id !== attemptId));
      if (playingAttemptId === attemptId) {
        setPlayingAttemptId(null);
        if (attemptAudioRef.current) {
          attemptAudioRef.current.pause();
        }
      }
    } catch (err: unknown) {
      const error = err as { message?: string };
      alert(error.message || 'Error deleting practice recording');
    } finally {
      setIsDeletingId(null);
    }
  };

  // Preview Audio Controller
  const togglePlayPreview = () => {
    if (!previewAudioRef.current) return;
    if (isPlayingPreview) {
      previewAudioRef.current.pause();
      setIsPlayingPreview(false);
    } else {
      previewAudioRef.current.play().catch(console.error);
      setIsPlayingPreview(true);
    }
  };

  // Attempt Audio Controller
  const togglePlayAttempt = (attempt: RecitationPracticeAttempt) => {
    if (playingAttemptId === attempt.id) {
      if (attemptAudioRef.current) {
        attemptAudioRef.current.pause();
      }
      setPlayingAttemptId(null);
    } else {
      setPlayingAttemptId(attempt.id);
      if (attemptAudioRef.current && attempt.audioUrl) {
        attemptAudioRef.current.src = attempt.audioUrl;
        attemptAudioRef.current.play().catch(console.error);
      }
    }
  };

  return (
    <div className="space-y-6">

      {/* =========================================================================
          1. HEADER & INTRODUCTORY BANNER (REALISTIC, HONEST AI STAGE FRAMING)
          ========================================================================= */}
      <div className={`p-5 sm:p-6 rounded-3xl border shadow-lg relative overflow-hidden transition-all ${
        isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
      }`}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#df9b52] to-[#854d2b] text-white flex items-center justify-center shadow-md shrink-0">
              <Mic className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold font-serif text-current">
                  {language === 'ar' ? 'مختبر تسجيل وتدريب التلاوة' : 'AI Recitation Tutor Recording Studio'}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#df9b52]/15 text-[#854d2b] dark:text-[#f7cb8b] border border-[#df9b52]/30">
                  {language === 'ar' ? 'تسجيل معتمد' : 'Verified Recording'}
                </span>
              </div>
              <p className="text-xs text-[#8c7464] dark:text-[#c4a694] mt-0.5">
                {language === 'ar'
                  ? 'سجّل تلاوتك للآيات المقررة، استمع إليها بدقة، وأرسلها لمراجعة المعلم والتقييم.'
                  : 'Record your recitation for assigned ayahs, listen back, and submit for teacher evaluation.'}
              </p>
            </div>
          </div>

          {/* Privacy & Microphone Info Button */}
          <button
            type="button"
            onClick={() => setShowPermissionModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-[#ebdcd0] dark:border-[#3d2516] hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer text-[#8c7464] dark:text-[#c4a694]"
          >
            <Shield className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{language === 'ar' ? 'إذن الميكروفون والخصوصية' : 'Microphone & Privacy Policy'}</span>
          </button>
        </div>

        {/* Honest Assessment Stage Notice */}
        <div className="mt-4 p-3 rounded-2xl bg-[#df9b52]/10 border border-[#df9b52]/25 flex items-start gap-2.5 text-xs text-[#854d2b] dark:text-[#f7cb8b]">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#df9b52]" />
          <div>
            <span className="font-bold">
              {language === 'ar' ? 'مرحلة التسجيل والتوثيق المعتمدة:' : 'Audio Recording & Student Ledger Stage:'}
            </span>
            <span className="opacity-90 block sm:inline sm:ml-1 rtl:sm:mr-1">
              {language === 'ar'
                ? 'يتم حفظ تسجيلاتك بدقة وربطها برقمك الأكاديمي. يتم إرسال المحاولات للشيخ أ. محمد شايعو للاعتماد والتوجيه، تمهيداً لمحرك التقييم الصوتي الآلي.'
                : 'Your practice recitations are recorded and linked to your student ledger for teacher review by Ustadh Muhammad Shaya\'u prior to automated AI scoring engine integration.'}
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. PASSAGE SELECTION & CONFIGURATION
          ========================================================================= */}
      <div className={`p-5 sm:p-6 rounded-3xl border shadow-lg ${
        isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
      }`}>
        <div className="flex items-center justify-between border-b border-[#ebdcd0]/60 dark:border-[#3d2516]/60 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#df9b52]" />
            <h3 className="font-bold text-sm sm:text-base text-current">
              {language === 'ar' ? 'تحديد المقطع القرآني للتلاوة' : 'Select Qur’anic Passage'}
            </h3>
          </div>

          {/* Quick sync with active weekly target */}
          {activeTarget && (
            <button
              type="button"
              onClick={() => {
                const r = activeTarget.ranges?.[0];
                if (r) {
                  setSelectedSurahNumber(r.surahNumber);
                  setStartAyah(r.startAyah);
                  setEndAyah(r.endAyah);
                }
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-[#df9b52] hover:bg-[#df9b52]/10 transition cursor-pointer"
            >
              <Bookmark className="h-3 w-3" />
              <span>{language === 'ar' ? 'تطبيق الواجب الأسبوعي الحالي' : 'Use Current Weekly Target'}</span>
            </button>
          )}
        </div>

        {/* Input Fields Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          
          {/* Surah Dropdown */}
          <div>
            <label className="block text-xs font-bold text-[#8c7464] dark:text-[#c4a694] mb-1">
              {language === 'ar' ? 'السورة المباركة' : 'Surah'}
            </label>
            <select
              value={selectedSurahNumber}
              disabled={recordingState !== 'idle' && recordingState !== 'stopped'}
              onChange={(e) => {
                const sNum = parseInt(e.target.value, 10);
                setSelectedSurahNumber(sNum);
                const s = getSurahByNumber(sNum);
                setStartAyah(1);
                setEndAyah(Math.min(10, s?.ayahCount || 10));
              }}
              className={`w-full px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                isDark 
                  ? 'bg-[#22150e] border-[#442817] text-[#faedd9] focus:border-[#df9b52]' 
                  : 'bg-[#faf7f3] border-[#ebdcd0] text-[#1b110b] focus:border-[#df9b52]'
              }`}
            >
              {VERIFIED_SURAHS.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.name} ({s.arabicName}) • {s.ayahCount} {language === 'ar' ? 'آية' : 'ayahs'}
                </option>
              ))}
            </select>
          </div>

          {/* Start Ayah */}
          <div>
            <label className="block text-xs font-bold text-[#8c7464] dark:text-[#c4a694] mb-1">
              {language === 'ar' ? 'من الآية' : 'Start Ayah'}
            </label>
            <input
              type="number"
              min={1}
              max={currentSurah.ayahCount}
              value={startAyah}
              disabled={recordingState !== 'idle' && recordingState !== 'stopped'}
              onChange={(e) => {
                const val = Math.max(1, Math.min(currentSurah.ayahCount, parseInt(e.target.value || '1', 10)));
                setStartAyah(val);
                if (val > endAyah) setEndAyah(val);
              }}
              className={`w-full px-3 py-2 rounded-xl text-xs font-medium border transition ${
                isDark 
                  ? 'bg-[#22150e] border-[#442817] text-[#faedd9] focus:border-[#df9b52]' 
                  : 'bg-[#faf7f3] border-[#ebdcd0] text-[#1b110b] focus:border-[#df9b52]'
              }`}
            />
          </div>

          {/* End Ayah */}
          <div>
            <label className="block text-xs font-bold text-[#8c7464] dark:text-[#c4a694] mb-1">
              {language === 'ar' ? 'إلى الآية' : 'End Ayah'}
            </label>
            <input
              type="number"
              min={startAyah}
              max={currentSurah.ayahCount}
              value={endAyah}
              disabled={recordingState !== 'idle' && recordingState !== 'stopped'}
              onChange={(e) => {
                const val = Math.max(startAyah, Math.min(currentSurah.ayahCount, parseInt(e.target.value || '1', 10)));
                setEndAyah(val);
              }}
              className={`w-full px-3 py-2 rounded-xl text-xs font-medium border transition ${
                isDark 
                  ? 'bg-[#22150e] border-[#442817] text-[#faedd9] focus:border-[#df9b52]' 
                  : 'bg-[#faf7f3] border-[#ebdcd0] text-[#1b110b] focus:border-[#df9b52]'
              }`}
            />
          </div>

        </div>

        {/* Selected Metadata Badges */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-[#ebdcd0]/40 dark:border-[#3d2516]/40 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-black/20 text-[#8c7464] dark:text-[#c4a694] font-medium">
            {language === 'ar' ? 'مجموع الآيات:' : 'Total Ayahs:'} <strong className="text-current">{passage.totalAyahs}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-black/20 text-[#8c7464] dark:text-[#c4a694] font-medium">
            {language === 'ar' ? 'مصحف المدينة (ص):' : 'Madinah Page:'} <strong className="text-[#df9b52]">{getPageForAyah(selectedSurahNumber, startAyah)}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-black/20 text-[#8c7464] dark:text-[#c4a694] font-medium">
            {language === 'ar' ? 'الجزء:' : 'Juz:'} <strong className="text-current">{currentSurah.juzNumber}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-black/20 text-[#8c7464] dark:text-[#c4a694] font-medium">
            {language === 'ar' ? 'مكان النزول:' : 'Revelation:'} <strong className="text-current">{currentSurah.revelationType === 'Meccan' ? (language === 'ar' ? 'مكية' : 'Meccan') : (language === 'ar' ? 'مدنية' : 'Medinan')}</strong>
          </span>
        </div>
      </div>

      {/* =========================================================================
          3. EXACT QUR'ANIC PASSAGE DISPLAY (ARABIC UTHMANIC CALLIGRAPHY)
          ========================================================================= */}
      <div className={`p-6 sm:p-8 rounded-3xl border shadow-xl relative overflow-hidden transition-all ${
        isDark ? 'bg-[#150d08] border-[#3d2516]' : 'bg-[#fffdfa] border-[#e8dacd]'
      }`}>
        
        {/* Decorative Mushaf Header Frame */}
        <div className="text-center pb-4 border-b border-[#df9b52]/30 mb-6">
          <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#df9b52]/15 text-[#854d2b] dark:text-[#f7cb8b] text-xs font-bold mb-2">
            <span>سُورَةُ {passage.surahArabicName}</span>
            <span>•</span>
            <span>الآيات {toArabicNumeral(passage.ayahStart)} – {toArabicNumeral(passage.ayahEnd)}</span>
          </div>

          {/* Basmalah */}
          {passage.hasBismillah && (
            <h4 className="font-serif text-xl sm:text-2xl text-[#854d2b] dark:text-[#f7cb8b] tracking-wider pt-2 font-medium">
              {passage.bismillahText}
            </h4>
          )}
        </div>

        {/* Verses Container */}
        <div 
          dir="rtl"
          className="text-right font-serif text-xl sm:text-2xl md:text-3xl leading-[2.6] sm:leading-[2.8] text-[#1b110b] dark:text-[#faedd9] selection:bg-[#df9b52]/30 px-2 sm:px-4"
        >
          {passage.ayahs.map((ayah) => (
            <span key={ayah.ayahNumber} className="inline transition-colors hover:text-[#df9b52]">
              {ayah.arabicText}
              <span className="inline-flex items-center justify-center mx-1.5 px-1 text-sm sm:text-base font-bold text-[#df9b52] select-none align-middle font-sans">
                ﴿{toArabicNumeral(ayah.ayahNumber)}﴾
              </span>
            </span>
          ))}
        </div>

        {/* Bottom Mushaf Border Note */}
        <div className="mt-6 pt-4 border-t border-[#ebdcd0]/40 dark:border-[#3d2516]/40 flex items-center justify-between text-[11px] text-[#8c7464] dark:text-[#c4a694]">
          <span>{language === 'ar' ? 'مصحف مجمع الملك فهد لطباعة المصحف الشريف' : 'King Fahd Complex Madinah Mushaf Edition (604 Pages)'}</span>
          <span className="font-mono">صفحة {getPageForAyah(selectedSurahNumber, startAyah)}</span>
        </div>
      </div>

      {/* =========================================================================
          4. AUDIO RECORDING CONSOLE & CONTROLS
          ========================================================================= */}
      <div className={`p-6 sm:p-7 rounded-3xl border shadow-xl relative transition-all ${
        isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
      }`}>
        
        {/* Error Notification Alert */}
        {recordError && (
          <div className="mb-5 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-bold">{language === 'ar' ? 'تنبيه التسجيل:' : 'Recording Error:'}</span> {recordError}
            </div>
            <button
              type="button"
              onClick={() => setRecordError(null)}
              className="text-red-500 hover:text-red-700 font-bold ml-2 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Live Audio Meter & Status Ring */}
        <div className="flex flex-col items-center justify-center py-4">
          
          {/* Recording Status Indicator */}
          <div className="flex items-center gap-2 mb-3">
            {recordingState === 'recording' && (
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
            )}
            {recordingState === 'paused' && (
              <span className="h-3 w-3 rounded-full bg-amber-500"></span>
            )}
            {recordingState === 'stopped' && (
              <span className="h-3 w-3 rounded-full bg-emerald-500"></span>
            )}
            {recordingState === 'idle' && (
              <span className="h-3 w-3 rounded-full bg-[#8c7464]"></span>
            )}

            <span className="text-xs font-bold uppercase tracking-wider text-[#8c7464] dark:text-[#c4a694]">
              {recordingState === 'idle' && (language === 'ar' ? 'جاهز للتسجيل' : 'Ready to Record')}
              {recordingState === 'recording' && (language === 'ar' ? 'جارٍ تسجيل التلاوة...' : 'Recording in Progress...')}
              {recordingState === 'paused' && (language === 'ar' ? 'التسجيل متوقف مؤقتاً' : 'Recording Paused')}
              {recordingState === 'stopped' && (language === 'ar' ? 'تم اكتمال التسجيل (جاهز للمراجعة)' : 'Recording Completed (Ready to Review)')}
            </span>
          </div>

          {/* Timer Display */}
          <div className="text-4xl sm:text-5xl font-mono font-black text-[#1b110b] dark:text-[#faedd9] tracking-tight mb-4">
            {formatTime(recordingDuration)}
          </div>

          {/* Visual Decibel Volume Bar (active when recording) */}
          {recordingState === 'recording' && (
            <div className="w-full max-w-xs mb-5 space-y-1">
              <div className="flex items-center justify-between text-[10px] text-[#8c7464] dark:text-[#c4a694] font-medium">
                <span className="flex items-center gap-1">
                  <Volume2 className="h-3 w-3 text-[#df9b52]" />
                  {language === 'ar' ? 'مستوى الصوت المباشر' : 'Live Audio Level'}
                </span>
                <span>{audioLevel}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 via-[#df9b52] to-red-500 transition-all duration-75"
                  style={{ width: `${Math.max(5, audioLevel)}%` }}
                />
              </div>
            </div>
          )}

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 w-full max-w-md">
            
            {/* 1. START RECORDING (Idle state) */}
            {recordingState === 'idle' && (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-700 hover:to-rose-800 text-white font-bold text-sm shadow-lg hover:shadow-red-600/30 transition-all transform active:scale-95 cursor-pointer min-w-[200px]"
              >
                <Mic className="h-5 w-5 animate-pulse" />
                <span>{language === 'ar' ? 'بدء تسجيل التلاوة' : 'Start Recording'}</span>
              </button>
            )}

            {/* 2. RECORDING CONTROLS (Recording state) */}
            {recordingState === 'recording' && (
              <>
                <button
                  type="button"
                  onClick={pauseRecording}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold text-xs transition cursor-pointer min-h-[44px]"
                >
                  <Pause className="h-4 w-4" />
                  <span>{language === 'ar' ? 'إيقاف مؤقت' : 'Pause'}</span>
                </button>

                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-md transition cursor-pointer min-h-[44px]"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>{language === 'ar' ? 'إنهاء التسجيل' : 'Stop Recording'}</span>
                </button>
              </>
            )}

            {/* 3. PAUSED CONTROLS (Paused state) */}
            {recordingState === 'paused' && (
              <>
                <button
                  type="button"
                  onClick={resumeRecording}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition cursor-pointer min-h-[44px]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{language === 'ar' ? 'استئناف' : 'Resume'}</span>
                </button>

                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-md transition cursor-pointer min-h-[44px]"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>{language === 'ar' ? 'إنهاء التسجيل' : 'Stop Recording'}</span>
                </button>
              </>
            )}

            {/* 4. RE-RECORD (When stopped) */}
            {recordingState === 'stopped' && (
              <button
                type="button"
                onClick={resetRecording}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#ebdcd0] dark:border-[#3d2516] hover:bg-black/5 dark:hover:bg-white/5 text-[#8c7464] dark:text-[#c4a694] font-bold text-xs transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? 'إعادة التسجيل من البداية' : 'Re-record'}</span>
              </button>
            )}

          </div>
        </div>

        {/* =========================================================================
            5. RECORDING PREVIEW & SUBMISSION (WHEN STOPPED)
            ========================================================================= */}
        {recordingState === 'stopped' && recordedAudioUrl && (
          <div className="mt-6 pt-6 border-t border-[#ebdcd0]/60 dark:border-[#3d2516]/60 space-y-4">
            
            <h4 className="font-bold text-xs text-[#8c7464] dark:text-[#c4a694] uppercase tracking-wider">
              {language === 'ar' ? 'معاينة التسجيل الصوتي قبل الإرسال' : 'Listen & Review Recording Before Submission'}
            </h4>

            {/* Audio Player Component */}
            <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 ${
              isDark ? 'bg-[#22150e] border-[#442817]' : 'bg-[#faf7f3] border-[#ebdcd0]'
            }`}>
              
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={togglePlayPreview}
                  className="w-11 h-11 rounded-full bg-[#df9b52] hover:bg-[#c9873d] text-[#1b110b] flex items-center justify-center shadow-md transition transform active:scale-95 cursor-pointer shrink-0"
                >
                  {isPlayingPreview ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="h-5 w-5 fill-current ml-0.5 rtl:mr-0.5" />
                  )}
                </button>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-current">
                      {passage.surahName} ({passage.surahArabicName})
                    </span>
                    <span className="text-[10px] text-[#8c7464] dark:text-[#c4a694]">
                      {language === 'ar' ? 'الآيات' : 'Ayahs'} {passage.ayahStart}–{passage.ayahEnd}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#8c7464] dark:text-[#c4a694]">
                    {formatTime(previewCurrentTime)} / {formatTime(recordingDuration)}
                  </span>
                </div>
              </div>

              {/* Native Hidden Audio Element */}
              <audio
                ref={previewAudioRef}
                src={recordedAudioUrl}
                onTimeUpdate={(e) => {
                  const audio = e.currentTarget;
                  setPreviewCurrentTime(audio.currentTime);
                  if (audio.duration) {
                    setPreviewProgress((audio.currentTime / audio.duration) * 100);
                  }
                }}
                onEnded={() => {
                  setIsPlayingPreview(false);
                  setPreviewCurrentTime(0);
                  setPreviewProgress(0);
                }}
              />

              {/* Timeline Scrubber */}
              <div className="w-full sm:flex-1 max-w-xs">
                <div 
                  className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 cursor-pointer overflow-hidden"
                  onClick={(e) => {
                    if (previewAudioRef.current && previewAudioRef.current.duration) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const clickPos = (e.clientX - rect.left) / rect.width;
                      previewAudioRef.current.currentTime = clickPos * previewAudioRef.current.duration;
                    }
                  }}
                >
                  <div
                    className="h-full bg-[#df9b52] rounded-full transition-all duration-75"
                    style={{ width: `${previewProgress}%` }}
                  />
                </div>
              </div>

              {/* Status Badge */}
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-3 py-1 rounded-full border border-emerald-500/25 shrink-0">
                {language === 'ar' ? 'تسجيل صالح' : 'Valid Audio'}
              </span>

            </div>

            {/* Notes Input for Teacher */}
            <div>
              <label className="block text-xs font-bold text-[#8c7464] dark:text-[#c4a694] mb-1">
                {language === 'ar' ? 'ملاحظة خاصة للشيخ أ. محمد شايعو (اختياري)' : 'Student Notes for Ustadh (Optional)'}
              </label>
              <input
                type="text"
                value={studentNotes}
                onChange={(e) => setStudentNotes(e.target.value)}
                placeholder={
                  language === 'ar'
                    ? 'مثال: ركّزتُ على القلقلة والمدود، أرجو مراجعة الآية ٦...'
                    : 'e.g. Practiced tajweed rules and qalqalah, please review verse 6...'
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-medium border transition ${
                  isDark 
                    ? 'bg-[#22150e] border-[#442817] text-[#faedd9] focus:border-[#df9b52]' 
                    : 'bg-[#faf7f3] border-[#ebdcd0] text-[#1b110b] focus:border-[#df9b52]'
                }`}
              />
            </div>

            {/* Submit Button & AI Assessment Actions */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
              
              {/* Submission State Messaging */}
              <div className="text-xs">
                {submissionStatus === 'submitting' && (
                  <span className="flex items-center gap-1.5 text-[#df9b52] font-bold">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    {statusMessage}
                  </span>
                )}
                {submissionStatus === 'submitted' && (
                  <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold">
                    <CheckCircle2 className="h-4 w-4" />
                    {statusMessage}
                  </span>
                )}
                {submissionStatus === 'error' && (
                  <span className="flex items-center gap-1.5 text-red-600 dark:text-red-400 font-bold">
                    <AlertTriangle className="h-4 w-4" />
                    {statusMessage}
                  </span>
                )}
                {assessmentError && (
                  <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold">
                    <AlertTriangle className="h-4 w-4" />
                    {assessmentError}
                  </span>
                )}
              </div>

              {/* Actions: Run AI Assessment & Submit to Teacher */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isAssessing}
                  onClick={handleAssessCurrentRecording}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shadow-md transition cursor-pointer min-h-[40px] bg-gradient-to-r from-[#df9b52] to-[#854d2b] hover:from-[#c9873d] hover:to-[#6f3f22] text-white disabled:opacity-50"
                >
                  {isAssessing ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  <span>
                    {isAssessing
                      ? (language === 'ar' ? 'جارٍ تحليل ومطابقة التلاوة مع المصحف...' : 'Aligning Speech with Canonical Text...')
                      : (language === 'ar' ? 'تقييم الحفظ الفوري بالذكاء الاصطناعي' : 'Evaluate Memorization with AI')}
                  </span>
                </button>

                {/* Submit for Teacher Review */}
                <button
                  type="button"
                  disabled={submissionStatus === 'submitting' || submissionStatus === 'submitted'}
                  onClick={handleSubmitRecording}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shadow-md transition cursor-pointer min-h-[40px] ${
                    submissionStatus === 'submitted'
                      ? 'bg-emerald-600 text-white cursor-default'
                      : 'bg-neutral-800 hover:bg-neutral-900 text-white dark:bg-[#3d2516] dark:hover:bg-[#52321e]'
                  }`}
                >
                  {submissionStatus === 'submitting' ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <UploadCloud className="h-4 w-4" />
                  )}
                  <span>
                    {submissionStatus === 'submitted'
                      ? (language === 'ar' ? 'تم الإرسال بنجاح' : 'Submitted for Review')
                      : (language === 'ar' ? 'حفظ وإرسال للشيخ أ. محمد شايعو' : 'Submit to Teacher')}
                  </span>
                </button>
              </div>

            </div>

            {/* Recitation Assessment Detailed Interactive Report */}
            {currentAssessment && (
              <div className="mt-6 pt-6 border-t border-[#ebdcd0] dark:border-[#3d2516]">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-[#df9b52]" />
                    <h4 className="font-bold text-sm sm:text-base font-serif">
                      {language === 'ar' ? 'تقرير تقييم الحفظ ومطابقة الرسم العثماني' : 'AI Memorization Assessment & Canonical Text Alignment'}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentAssessment(null)}
                    className="text-xs text-[#8c7464] dark:text-[#c4a694] hover:underline cursor-pointer"
                  >
                    {language === 'ar' ? 'إغلاق التقرير' : 'Close Report'}
                  </button>
                </div>

                <RecitationAssessmentViewer
                  assessment={currentAssessment}
                  onRetryRecording={resetRecording}
                  onJumpToAudioTimestamp={(seconds) => {
                    if (previewAudioRef.current) {
                      previewAudioRef.current.currentTime = seconds;
                      previewAudioRef.current.play().catch(console.error);
                      setIsPlayingPreview(true);
                    }
                  }}
                  onTajweedUpdated={(updated) => {
                    setCurrentAssessment(prev => prev ? { ...prev, tajweed: updated } : null);
                  }}
                  onSpokenFeedbackUpdated={(updatedSpoken) => {
                    setCurrentAssessment(prev => prev ? { ...prev, spokenFeedback: updatedSpoken } : null);
                  }}
                />
              </div>
            )}

          </div>
        )}

        {/* Background Noise & Troubleshooting Accordion */}
        <div className="mt-6 pt-4 border-t border-[#ebdcd0]/40 dark:border-[#3d2516]/40">
          <button
            type="button"
            onClick={() => setIsNoiseTipsOpen(prev => !prev)}
            className="flex items-center justify-between w-full text-xs font-bold text-[#8c7464] dark:text-[#c4a694] hover:text-[#df9b52] transition cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <HelpCircle className="h-3.5 w-3.5 text-[#df9b52]" />
              {language === 'ar' ? 'إرشادات التلاوة الصافية وتفادي الضوضاء المحيطة' : 'Tips for Clear Recitation & Background Noise Reduction'}
            </span>
            {isNoiseTipsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {isNoiseTipsOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-3 p-3.5 rounded-2xl bg-black/5 dark:bg-black/20 text-xs text-[#8c7464] dark:text-[#c4a694] space-y-2"
            >
              <div className="flex items-start gap-2">
                <span className="text-[#df9b52] font-black">١.</span>
                <span>{language === 'ar' ? 'التسجيل في بيئة هادئة خالية من المراوح وأصوات الأجهزة للحصول على تلاوة نقية.' : 'Recite in a quiet room away from loud fans, traffic, or echo.'}</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-[#df9b52] font-black">٢.</span>
                <span>{language === 'ar' ? 'الحفاظ على مسافة ١٥ إلى ٢٠ سم بين فمك والميكروفون لتجنب تشويش الهواء عند مخارج الحروف.' : 'Maintain a 15–20 cm distance from the microphone to prevent breath pop.'}</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-[#df9b52] font-black">٣.</span>
                <span>{language === 'ar' ? 'يتم تفعيل خاصية إلغاء الصدى وتقليل الضجيج تلقائياً في المتصفح.' : 'Built-in browser noise suppression and echo cancellation are automatically active.'}</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-[#df9b52] font-black">٤.</span>
                <span>{language === 'ar' ? 'إذا كان الصوت منخفضاً، تأكد من رفع مستوى صوت إدخال الميكروفون في إعدادات جهازك.' : 'If voice volume is low, raise your microphone input gain in device settings.'}</span>
              </div>
            </motion.div>
          )}
        </div>

      </div>

      {/* =========================================================================
          6. SAVED PRACTICE ATTEMPTS LEDGER (STUDENT ISOLATED DATA)
          ========================================================================= */}
      <div className={`p-5 sm:p-6 rounded-3xl border shadow-lg ${
        isDark ? 'bg-[#180f0a] border-[#3d2516]' : 'bg-white border-[#ebdcd0]'
      }`}>
        <div className="flex items-center justify-between border-b border-[#ebdcd0]/60 dark:border-[#3d2516]/60 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <FileAudio className="h-4 w-4 text-[#df9b52]" />
            <h3 className="font-bold text-sm sm:text-base text-current">
              {language === 'ar' ? 'سجل محاولات وتدريبات الطالب الخاصة' : 'Student Private Practice Recordings Ledger'}
            </h3>
          </div>
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-black/5 dark:bg-black/20 text-[#8c7464] dark:text-[#c4a694]">
            {practiceAttempts.length} {language === 'ar' ? 'تسجيلات' : 'recordings'}
          </span>
        </div>

        {/* Global hidden audio player for attempt playback */}
        <audio
          ref={attemptAudioRef}
          onEnded={() => setPlayingAttemptId(null)}
        />

        {practiceAttempts.length === 0 ? (
          <div className="py-8 text-center text-[#8c7464] dark:text-[#c4a694] text-xs">
            {language === 'ar'
              ? 'لم تقم بتسجيل أي محاولات بعد. ابدأ تسجيل أول مقطع قرآني من الأعلى!'
              : 'No practice recordings yet. Start your first recitation attempt above!'}
          </div>
        ) : (
          <div className="space-y-3">
            {practiceAttempts.map((attempt) => (
              <div
                key={attempt.id}
                className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
                  isDark ? 'bg-[#22150e]/60 border-[#442817]' : 'bg-[#faf7f3] border-[#ebdcd0]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  
                  {/* Left: Attempt Details & Play Button */}
                  <div className="flex items-center gap-3">
                    {attempt.audioUrl && (
                      <button
                        type="button"
                        onClick={() => togglePlayAttempt(attempt)}
                        className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
                          playingAttemptId === attempt.id
                            ? 'bg-red-600 text-white shadow-md'
                            : 'bg-[#df9b52] hover:bg-[#c9873d] text-[#1b110b]'
                        }`}
                      >
                        {playingAttemptId === attempt.id ? (
                          <Square className="h-4 w-4 fill-current" />
                        ) : (
                          <Play className="h-4 w-4 fill-current ml-0.5 rtl:mr-0.5" />
                        )}
                      </button>
                    )}

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs sm:text-sm text-current">
                          {language === 'ar' ? `سورة ${attempt.surahArabicName}` : `Surah ${attempt.surahName}`}
                        </span>
                        <span className="text-[11px] font-medium text-[#8c7464] dark:text-[#c4a694]">
                          ({language === 'ar' ? 'الآيات' : 'Ayahs'} {attempt.ayahStart}–{attempt.ayahEnd})
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/5 dark:bg-black/20 text-[#8c7464] dark:text-[#c4a694]">
                          {formatTime(attempt.durationSeconds)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#8c7464] dark:text-[#c4a694]">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(attempt.recordedAt).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                        <span>•</span>
                        <span>{language === 'ar' ? 'مصحف المدينة ص' : 'Madinah Page'} {attempt.startPage}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Status Badge & Actions */}
                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                    
                    {/* AI Assessment Result Badge & Toggle */}
                    {attempt.assessment ? (
                      <button
                        type="button"
                        onClick={() => setExpandedAttemptAssessmentId(prev => prev === attempt.id ? null : attempt.id)}
                        className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3 text-[#df9b52]" />
                        <span>
                          {language === 'ar'
                            ? `تقييم الحفظ: ${attempt.assessment.overallAccuracy}%`
                            : `AI Score: ${attempt.assessment.overallAccuracy}%`}
                        </span>
                        <ChevronDown className={`h-3 w-3 transition-transform ${expandedAttemptAssessmentId === attempt.id ? 'rotate-180' : ''}`} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isAssessing}
                        onClick={() => handleAssessSavedAttempt(attempt)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#df9b52]/15 text-[#854d2b] dark:text-[#df9b52] border border-[#df9b52]/30 hover:bg-[#df9b52]/25 transition cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{language === 'ar' ? 'تقييم الحفظ' : 'Assess with AI'}</span>
                      </button>
                    )}

                    {/* Status Badge */}
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                      attempt.status === 'submitted_for_review'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        : attempt.status === 'reviewed'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                        : 'bg-black/5 text-[#8c7464] dark:text-[#c4a694] border-black/10'
                    }`}>
                      <Radio className="h-2.5 w-2.5 animate-pulse text-[#df9b52]" />
                      <span>{language === 'ar' ? attempt.statusLabelAr : attempt.statusLabelEn}</span>
                    </span>

                    {/* Delete Attempt Button */}
                    <button
                      type="button"
                      disabled={isDeletingId === attempt.id}
                      onClick={() => {
                        if (window.confirm(language === 'ar' ? 'هل أنت متأكد من حذف هذا التسجيل؟' : 'Are you sure you want to delete this practice recording?')) {
                          handleDeleteAttempt(attempt.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 transition cursor-pointer"
                      title={language === 'ar' ? 'حذف التسجيل' : 'Delete Recording'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>

                  </div>

                </div>

                {/* Notes or Teacher Feedback */}
                {(attempt.notes || attempt.teacherFeedback) && (
                  <div className="mt-2.5 pt-2 border-t border-[#ebdcd0]/40 dark:border-[#3d2516]/40 text-xs space-y-1">
                    {attempt.notes && (
                      <p className="text-[#8c7464] dark:text-[#c4a694]">
                        <strong>{language === 'ar' ? 'ملاحظة الطالب:' : 'Student Note:'}</strong> {attempt.notes}
                      </p>
                    )}
                    {attempt.teacherFeedback && (
                      <p className="text-emerald-600 dark:text-emerald-400 font-medium">
                        <strong>{language === 'ar' ? 'توجيه الشيخ أ. محمد شايعو:' : 'Teacher Feedback:'}</strong> {attempt.teacherFeedback}
                      </p>
                    )}
                  </div>
                )}

                {/* Expandable Assessment Report in Ledger */}
                {expandedAttemptAssessmentId === attempt.id && attempt.assessment && (
                  <div className="mt-4 pt-4 border-t border-[#ebdcd0] dark:border-[#3d2516]">
                    <RecitationAssessmentViewer
                      assessment={attempt.assessment}
                      onJumpToAudioTimestamp={(seconds) => {
                        if (attemptAudioRef.current && attempt.audioUrl) {
                          attemptAudioRef.current.src = attempt.audioUrl;
                          attemptAudioRef.current.currentTime = seconds;
                          attemptAudioRef.current.play().catch(console.error);
                          setPlayingAttemptId(attempt.id);
                        }
                      }}
                      onTajweedUpdated={(updated) => {
                        setPracticeAttempts(prev =>
                          prev.map(a => {
                            if (a.id === attempt.id) {
                              return {
                                ...a,
                                tajweedAssessment: updated,
                                assessment: a.assessment ? { ...a.assessment, tajweed: updated } : undefined
                              };
                            }
                            return a;
                          })
                        );
                      }}
                      onSpokenFeedbackUpdated={(updatedSpoken) => {
                        setPracticeAttempts(prev =>
                          prev.map(a => {
                            if (a.id === attempt.id) {
                              return {
                                ...a,
                                spokenFeedback: updatedSpoken,
                                assessment: a.assessment ? { ...a.assessment, spokenFeedback: updatedSpoken } : undefined
                              };
                            }
                            return a;
                          })
                        );
                      }}
                    />
                  </div>
                )}

              </div>
            ))}
          </div>
        )}
      </div>

      {/* =========================================================================
          7. PERMISSION & PRIVACY MODAL
          ========================================================================= */}
      <AnimatePresence>
        {showPermissionModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`max-w-lg w-full rounded-3xl p-6 border shadow-2xl ${
                isDark ? 'bg-[#180f0a] border-[#3d2516] text-[#faedd9]' : 'bg-white border-[#ebdcd0] text-[#1b110b]'
              }`}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 rounded-2xl bg-[#df9b52]/20 text-[#df9b52]">
                  <Shield className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-current">
                    {language === 'ar' ? 'سياسة إذن الميكروفون والخصوصية' : 'Microphone Permission & Privacy Policy'}
                  </h3>
                  <p className="text-xs text-[#8c7464] dark:text-[#c4a694]">
                    {language === 'ar' ? 'أكاديمية المِلَّة الإسلامية • الصف الخامس' : 'Al-Millah Islamic Academy • Class Five'}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-xs text-[#7c695d] dark:text-[#c4a694] leading-relaxed">
                <div className="p-3 rounded-xl bg-black/5 dark:bg-black/20">
                  <h4 className="font-bold text-[#854d2b] dark:text-[#f7cb8b] mb-1">
                    {language === 'ar' ? 'لماذا نحتاج إلى إذن الميكروفون؟' : 'Why is Microphone Access Needed?'}
                  </h4>
                  <p>
                    {language === 'ar'
                      ? 'يُستخدم الميكروفون حصرياً لتسجيل تلاوتك القرآنية حتى يتمكن معلمك (الشيخ أ. محمد شايعو) من الاستماع إلى أدائك وتقييم أحكام التجويد ومخارج الحروف.'
                      : 'The microphone is used exclusively to capture your Qur\'anic recitation practice so that your teacher (Ustadh Muhammad Shaya\'u) can review your tajweed, pronunciation, and flow.'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-black/20">
                  <h4 className="font-bold text-[#854d2b] dark:text-[#f7cb8b] mb-1">
                    {language === 'ar' ? 'سياسة الخصوصية والحفظ' : 'Privacy & Data Retention Controls'}
                  </h4>
                  <p>
                    {language === 'ar'
                      ? 'تسجيلاتك الصوتية خاصة بك وبمعلمك فقط. لا تتم مشاركتها مع أي طالب آخر. يمكنك حذف أي تسجيل في أي وقت عبر زر الحذف المخصص في سجلك.'
                      : 'Your voice recordings are strictly isolated and private to your account and your teacher. No other student can listen to your recordings. You retain full control to delete any practice attempt at any time.'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-black/20">
                  <h4 className="font-bold text-[#854d2b] dark:text-[#f7cb8b] mb-1">
                    {language === 'ar' ? 'كيفية تفعيل الميكروفون عند الرفض' : 'How to Re-enable if Blocked'}
                  </h4>
                  <p>
                    {language === 'ar'
                      ? 'إذا قمت بالرفض بالخطأ، انقر على أيقونة القفل أو الإعدادات بجانب رابط الموقع في شريط العنوان، واختر "السماح بالميكروفون" ثم قم بتحديث الصفحة.'
                      : 'If blocked, tap the lock or settings icon next to the URL in your browser address bar, set Microphone to "Allow", and reload the page.'}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowPermissionModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-[#ebdcd0] dark:border-[#3d2516] hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer"
                >
                  {language === 'ar' ? 'فهمت ذلك' : 'Understood'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};
