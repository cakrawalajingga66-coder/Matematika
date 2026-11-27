import { AlertTriangle, BookOpen, CheckSquare, Clock, LogOut, Maximize2, ShieldAlert } from 'lucide-react';
import React, { useState } from 'react';
import { StudentSessionPayload } from '../types';

interface ExamInstructionsPageProps {
  session: StudentSessionPayload;
  onStartExam: () => Promise<void>;
  onLogout: () => void;
}

export const ExamInstructionsPage: React.FC<ExamInstructionsPageProps> = ({
  session,
  onStartExam,
  onLogout,
}) => {
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStart = async () => {
    if (!agreed) return;
    setError(null);
    setStarting(true);

    try {
      // Request fullscreen before entering exam mode (graceful fallback if browser blocks inside iframe)
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        try {
          await document.documentElement.requestFullscreen();
        } catch {
          // Proceed even if browser blocks programmatic fullscreen
        }
      }
      await onStartExam();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulai sesi ujian.');
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-[#0f294a] text-white border-b border-slate-800/30">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-sky-300 shrink-0" />
            <span className="font-display font-bold text-base tracking-tight">
              SIMULASI UJIAN MATEMATIKA XI
            </span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 text-xs font-medium text-sky-100 hover:text-white px-3 py-1.5 rounded-lg border border-white/15 hover:bg-white/10 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-8 py-6 border-b border-slate-200 bg-slate-50/70">
            <p className="text-xs font-medium text-sky-700 mb-1">
              Tahap Persiapan Peserta
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Petunjuk Pengerjaan Ujian
            </h1>
          </div>

          <div className="p-8 space-y-8">
            {/* Identitas & Ringkasan Ujian */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5 bg-slate-50 rounded-lg border border-slate-200">
              <div>
                <span className="text-xs text-slate-500 block">Nama Peserta</span>
                <span className="text-sm font-semibold text-slate-900">{session.name}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Username / Kelas</span>
                <span className="text-sm font-semibold text-slate-900 font-mono-tabular">
                  {session.username} · {session.className}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Mata Pelajaran</span>
                <span className="text-sm font-semibold text-slate-900">Matematika (Kelas XI)</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Jumlah Soal</span>
                <span className="text-sm font-semibold text-slate-900 font-mono-tabular">
                  30 Soal Pilihan Ganda
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Durasi Pengerjaan</span>
                <span className="text-sm font-semibold text-slate-900 font-mono-tabular">
                  {session.settings.durationMinutes} Menit
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Opsi Jawaban</span>
                <span className="text-sm font-semibold text-slate-900">5 Pilihan (A, B, C, D, E)</span>
              </div>
            </div>

            {/* Tata Tertib */}
            <div className="space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900">
                Ketentuan &amp; Tata Tertib Ujian
              </h2>
              <ul className="space-y-3 text-sm text-slate-700 leading-relaxed">
                <li className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#0f294a] mt-0.5 shrink-0" />
                  <span>
                    Waktu ujian berjalan selama <strong>{session.settings.durationMinutes} menit</strong> terhitung sejak Anda menekan tombol <strong>MULAI UJIAN</strong> dan diawasi oleh waktu server. Ujian akan dikirim otomatis ketika waktu mencapai 00:00.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckSquare className="w-4 h-4 text-[#0f294a] mt-0.5 shrink-0" />
                  <span>
                    Jawaban Anda tersimpan otomatis ke database setiap kali memilih opsi dan masih dapat diubah selama waktu ujian belum habis.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <span>
                    Satu akun hanya dapat mengikuti ujian <strong>satu kali</strong>. Setelah sesi dimulai, akun langsung terkunci di server.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <ShieldAlert className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                  <span>
                    Sistem pengawasan menonaktifkan seleksi teks, salin-tempel (copy/paste), klik kanan, serta mencatat perpindahan tab dan kehilangan fokus jendela ke dashboard guru.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Maximize2 className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
                  <span>
                    Saat menekan MULAI UJIAN, sistem akan meminta mode layar penuh (fullscreen) agar pengerjaan soal tetap fokus.
                  </span>
                </li>
              </ul>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
              >
                {error}
              </div>
            )}

            {/* Agreement & Start CTA */}
            <div className="pt-6 border-t border-slate-200 space-y-5">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-[#0f294a] focus:ring-sky-500"
                />
                <span className="text-sm text-slate-700">
                  Saya menyatakan bahwa data peserta di atas benar, memahami seluruh ketentuan ujian, dan siap mengerjakan soal secara mandiri tanpa membuka tab lain atau melakukan kecurangan.
                </span>
              </label>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={!agreed || starting}
                  onClick={handleStart}
                  className="px-6 py-3 bg-[#0f294a] hover:bg-[#163863] disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-lg transition-colors"
                >
                  {starting ? 'Mempersiapkan Sesi...' : 'MULAI UJIAN'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
