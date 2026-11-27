import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Grid,
  Maximize2,
  Send,
  ShieldAlert,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { OptionKey, StudentSessionPayload } from '../types';
import { MathText } from './MathText';

interface ExamRunnerPageProps {
  token: string;
  initialSession: StudentSessionPayload;
  onSessionUpdate: (updated: StudentSessionPayload) => void;
  onSessionSuperseded: (message: string) => void;
}

export const ExamRunnerPage: React.FC<ExamRunnerPageProps> = ({
  token,
  initialSession,
  onSessionUpdate,
  onSessionSuperseded,
}) => {
  const [session, setSession] = useState<StudentSessionPayload>(initialSession);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, OptionKey>>(initialSession.answers || {});
  const [savingStatus, setSavingStatus] = useState<'IDLE' | 'SAVING' | 'SAVED' | 'ERROR'>('IDLE');
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(
    initialSession.serverNow - Date.now()
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (!initialSession.serverEndAt) return 0;
    return Math.max(0, Math.floor((initialSession.serverEndAt - initialSession.serverNow) / 1000));
  });
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [violationWarning, setViolationWarning] = useState<{
    message: string;
    count: number;
    max: number;
  } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(Boolean(document.fullscreenElement));
  const [imgErrorIds, setImgErrorIds] = useState<Record<number, boolean>>({});

  const lastViolationAtRef = useRef<number>(0);
  const autoSubmittedRef = useRef<boolean>(false);

  const questions = session.questions;
  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;

  const syncWithServer = useCallback(async () => {
    try {
      const res = await fetch('/api/student/session', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.status === 401 && data.code === 'SESSION_SUPERSEDED') {
        onSessionSuperseded(data.error || 'Sesi telah dibuka di perangkat lain.');
        return;
      }
      if (!res.ok) return;

      const typed = data as StudentSessionPayload;
      setClockOffsetMs(typed.serverNow - Date.now());
      setSession(typed);
      if (typed.status !== 'IN_PROGRESS') {
        onSessionUpdate(typed);
      }
    } catch {
      // Transient offline - timer keeps counting from offset
    }
  }, [token, onSessionUpdate, onSessionSuperseded]);

  const handleFinalSubmit = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/student/submit', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
        onSessionUpdate(data as StudentSessionPayload);
      } else if (res.status === 401 && data.code === 'SESSION_SUPERSEDED') {
        onSessionSuperseded(data.error);
      }
    } catch {
      setSubmitting(false);
    }
  }, [submitting, token, onSessionUpdate, onSessionSuperseded]);

  // Countdown tick synced with server clock offset
  useEffect(() => {
    const interval = setInterval(() => {
      if (!session.serverEndAt) return;
      const estimatedServerNow = Date.now() + clockOffsetMs;
      const secs = Math.max(0, Math.floor((session.serverEndAt - estimatedServerNow) / 1000));
      setRemainingSeconds(secs);

      if (secs <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleFinalSubmit();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [session.serverEndAt, clockOffsetMs, handleFinalSubmit]);

  // Periodic server sync every 15s (also acts as heartbeat for teacher monitoring)
  useEffect(() => {
    const interval = setInterval(() => {
      syncWithServer();
    }, 15000);
    return () => clearInterval(interval);
  }, [syncWithServer]);

  // Print block body class
  useEffect(() => {
    document.body.classList.add('exam-no-print');
    return () => {
      document.body.classList.remove('exam-no-print');
    };
  }, []);

  const reportViolation = useCallback(
    async (type: string, message: string) => {
      const now = Date.now();
      if (now - lastViolationAtRef.current < 1200) return;
      lastViolationAtRef.current = now;

      try {
        const res = await fetch('/api/student/violation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ type, message }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data.code === 'EXAM_ALREADY_FINISHED') {
            syncWithServer();
          }
          return;
        }
        if (data.autoSubmitted) {
          syncWithServer();
          return;
        }
        if (data.policy === 'WARN' || data.policy === 'AUTO_SUBMIT') {
          setViolationWarning({
            message,
            count: data.violationCount,
            max: data.maxViolations,
          });
        }
      } catch {
        // Ignore offline error during violation log
      }
    },
    [token, syncWithServer]
  );

  // Anti-cheat listeners (visibility, focus loss, copy/cut/paste, right-click, shortcuts, fullscreen)
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        reportViolation('TAB_SWITCH', 'Berpindah tab atau meminimalkan jendela ujian.');
      } else {
        syncWithServer();
      }
    };

    const onWindowBlur = () => {
      reportViolation('WINDOW_BLUR', 'Jendela ujian kehilangan fokus.');
    };

    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        reportViolation('FULLSCREEN_EXIT', 'Keluar dari mode layar penuh (fullscreen).');
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      reportViolation('RIGHT_CLICK', 'Mencoba membuka menu klik kanan.');
    };

    const onCopyCutPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      reportViolation('CLIPBOARD_ACTION', `Mencoba melakukan aksi ${e.type} pada halaman ujian.`);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      if (
        (ctrlOrMeta && ['c', 'x', 'v', 'p', 'a', 'u', 's'].includes(key)) ||
        e.key === 'F12' ||
        e.key === 'PrintScreen' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key))
      ) {
        e.preventDefault();
        reportViolation(
          'SHORTCUT_BLOCKED',
          `Menekan kombinasi tombol terlarang (${ctrlOrMeta ? 'Ctrl+' : ''}${e.key}).`
        );
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('copy', onCopyCutPaste);
    document.addEventListener('cut', onCopyCutPaste);
    document.addEventListener('paste', onCopyCutPaste);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('copy', onCopyCutPaste);
      document.removeEventListener('cut', onCopyCutPaste);
      document.removeEventListener('paste', onCopyCutPaste);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [reportViolation, syncWithServer]);

  const handleSelectOption = async (choice: OptionKey) => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    setAnswers((prev) => ({ ...prev, [qId]: choice }));
    setSavingStatus('SAVING');

    try {
      const res = await fetch('/api/student/answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ questionId: qId, choice }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'SESSION_SUPERSEDED') {
          onSessionSuperseded(data.error);
          return;
        }
        if (data.code === 'EXAM_TIME_EXPIRED' || data.code === 'EXAM_ALREADY_FINISHED') {
          syncWithServer();
          return;
        }
        setSavingStatus('ERROR');
        return;
      }
      setSavingStatus('SAVED');
    } catch {
      setSavingStatus('ERROR');
    }
  };

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const enterFullscreen = async () => {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Ignore if denied
      }
    }
  };

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Memuat soal ujian...</p>
      </div>
    );
  }

  const isLowTime = remainingSeconds <= 300;
  const isWarningTime = remainingSeconds <= 600 && remainingSeconds > 300;

  return (
    <div className="min-h-screen bg-white flex flex-col exam-protected-area">
      {/* Navy CBT Header */}
      <header className="sticky top-0 z-30 bg-[#0f294a] text-white border-b border-slate-800/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display font-bold text-sm sm:text-base tracking-tight truncate">
              SIMULASI UJIAN MATEMATIKA XI
            </h1>
            <p className="text-xs text-sky-200 truncate">
              {session.name} · {session.username} · {session.className}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isFullscreen && (
              <button
                type="button"
                onClick={enterFullscreen}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-sky-100 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Layar Penuh</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowMobileNav((v) => !v)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white"
            >
              <Grid className="w-3.5 h-3.5" />
              <span className="font-mono-tabular">{answeredCount}/30</span>
            </button>

            <div
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg border font-mono-tabular text-sm sm:text-base font-bold ${
                isLowTime
                  ? 'bg-red-600 border-red-400 text-white'
                  : isWarningTime
                  ? 'bg-amber-500 border-amber-300 text-slate-950'
                  : 'bg-sky-950/60 border-sky-400/40 text-white'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatTimer(remainingSeconds)}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main CBT Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Main Question Column */}
        <section className="lg:col-span-8 xl:col-span-9 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between min-h-[540px]">
          <div>
            {/* Question Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-6 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <span className="font-display font-bold text-base sm:text-lg text-[#0f294a] font-mono-tabular">
                  Soal No. {currentIndex + 1}
                </span>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  dari {questions.length} soal
                </span>
              </div>

              <div className="text-xs font-medium text-slate-500">
                {savingStatus === 'SAVING' && 'Menyimpan jawaban...'}
                {savingStatus === 'SAVED' && (
                  <span className="text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tersimpan di server
                  </span>
                )}
                {savingStatus === 'ERROR' && (
                  <span className="text-red-600">Gagal menyimpan, coba pilih ulang</span>
                )}
              </div>
            </div>

            {/* Question Diagram if present */}
            {currentQuestion.diagramUrl && (
              <div className="mb-6 p-4 bg-slate-50 border border-slate-200 rounded-lg flex justify-center">
                {!imgErrorIds[currentQuestion.id] ? (
                  <img
                    src={currentQuestion.diagramUrl}
                    alt={`Gambar pendukung soal nomor ${currentIndex + 1}`}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() =>
                      setImgErrorIds((prev) => ({ ...prev, [currentQuestion.id]: true }))
                    }
                    className="max-h-72 w-auto object-contain rounded"
                  />
                ) : (
                  <div className="py-8 px-4 text-center text-xs text-slate-500">
                    Gambar diagram soal tidak dapat dimuat.
                  </div>
                )}
              </div>
            )}

            {/* Question Prompt */}
            <div className="text-slate-900 text-base sm:text-[17px] leading-relaxed mb-7">
              <MathText text={currentQuestion.prompt} />
            </div>

            {/* 5 Options A-E */}
            <div className="space-y-3">
              {currentQuestion.options.map((opt) => {
                const isSelected = answers[currentQuestion.id] === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleSelectOption(opt.key)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 min-h-[54px] ${
                      isSelected
                        ? 'bg-sky-50 border-[#0284c7] text-slate-950 ring-1 ring-[#0284c7]'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 font-mono-tabular ${
                        isSelected
                          ? 'bg-[#0f294a] text-white'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {opt.key}
                    </span>
                    <span className="text-sm sm:text-[15px] leading-relaxed pt-0.5">
                      <MathText text={opt.text} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Controls */}
          <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>SEBELUMNYA</span>
            </button>

            <div className="flex items-center gap-3">
              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="px-5 py-2.5 rounded-lg bg-[#0f294a] hover:bg-[#163863] text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>SELANJUTNYA</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(true)}
                  className="px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>SELESAI UJIAN</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Right Question Number Navigation Panel */}
        <aside
          className={`lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-xl p-5 ${
            showMobileNav ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-sm text-slate-900">
              Navigasi Nomor Soal
            </h2>
            <span className="text-xs font-mono-tabular text-slate-600">
              {answeredCount}/{questions.length} Terjawab
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2 mb-5">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = Boolean(answers[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setShowMobileNav(false);
                  }}
                  className={`h-10 rounded-lg text-xs font-bold font-mono-tabular transition-colors border ${
                    isCurrent
                      ? 'bg-[#0f294a] border-[#0f294a] text-white ring-2 ring-sky-300'
                      : isAnswered
                      ? 'bg-sky-50 border-sky-500 text-sky-900 hover:bg-sky-100'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-2 text-xs text-slate-600 mb-5">
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded bg-[#0f294a] inline-block shrink-0" />
              <span>Sedang dibuka</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded bg-sky-50 border border-sky-500 inline-block shrink-0" />
              <span>Sudah dijawab</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded bg-white border border-slate-300 inline-block shrink-0" />
              <span>Belum dijawab</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSubmitModal(true)}
            className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>SELESAI UJIAN</span>
          </button>
        </aside>
      </main>

      {/* Anti-Cheat Violation Warning Modal */}
      {violationWarning && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Peringatan Pengawasan Ujian
                </h3>
                <p className="text-xs text-red-700 font-mono-tabular mt-0.5">
                  Pelanggaran tercatat: {violationWarning.count}
                  {session.settings.violationPolicy === 'AUTO_SUBMIT'
                    ? ` / ${violationWarning.max} (Batas Otomatis)`
                    : ''}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              {violationWarning.message} Kejadian ini telah dicatat ke dashboard pengawas guru. Tetap fokus pada halaman ujian.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setViolationWarning(null);
                  enterFullscreen();
                }}
                className="px-4 py-2 bg-[#0f294a] hover:bg-[#163863] text-white text-sm font-semibold rounded-lg transition-colors"
              >
                Lanjutkan Ujian
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal Before Submit */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Konfirmasi Selesai Ujian
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Setelah dikumpulkan, jawaban dikunci permanen dan Anda tidak dapat masuk kembali.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm space-y-1.5 font-mono-tabular">
              <div className="flex justify-between">
                <span className="text-slate-600">Soal sudah dijawab</span>
                <span className="font-bold text-emerald-700">{answeredCount} soal</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Soal belum dijawab</span>
                <span className="font-bold text-amber-700">
                  {questions.length - answeredCount} soal
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium rounded-lg transition-colors"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                {submitting ? 'Mengumpulkan...' : 'Ya, Kumpulkan Sekarang'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
