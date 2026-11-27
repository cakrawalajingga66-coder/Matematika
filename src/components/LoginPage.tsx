import { AlertCircle, Clock, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import React, { useState } from 'react';

interface LoginPageProps {
  examInfo: {
    teacherSetupRequired: boolean;
    examEnabled: boolean;
    durationMinutes: number;
    totalQuestions: number;
  };
  onStudentLogin: (token: string) => void;
  onTeacherLogin: (token: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  examInfo,
  onStudentLogin,
  onTeacherLogin,
}) => {
  const [mode, setMode] = useState<'STUDENT' | 'TEACHER'>('STUDENT');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === 'STUDENT') {
        const res = await fetch('/api/auth/student-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: username.trim(), password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Gagal masuk ke sistem ujian.');
          setLoading(false);
          return;
        }
        onStudentLogin(data.token);
      } else if (examInfo.teacherSetupRequired) {
        if (claimPassword.length < 8) {
          setError('Password guru minimal 8 karakter.');
          setLoading(false);
          return;
        }
        if (claimPassword !== claimConfirm) {
          setError('Konfirmasi password tidak cocok.');
          setLoading(false);
          return;
        }
        const res = await fetch('/api/auth/teacher-claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: claimPassword }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Gagal mengaktifkan akun guru.');
          setLoading(false);
          return;
        }
        onTeacherLogin(data.token);
      } else {
        const res = await fetch('/api/auth/teacher-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: username.trim() || 'GURU_XI', password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Username atau password guru salah.');
          setLoading(false);
          return;
        }
        onTeacherLogin(data.token);
      }
    } catch {
      setError('Tidak dapat terhubung ke server ujian. Periksa koneksi Anda.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navy Institutional Bar */}
      <header className="bg-[#0f294a] text-white border-b border-slate-800/30">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 32 32"
                className="w-6 h-6 text-sky-300"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="16" cy="16" r="11" />
                <path d="M9 21L16 8L23 21" />
                <path d="M11.5 17H20.5" />
                <circle cx="16" cy="16" r="1.5" fill="currentColor" />
              </svg>
            </div>
            <div>
              <span className="font-display font-bold text-base tracking-tight block whitespace-nowrap">
                SIMULASI UJIAN MATEMATIKA XI
              </span>
              <span className="text-xs text-sky-200/80 block">
                Penilaian Sumatif Akhir Semester Ganjil
              </span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-4 text-xs text-sky-100/90 font-mono-tabular">
            <span>{examInfo.totalQuestions} Soal Pilihan Ganda</span>
            <span aria-hidden="true">·</span>
            <span>Durasi {examInfo.durationMinutes} Menit</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Panel: Exam Info & Math Emblem */}
          <section className="lg:col-span-5 bg-[#0f294a] text-white rounded-xl p-8 flex flex-col justify-between border border-slate-800">
            <div className="space-y-6">
              <div className="w-14 h-14 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center">
                <svg
                  viewBox="0 0 40 40"
                  className="w-8 h-8 text-sky-300"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="20" cy="20" r="14" />
                  <path d="M8 20H32" strokeDasharray="2 2" />
                  <path d="M20 6V34" strokeDasharray="2 2" />
                  <path d="M12 28L20 10L28 28" />
                </svg>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-sky-300 tracking-wide">
                  Sistem Ujian Berbasis Komputer
                </p>
                <h1 className="font-display text-2xl font-bold leading-snug text-white">
                  SIMULASI UJIAN MATEMATIKA KELAS XI
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Materi mencakup Relasi, Fungsi, Komposisi &amp; Invers Fungsi, Lingkaran, Sudut Pusat/Keliling, serta Segi Empat Tali Busur.
                </p>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 space-y-3 text-sm text-slate-200">
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-sky-300 mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-white">Durasi Ujian {examInfo.durationMinutes} Menit</p>
                  <p className="text-xs text-slate-300">
                    Timer disinkronkan langsung dengan waktu server dan mengirim otomatis saat waktu habis.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-sky-300 mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-white">Login Satu Kali</p>
                  <p className="text-xs text-slate-300">
                    Akun hanya dapat memulai ujian satu kali dan terkunci otomatis setelah ujian selesai.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Right Panel: Login Form */}
          <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-8 flex flex-col justify-center">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('STUDENT');
                  setUsername('');
                  setPassword('');
                  setError(null);
                }}
                className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'STUDENT'
                    ? 'bg-white text-[#0f294a] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Peserta Ujian (Siswa)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('TEACHER');
                  setUsername('GURU_XI');
                  setPassword('');
                  setError(null);
                }}
                className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'TEACHER'
                    ? 'bg-white text-[#0f294a] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Administrator Guru
              </button>
            </div>

            {mode === 'STUDENT' ? (
              <div className="mb-5">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Masuk Peserta Ujian
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Gunakan username dan password yang diberikan oleh guru pengawas.
                </p>
              </div>
            ) : examInfo.teacherSetupRequired ? (
              <div className="mb-5">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Aktivasi Awal Akun Guru (GURU_XI)
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Tetapkan password administrator untuk mengamankan dashboard guru dan kunci jawaban.
                </p>
              </div>
            ) : (
              <div className="mb-5">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Masuk Dashboard Guru
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Kelola peserta, pantau ujian secara langsung, dan unduh rekap nilai.
                </p>
              </div>
            )}

            {!examInfo.examEnabled && mode === 'STUDENT' && (
              <div className="mb-5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
                <span>
                  Status ujian saat ini sedang ditutup oleh guru. Anda dapat masuk setelah guru mengaktifkan ujian.
                </span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'TEACHER' && examInfo.teacherSetupRequired ? (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Username Administrator
                    </label>
                    <input
                      type="text"
                      value="GURU_XI"
                      disabled
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-100 text-slate-700 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="claim-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Password Baru Administrator (min. 8 karakter)
                    </label>
                    <input
                      id="claim-password"
                      type="password"
                      required
                      minLength={8}
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      placeholder="Masukkan password aman"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="claim-confirm"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Konfirmasi Password
                    </label>
                    <input
                      id="claim-confirm"
                      type="password"
                      required
                      minLength={8}
                      value={claimConfirm}
                      onChange={(e) => setClaimConfirm(e.target.value)}
                      placeholder="Ulangi password administrator"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 bg-[#0f294a] hover:bg-[#163863] disabled:opacity-60 text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{loading ? 'Menyimpan...' : 'AKTIFKAN & MASUK DASHBOARD'}</span>
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Username
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={mode === 'STUDENT' ? 'Contoh: XI01' : 'GURU_XI'}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password akun"
                        className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 bg-[#0f294a] hover:bg-[#163863] disabled:opacity-60 text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>
                      {loading
                        ? 'Memverifikasi...'
                        : mode === 'STUDENT'
                        ? 'MASUK UJIAN'
                        : 'MASUK DASHBOARD GURU'}
                    </span>
                  </button>
                </>
              )}
            </form>

            {mode === 'STUDENT' ? (
              <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span>Durasi {examInfo.durationMinutes} menit</span>
                <span aria-hidden="true">·</span>
                <span>30 Soal Pilihan Ganda (A–E)</span>
                <span aria-hidden="true">·</span>
                <span>Satu akun berlaku satu kali ujian</span>
              </div>
            ) : (
              <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span>Akses Administrator (GURU_XI)</span>
                <span aria-hidden="true">·</span>
                <span>Dapat masuk berkali-kali untuk memantau ujian</span>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
