import { Award, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import React from 'react';
import { StudentSessionPayload } from '../types';

interface ExamFinishedPageProps {
  session: StudentSessionPayload;
  onExit: () => void;
}

export const ExamFinishedPage: React.FC<ExamFinishedPageProps> = ({ session, onExit }) => {
  const finishedTime = session.finishedAt
    ? new Date(session.finishedAt).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'medium',
      })
    : '-';

  const statusLabel =
    session.status === 'TIME_UP'
      ? 'Waktu Ujian Habis — Jawaban Dikumpulkan Otomatis'
      : session.status === 'LOCKED_VIOLATION'
      ? 'Ujian Diakhiri Otomatis Karena Batas Pelanggaran Tercapai'
      : 'Ujian Berhasil Dikumpulkan';

  const durationText =
    session.durationSeconds !== null
      ? `${Math.floor(session.durationSeconds / 60)} menit ${session.durationSeconds % 60} detik`
      : '-';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-[#0f294a] text-white border-b border-slate-800/30">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <span className="font-display font-bold text-base tracking-tight">
            SIMULASI UJIAN MATEMATIKA XI
          </span>
          <span className="text-xs text-sky-200 font-mono-tabular">{session.username}</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="max-w-xl w-full bg-white rounded-xl border border-slate-200 p-8 space-y-6">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                session.status === 'LOCKED_VIOLATION'
                  ? 'bg-red-50 text-red-600 border border-red-200'
                  : session.status === 'TIME_UP'
                  ? 'bg-amber-50 text-amber-600 border border-amber-200'
                  : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
              }`}
            >
              {session.status === 'LOCKED_VIOLATION' ? (
                <ShieldAlert className="w-6 h-6" />
              ) : session.status === 'TIME_UP' ? (
                <Clock className="w-6 h-6" />
              ) : (
                <CheckCircle2 className="w-6 h-6" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Bukti Pengumpulan Ujian</p>
              <h1 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                {statusLabel}
              </h1>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Nama Peserta</span>
              <span className="font-semibold text-slate-900 text-right">{session.name}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Username / Kelas</span>
              <span className="font-semibold text-slate-900 font-mono-tabular text-right">
                {session.username} · {session.className}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Waktu Selesai</span>
              <span className="font-medium text-slate-900 font-mono-tabular text-right">
                {finishedTime}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Durasi Pengerjaan</span>
              <span className="font-medium text-slate-900 font-mono-tabular text-right">
                {durationText}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Soal Terjawab</span>
              <span className="font-semibold text-slate-900 font-mono-tabular text-right">
                {session.answeredCount ?? 0} / 30 Soal
              </span>
            </div>
          </div>

          {session.settings.showScoreToStudent &&
            session.score !== null &&
            session.score !== undefined && (
              <div className="bg-sky-50 border border-sky-200 rounded-lg p-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Award className="w-5 h-5 text-sky-700" />
                  <div>
                    <p className="text-xs font-medium text-sky-800">Nilai Akhir Ujian</p>
                    <p className="text-xs text-sky-700 font-mono-tabular">
                      Jawaban Benar: {session.correctCount ?? 0} dari 30 soal
                    </p>
                  </div>
                </div>
                <span className="font-display text-3xl font-bold text-[#0f294a] font-mono-tabular">
                  {session.score}
                </span>
              </div>
            )}

          <p className="text-sm text-slate-600 leading-relaxed">
            Seluruh jawaban Anda telah tersimpan secara aman di server. Akun ini telah dikunci sehingga tidak dapat digunakan kembali untuk sesi ujian baru.
          </p>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onExit}
              className="px-5 py-2.5 bg-[#0f294a] hover:bg-[#163863] text-white text-sm font-semibold rounded-lg transition-colors"
            >
              Kembali ke Halaman Login
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
