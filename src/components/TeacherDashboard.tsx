import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  auth,
  signInTeacherWithGoogle,
  signOutFirebase,
  syncSnapshotToFirestore,
} from '../firebase';
import {
  ExamSettings,
  ExamStatus,
  TeacherDashboardPayload,
  TeacherStudentRow,
  ViolationPolicy,
} from '../types';
import { downloadCsv, downloadExcelXml } from '../utils/exportHelpers';
import { MathText } from './MathText';

type MenuTab =
  | 'overview'
  | 'participants'
  | 'monitoring'
  | 'results'
  | 'analysis'
  | 'settings'
  | 'export';

interface GeneratedCredRow {
  username: string;
  name: string;
  className: string;
  password: string;
  skipped: boolean;
}

interface TeacherDashboardProps {
  token: string;
  onLogout: () => void;
}

function formatDateTime(ms: number | null): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDuration(sec: number | null): string {
  if (sec === null || sec === undefined) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}d`;
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function statusDisplay(student: TeacherStudentRow): {
  label: string;
  tone: string;
} {
  if (student.status === 'IN_PROGRESS') {
    if (student.violationCount > 0) {
      return { label: 'Dicurigai Pelanggaran', tone: 'text-red-700 font-semibold' };
    }
    if (student.isDisconnected) {
      return { label: 'Terputus', tone: 'text-amber-700 font-semibold' };
    }
    return { label: 'Sedang Mengerjakan', tone: 'text-sky-700 font-semibold' };
  }
  switch (student.status) {
    case 'NOT_STARTED':
      return { label: 'Belum Mulai', tone: 'text-slate-500' };
    case 'COMPLETED':
      return { label: 'Selesai', tone: 'text-emerald-700 font-semibold' };
    case 'TIME_UP':
      return { label: 'Waktu Habis', tone: 'text-amber-700 font-semibold' };
    case 'LOCKED_VIOLATION':
      return { label: 'Dihentikan (Pelanggaran)', tone: 'text-red-700 font-semibold' };
    default:
      return { label: student.status, tone: 'text-slate-600' };
  }
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ token, onLogout }) => {
  const [activeTab, setActiveTab] = useState<MenuTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [data, setData] = useState<TeacherDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'NOT_STARTED' | 'IN_PROGRESS' | 'FINISHED' | 'VIOLATION'
  >('ALL');

  // Modals
  const [editStudent, setEditStudent] = useState<TeacherStudentRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editClass, setEditClass] = useState('');

  const [resetSessionTarget, setResetSessionTarget] = useState<TeacherStudentRow | null>(null);
  const [resetReason, setResetReason] = useState('');

  const [credModalRows, setCredModalRows] = useState<GeneratedCredRow[] | null>(null);
  const [singleResetResult, setSingleResetResult] = useState<{
    username: string;
    password: string;
  } | null>(null);
  const [violationDetailStudent, setViolationDetailStudent] =
    useState<TeacherStudentRow | null>(null);
  const [expandedQuestionId, setExpandedQuestionId] = useState<number | null>(null);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<ExamSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Teacher password change state
  const [currentTeacherPw, setCurrentTeacherPw] = useState('');
  const [newTeacherPw, setNewTeacherPw] = useState('');
  const [confirmTeacherPw, setConfirmTeacherPw] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  // Firebase Google Admin state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(auth.currentUser);
  const [syncingFirestore, setSyncingFirestore] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setFirebaseUser(u));
    return () => unsub();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/teacher/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        onLogout();
        return;
      }
      const json = (await res.json()) as TeacherDashboardPayload;
      setData(json);
      setSettingsForm((prev) => prev || json.settings);
      setLoading(false);
      setError(null);
    } catch {
      setError('Gagal memuat data dashboard dari server.');
      setLoading(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 4000);
    return () => clearInterval(interval);
  }, [fetchDashboard]);

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    return data.students.filter((s) => {
      const matchesQuery =
        !searchQuery.trim() ||
        s.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.className.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesQuery) return false;
      if (statusFilter === 'NOT_STARTED') return s.status === 'NOT_STARTED';
      if (statusFilter === 'IN_PROGRESS') return s.status === 'IN_PROGRESS';
      if (statusFilter === 'FINISHED') {
        return (
          s.status === 'COMPLETED' ||
          s.status === 'TIME_UP' ||
          s.status === 'LOCKED_VIOLATION'
        );
      }
      if (statusFilter === 'VIOLATION') return s.violationCount > 0;
      return true;
    });
  }, [data, searchQuery, statusFilter]);

  const finishedResults = useMemo(() => {
    if (!data) return [];
    return data.students.filter(
      (s) =>
        s.status === 'COMPLETED' ||
        s.status === 'TIME_UP' ||
        s.status === 'LOCKED_VIOLATION'
    );
  }, [data]);

  const handleGenerateAllCreds = async () => {
    const res = await fetch('/api/teacher/credentials/generate-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (res.ok) {
      setCredModalRows(json.credentials);
      fetchDashboard();
      showToast('Kredensial akun siswa yang belum mulai berhasil dibuat.');
    }
  };

  const handleResetSingleCred = async (username: string) => {
    const res = await fetch('/api/teacher/credentials/reset', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ username }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Gagal mengatur ulang password.');
      return;
    }
    setSingleResetResult({ username: json.username, password: json.password });
    fetchDashboard();
  };

  const handleSaveStudentProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudent) return;
    const res = await fetch('/api/teacher/student', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        username: editStudent.username,
        name: editName,
        className: editClass,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Gagal menyimpan perubahan peserta.');
      return;
    }
    setEditStudent(null);
    fetchDashboard();
    showToast(`Data peserta ${editStudent.username} diperbarui.`);
  };

  const handleAdminResetSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetSessionTarget) return;
    const res = await fetch('/api/teacher/student/reset-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        username: resetSessionTarget.username,
        reason: resetReason,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Gagal mereset sesi ujian.');
      return;
    }
    setResetSessionTarget(null);
    setResetReason('');
    fetchDashboard();
    showToast(`Sesi ujian ${resetSessionTarget.username} berhasil direset dan dicatat ke audit log.`);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    try {
      const res = await fetch('/api/teacher/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settingsForm),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Gagal menyimpan pengaturan.');
      } else {
        setSettingsForm(json.settings);
        fetchDashboard();
        showToast('Pengaturan ujian berhasil disimpan.');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleConnectGoogleAndSync = async () => {
    if (!data) return;
    setSyncingFirestore(true);
    try {
      if (!auth.currentUser) {
        await signInTeacherWithGoogle();
      }
      const writes = await syncSnapshotToFirestore({
        settings: data.settings,
        students: data.students,
        answerKeys: data.answerKeys,
      });
      setLastSyncedAt(new Date().toLocaleTimeString('id-ID'));
      showToast(`Sinkronisasi Cloud Firestore berhasil (${writes} dokumen diperbarui).`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Gagal sinkronisasi ke Cloud Firestore. Pastikan akun Google guru terverifikasi.'
      );
    } finally {
      setSyncingFirestore(false);
    }
  };

  // Exports
  const exportParticipantsCsv = () => {
    if (!data) return;
    downloadCsv(
      'Rekap_Peserta_Matematika_XI.csv',
      [
        'No',
        'Username',
        'Nama Siswa',
        'Kelas',
        'Status Ujian',
        'Waktu Mulai',
        'Waktu Selesai',
        'Durasi (detik)',
        'Nilai',
        'Jumlah Pelanggaran',
      ],
      data.students.map((s) => [
        s.number,
        s.username,
        s.name,
        s.className,
        statusDisplay(s).label,
        formatDateTime(s.startedAt),
        formatDateTime(s.finishedAt),
        s.durationSeconds ?? '',
        s.score ?? '',
        s.violationCount,
      ])
    );
  };

  const exportResultsExcel = () => {
    if (!data) return;
    downloadExcelXml(
      'Hasil_Ujian_Matematika_XI.xls',
      'Hasil Ujian',
      [
        'No',
        'Username',
        'Nama Peserta',
        'Kelas',
        'Benar',
        'Salah',
        'Tidak Dijawab',
        'Nilai Akhir',
        'Durasi (detik)',
        'Pelanggaran',
        'Status Ujian',
      ],
      data.students.map((s) => [
        s.number,
        s.username,
        s.name,
        s.className,
        s.correctCount ?? 0,
        s.wrongCount ?? 0,
        s.unansweredCount ?? 30,
        s.score ?? 0,
        s.durationSeconds ?? 0,
        s.violationCount,
        statusDisplay(s).label,
      ])
    );
  };

  const exportItemAnalysisExcel = () => {
    if (!data) return;
    downloadExcelXml(
      'Analisis_Butir_Soal_Matematika_XI.xls',
      'Analisis Soal',
      [
        'Nomor Soal',
        'Materi',
        'Kunci Jawaban',
        'Peserta Dinilai',
        'Menjawab Benar',
        'Menjawab Salah',
        'Tidak Menjawab',
        '% Benar',
        '% Salah',
        '% Kosong',
      ],
      data.itemAnalysis.items.map((item) => [
        item.questionNumber,
        item.topic,
        item.correctOption,
        item.totalEvaluated,
        item.correct,
        item.wrong,
        item.unanswered,
        item.correctPct,
        item.wrongPct,
        item.unansweredPct,
      ])
    );
  };

  const menuItems: { id: MenuTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Ringkasan', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'participants', label: 'Data Peserta', icon: <Users className="w-4 h-4" /> },
    { id: 'monitoring', label: 'Monitoring Ujian', icon: <Activity className="w-4 h-4" /> },
    { id: 'results', label: 'Hasil Ujian', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'analysis', label: 'Analisis Butir Soal', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'settings', label: 'Pengaturan Ujian', icon: <Settings className="w-4 h-4" /> },
    { id: 'export', label: 'Ekspor Data', icon: <Download className="w-4 h-4" /> },
  ];

  const activeTitle = menuItems.find((m) => m.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex w-64 bg-[#0f294a] text-white flex-col shrink-0 border-r border-slate-800 print:hidden">
        <div className="px-6 py-5 border-b border-white/10">
          <p className="font-display font-bold text-sm tracking-tight text-white">
            SIMULASI UJIAN XI
          </p>
          <p className="text-xs text-sky-200/80 mt-0.5">Panel Pengawas &amp; Guru</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {menuItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/20 text-white border border-sky-400/30'
                    : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <div className="text-xs text-slate-300 px-2">
            <span className="block font-medium text-white">GURU_XI</span>
            <span className="text-sky-200/75">Administrator Ujian</span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Dashboard</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 bg-[#0f294a] text-white flex flex-col h-full z-10">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <span className="font-display font-bold text-sm">PANEL GURU XI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {menuItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    activeTab === item.id
                      ? 'bg-sky-500/20 text-white'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-white/10">
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar Dashboard</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Dashboard Guru</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-800 font-medium">{activeTitle}</span>
              </div>
              <h1 className="font-display text-lg font-bold text-slate-900 truncate">
                {activeTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleConnectGoogleAndSync}
              disabled={syncingFirestore || !data}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5 text-sky-700" />
              <span>
                {syncingFirestore
                  ? 'Menyinkronkan...'
                  : firebaseUser
                  ? 'Sinkronkan Firestore'
                  : 'Hubungkan Firestore'}
              </span>
            </button>
            <button
              type="button"
              onClick={fetchDashboard}
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
              title="Segarkan data"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </header>

        {toast && (
          <div className="mx-4 sm:mx-8 mt-4 p-3.5 rounded-lg bg-[#0f294a] text-white text-sm flex items-center justify-between gap-3 print:hidden">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-sky-200 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="mx-4 sm:mx-8 mt-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm print:hidden">
            {error}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {loading || !data ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
              Memuat data ujian dari server...
            </div>
          ) : (
            <>
              {/* 1. RINGKASAN */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Total Peserta</span>
                      <p className="font-display text-3xl font-bold text-slate-900 mt-1 font-mono-tabular">
                        {data.summary.totalStudents}
                      </p>
                      <span className="text-xs text-slate-500 mt-1 block">
                        Akun terdaftar XI01–XI33
                      </span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Belum Mulai</span>
                      <p className="font-display text-3xl font-bold text-slate-700 mt-1 font-mono-tabular">
                        {data.summary.notStarted}
                      </p>
                      <span className="text-xs text-slate-500 mt-1 block">
                        Menunggu masuk ujian
                      </span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Sedang Mengerjakan</span>
                      <p className="font-display text-3xl font-bold text-sky-700 mt-1 font-mono-tabular">
                        {data.summary.inProgress}
                      </p>
                      <span className="text-xs text-slate-500 mt-1 block">
                        Sesi aktif berjalan
                      </span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Sudah Selesai</span>
                      <p className="font-display text-3xl font-bold text-emerald-700 mt-1 font-mono-tabular">
                        {data.summary.completed}
                      </p>
                      <span className="text-xs text-slate-500 mt-1 block">
                        Jawaban telah terkumpul
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Terlambat / Pelanggaran</span>
                      <p className="font-display text-2xl font-bold text-red-700 mt-1 font-mono-tabular">
                        {data.summary.withViolationsOrLate}
                      </p>
                      <span className="text-xs text-slate-500 mt-1 block">
                        Peserta dengan catatan pengawasan
                      </span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Rata-Rata Nilai</span>
                      <p className="font-display text-2xl font-bold text-[#0f294a] mt-1 font-mono-tabular">
                        {data.summary.avgScore !== null ? data.summary.avgScore : '—'}
                      </p>
                      <span className="text-xs text-slate-500 mt-1 block">Skala 0 – 100</span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Nilai Tertinggi</span>
                      <p className="font-display text-2xl font-bold text-emerald-700 mt-1 font-mono-tabular">
                        {data.summary.maxScore !== null ? data.summary.maxScore : '—'}
                      </p>
                      <span className="text-xs text-slate-500 mt-1 block">Capaian maksimal</span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Nilai Terendah</span>
                      <p className="font-display text-2xl font-bold text-amber-700 mt-1 font-mono-tabular">
                        {data.summary.minScore !== null ? data.summary.minScore : '—'}
                      </p>
                      <span className="text-xs text-slate-500 mt-1 block">Capaian minimal</span>
                    </div>
                  </div>

                  {/* Cloud Firestore & Quick Controls */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                      <h2 className="font-display font-bold text-base text-slate-900">
                        Persiapan Kredensial Siswa (XI01–XI33)
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        Status inisialisasi akun:{' '}
                        <strong className="font-mono-tabular text-slate-900">
                          {data.students.filter((s) => s.credentialsInitialized).length} / 33
                        </strong>{' '}
                        akun sudah memiliki password aktif. Klik tombol di bawah untuk membuat password acak unik bagi seluruh akun yang belum mulai ujian.
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={handleGenerateAllCreds}
                          className="px-4 py-2.5 bg-[#0f294a] hover:bg-[#163863] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2"
                        >
                          <KeyRound className="w-4 h-4" />
                          <span>Buat &amp; Unduh Kredensial 33 Siswa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('participants')}
                          className="px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors"
                        >
                          Kelola Data Peserta
                        </button>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                      <h2 className="font-display font-bold text-base text-slate-900">
                        Integrasi Cloud Firestore &amp; Status Ujian
                      </h2>
                      <div className="text-sm text-slate-600 space-y-1.5">
                        <p>
                          Status pintu ujian:{' '}
                          <strong
                            className={
                              data.settings.examEnabled ? 'text-emerald-700' : 'text-red-700'
                            }
                          >
                            {data.settings.examEnabled ? 'DIBUKA' : 'DITUTUP'}
                          </strong>{' '}
                          · Durasi: {data.settings.durationMinutes} menit
                        </p>
                        <p>
                          Cloud Firestore:{' '}
                          {firebaseUser ? (
                            <span className="text-emerald-700 font-medium">
                              Terhubung ({firebaseUser.email})
                            </span>
                          ) : (
                            <span className="text-slate-500">
                              Belum terhubung (klik Hubungkan Firestore di kanan atas)
                            </span>
                          )}
                          {lastSyncedAt ? ` · Sinkron terakhir ${lastSyncedAt}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={handleConnectGoogleAndSync}
                          disabled={syncingFirestore}
                          className="px-4 py-2.5 border border-sky-600 text-sky-800 hover:bg-sky-50 text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2"
                        >
                          <Cloud className="w-4 h-4" />
                          <span>
                            {syncingFirestore
                              ? 'Menyinkronkan...'
                              : 'Sinkronkan ke Cloud Firestore'}
                          </span>
                        </button>
                        {firebaseUser && (
                          <button
                            type="button"
                            onClick={() => signOutFirebase()}
                            className="px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg"
                          >
                            Putus Google Auth
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. DATA PESERTA */}
              {activeTab === 'participants' && (
                <div className="space-y-5">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
                      <div className="relative flex-1 max-w-xs">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Cari username, nama, kelas..."
                          className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>

                      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                        {(
                          [
                            ['ALL', 'Semua'],
                            ['NOT_STARTED', 'Belum Mulai'],
                            ['IN_PROGRESS', 'Mengerjakan'],
                            ['FINISHED', 'Selesai'],
                            ['VIOLATION', 'Pelanggaran'],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setStatusFilter(val)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                              statusFilter === val
                                ? 'bg-white text-[#0f294a] shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleGenerateAllCreds}
                        className="px-3.5 py-2 bg-[#0f294a] hover:bg-[#163863] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Generate Kredensial 33 Siswa</span>
                      </button>
                      <button
                        type="button"
                        onClick={exportParticipantsCsv}
                        className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Daftar Peserta</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                            <th className="py-3 px-4">No</th>
                            <th className="py-3 px-4">Username</th>
                            <th className="py-3 px-4">Nama Siswa</th>
                            <th className="py-3 px-4">Kelas</th>
                            <th className="py-3 px-4">Status Ujian</th>
                            <th className="py-3 px-4">Waktu Mulai</th>
                            <th className="py-3 px-4">Waktu Selesai</th>
                            <th className="py-3 px-4">Durasi</th>
                            <th className="py-3 px-4 text-right">Nilai</th>
                            <th className="py-3 px-4 text-right">Pelanggaran</th>
                            <th className="py-3 px-4 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredStudents.map((s) => {
                            const st = statusDisplay(s);
                            return (
                              <tr key={s.username} className="hover:bg-slate-50/80">
                                <td className="py-2.5 px-4 font-mono-tabular text-slate-500">
                                  {s.number}
                                </td>
                                <td className="py-2.5 px-4 font-mono-tabular font-semibold text-slate-900">
                                  {s.username}
                                  {!s.credentialsInitialized && (
                                    <span className="block text-[11px] font-sans font-normal text-amber-700">
                                      Belum ada password
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-4 text-slate-900 font-medium">
                                  {s.name}
                                </td>
                                <td className="py-2.5 px-4 text-slate-600">{s.className}</td>
                                <td className={`py-2.5 px-4 ${st.tone}`}>{st.label}</td>
                                <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-600">
                                  {formatDateTime(s.startedAt)}
                                </td>
                                <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-600">
                                  {formatDateTime(s.finishedAt)}
                                </td>
                                <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-600">
                                  {formatDuration(s.durationSeconds)}
                                </td>
                                <td className="py-2.5 px-4 font-mono-tabular text-right font-semibold text-slate-900">
                                  {s.score !== null ? s.score : '—'}
                                </td>
                                <td className="py-2.5 px-4 font-mono-tabular text-right">
                                  {s.violationCount > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setViolationDetailStudent(s)}
                                      className="text-red-700 font-semibold underline hover:text-red-900"
                                    >
                                      {s.violationCount}
                                    </button>
                                  ) : (
                                    <span className="text-slate-400">0</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditStudent(s);
                                      setEditName(s.name);
                                      setEditClass(s.className);
                                    }}
                                    title="Edit nama & kelas"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-100 text-xs text-slate-700"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    <span>Edit</span>
                                  </button>
                                  {s.status === 'NOT_STARTED' ? (
                                    <button
                                      type="button"
                                      onClick={() => handleResetSingleCred(s.username)}
                                      title="Reset password sebelum ujian"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-100 text-xs text-sky-800"
                                    >
                                      <KeyRound className="w-3 h-3" />
                                      <span>Reset Sandi</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setResetSessionTarget(s);
                                        setResetReason('');
                                      }}
                                      title="Tindakan khusus administrator untuk mereset sesi ujian"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 hover:bg-red-50 text-xs text-red-700"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>Reset Khusus</span>
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. MONITORING UJIAN */}
              {activeTab === 'monitoring' && (
                <div className="space-y-5">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display font-bold text-base text-slate-900">
                        Pemantauan Langsung Sesi Ujian (33 Peserta)
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Diperbarui otomatis setiap 4 detik dari waktu server. Klik angka pelanggaran untuk melihat rincian kejadian.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-mono-tabular">
                      <span>Aktif: {data.summary.inProgress}</span>
                      <span>·</span>
                      <span>Selesai: {data.summary.completed}</span>
                      <span>·</span>
                      <span>Pelanggaran: {data.summary.withViolationsOrLate}</span>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                            <th className="py-3 px-4">Username</th>
                            <th className="py-3 px-4">Nama Peserta</th>
                            <th className="py-3 px-4">Kelas</th>
                            <th className="py-3 px-4">Status Real-Time</th>
                            <th className="py-3 px-4 text-right">Progres Soal</th>
                            <th className="py-3 px-4 text-right">Sisa Waktu</th>
                            <th className="py-3 px-4 text-right">Pelanggaran</th>
                            <th className="py-3 px-4 text-right">Aktivitas Terakhir</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.students.map((s) => {
                            const st = statusDisplay(s);
                            return (
                              <tr key={s.username} className="hover:bg-slate-50/80">
                                <td className="py-2.5 px-4 font-mono-tabular font-semibold text-slate-900">
                                  {s.username}
                                </td>
                                <td className="py-2.5 px-4 text-slate-900 font-medium">
                                  {s.name}
                                </td>
                                <td className="py-2.5 px-4 text-slate-600">{s.className}</td>
                                <td className={`py-2.5 px-4 ${st.tone}`}>{st.label}</td>
                                <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-800">
                                  {s.answeredCount} / 30
                                </td>
                                <td className="py-2.5 px-4 font-mono-tabular text-right font-semibold text-[#0f294a]">
                                  {s.status === 'IN_PROGRESS'
                                    ? formatCountdown(s.remainingSeconds)
                                    : '—'}
                                </td>
                                <td className="py-2.5 px-4 font-mono-tabular text-right">
                                  {s.violationCount > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setViolationDetailStudent(s)}
                                      className="inline-flex items-center gap-1 text-red-700 font-semibold underline"
                                    >
                                      <ShieldAlert className="w-3.5 h-3.5" />
                                      <span>{s.violationCount}</span>
                                    </button>
                                  ) : (
                                    <span className="text-slate-400">0</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-4 font-mono-tabular text-right text-xs text-slate-500">
                                  {formatDateTime(s.lastActivityAt)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. HASIL UJIAN */}
              {activeTab === 'results' && (
                <div className="space-y-5">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display font-bold text-base text-slate-900">
                        Rekapitulasi Nilai Akhir Peserta
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Rumus penilaian: Nilai = (Jumlah Jawaban Benar / 30) × 100.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={exportResultsExcel}
                      className="px-4 py-2 bg-[#0f294a] hover:bg-[#163863] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Unduh Hasil Excel</span>
                    </button>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                            <th className="py-3 px-4">No</th>
                            <th className="py-3 px-4">Username</th>
                            <th className="py-3 px-4">Nama Peserta</th>
                            <th className="py-3 px-4">Kelas</th>
                            <th className="py-3 px-4 text-right">Benar</th>
                            <th className="py-3 px-4 text-right">Salah</th>
                            <th className="py-3 px-4 text-right">Kosong</th>
                            <th className="py-3 px-4 text-right">Nilai Akhir</th>
                            <th className="py-3 px-4 text-right">Waktu Pengerjaan</th>
                            <th className="py-3 px-4">Status Ujian</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {finishedResults.length === 0 ? (
                            <tr>
                              <td
                                colSpan={10}
                                className="py-10 px-4 text-center text-sm text-slate-500"
                              >
                                Belum ada peserta yang menyelesaikan ujian.
                              </td>
                            </tr>
                          ) : (
                            finishedResults.map((s) => {
                              const st = statusDisplay(s);
                              return (
                                <tr key={s.username} className="hover:bg-slate-50/80">
                                  <td className="py-2.5 px-4 font-mono-tabular text-slate-500">
                                    {s.number}
                                  </td>
                                  <td className="py-2.5 px-4 font-mono-tabular font-semibold text-slate-900">
                                    {s.username}
                                  </td>
                                  <td className="py-2.5 px-4 font-medium text-slate-900">
                                    {s.name}
                                  </td>
                                  <td className="py-2.5 px-4 text-slate-600">{s.className}</td>
                                  <td className="py-2.5 px-4 font-mono-tabular text-right text-emerald-700 font-semibold">
                                    {s.correctCount ?? 0}
                                  </td>
                                  <td className="py-2.5 px-4 font-mono-tabular text-right text-red-700">
                                    {s.wrongCount ?? 0}
                                  </td>
                                  <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-500">
                                    {s.unansweredCount ?? 0}
                                  </td>
                                  <td className="py-2.5 px-4 font-mono-tabular text-right font-bold text-[#0f294a]">
                                    {s.score ?? 0}
                                  </td>
                                  <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-600">
                                    {formatDuration(s.durationSeconds)}
                                  </td>
                                  <td className={`py-2.5 px-4 ${st.tone}`}>{st.label}</td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. ANALISIS BUTIR SOAL */}
              {activeTab === 'analysis' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Peserta Dievaluasi</span>
                      <p className="font-display text-2xl font-bold text-slate-900 mt-1 font-mono-tabular">
                        {data.itemAnalysis.totalEvaluated} siswa
                      </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Soal Paling Mudah</span>
                      <p className="font-display text-2xl font-bold text-emerald-700 mt-1 font-mono-tabular">
                        {data.itemAnalysis.easiestQuestion
                          ? `Nomor ${data.itemAnalysis.easiestQuestion}`
                          : '—'}
                      </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <span className="text-xs text-slate-500">Soal Paling Sulit</span>
                      <p className="font-display text-2xl font-bold text-red-700 mt-1 font-mono-tabular">
                        {data.itemAnalysis.hardestQuestion
                          ? `Nomor ${data.itemAnalysis.hardestQuestion}`
                          : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display font-bold text-base text-slate-900">
                          Analisis 30 Butir Soal &amp; Kunci Jawaban (Khusus Guru)
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Klik baris soal untuk melihat teks soal, gambar, kunci jawaban, dan pembahasan resmi.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={exportItemAnalysisExcel}
                        className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Analisis</span>
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                            <th className="py-3 px-4">No</th>
                            <th className="py-3 px-4">Materi</th>
                            <th className="py-3 px-4">Kunci</th>
                            <th className="py-3 px-4 text-right">% Benar</th>
                            <th className="py-3 px-4 text-right">% Salah</th>
                            <th className="py-3 px-4 text-right">% Tidak Jawab</th>
                            <th className="py-3 px-4 text-right">Detail</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.itemAnalysis.items.map((item) => {
                            const isOpen = expandedQuestionId === item.questionNumber;
                            const q = data.questions.find((x) => x.id === item.questionNumber);
                            const k = data.answerKeys.find((x) => x.id === item.questionNumber);
                            return (
                              <React.Fragment key={item.questionNumber}>
                                <tr className="hover:bg-slate-50/80">
                                  <td className="py-2.5 px-4 font-mono-tabular font-semibold text-slate-900">
                                    #{item.questionNumber}
                                  </td>
                                  <td className="py-2.5 px-4 text-slate-700">{item.topic}</td>
                                  <td className="py-2.5 px-4 font-mono-tabular font-bold text-[#0f294a]">
                                    {item.correctOption}
                                  </td>
                                  <td className="py-2.5 px-4 font-mono-tabular text-right text-emerald-700 font-semibold">
                                    {item.correctPct}%
                                  </td>
                                  <td className="py-2.5 px-4 font-mono-tabular text-right text-red-700">
                                    {item.wrongPct}%
                                  </td>
                                  <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-500">
                                    {item.unansweredPct}%
                                  </td>
                                  <td className="py-2.5 px-4 text-right">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedQuestionId(isOpen ? null : item.questionNumber)
                                      }
                                      className="text-xs font-medium text-sky-700 hover:underline"
                                    >
                                      {isOpen ? 'Tutup' : 'Lihat Soal & Kunci'}
                                    </button>
                                  </td>
                                </tr>
                                {isOpen && q && k && (
                                  <tr className="bg-slate-50">
                                    <td colSpan={7} className="p-5 border-t border-slate-200">
                                      <div className="space-y-3 text-sm">
                                        {q.diagramUrl && (
                                          <img
                                            src={q.diagramUrl}
                                            alt={`Diagram soal ${q.id}`}
                                            referrerPolicy="no-referrer"
                                            className="max-h-48 rounded border border-slate-200 bg-white p-2"
                                          />
                                        )}
                                        <p className="font-medium text-slate-900">
                                          <MathText text={q.prompt} />
                                        </p>
                                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                          {q.options.map((opt) => (
                                            <li
                                              key={opt.key}
                                              className={`p-2 rounded border ${
                                                opt.key === k.correctOption
                                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                                  : 'bg-white border-slate-200 text-slate-700'
                                              }`}
                                            >
                                              <span className="font-mono-tabular mr-1.5">
                                                {opt.key}.
                                              </span>
                                              <MathText text={opt.text} />
                                            </li>
                                          ))}
                                        </ul>
                                        <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-950">
                                          <strong>Kunci: {k.correctOption}</strong> — {k.explanation}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 6. PENGATURAN UJIAN & AUDIT LOG */}
              {activeTab === 'settings' && settingsForm && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveSettings}
                    className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
                  >
                    <div className="border-b border-slate-200 pb-4">
                      <h2 className="font-display font-bold text-base text-slate-900">
                        Konfigurasi Sesi &amp; Pengawasan Ujian
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Atur jadwal pembukaan, durasi, kebijakan pelanggaran, dan visibilitas nilai siswa.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <label className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsForm.examEnabled}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, examEnabled: e.target.checked })
                          }
                          className="mt-1 w-4 h-4 text-[#0f294a] rounded"
                        />
                        <div>
                          <span className="text-sm font-semibold text-slate-900 block">
                            Aktifkan Ujian untuk Siswa
                          </span>
                          <span className="text-xs text-slate-500">
                            Jika dimatikan, siswa baru tidak dapat memulai sesi ujian sebelum diizinkan guru.
                          </span>
                        </div>
                      </label>

                      <label className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsForm.showScoreToStudent}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              showScoreToStudent: e.target.checked,
                            })
                          }
                          className="mt-1 w-4 h-4 text-[#0f294a] rounded"
                        />
                        <div>
                          <span className="text-sm font-semibold text-slate-900 block">
                            Tampilkan Nilai ke Siswa Setelah Selesai
                          </span>
                          <span className="text-xs text-slate-500">
                            Secara default nilai disembunyikan. Kunci jawaban tidak pernah ditampilkan ke siswa.
                          </span>
                        </div>
                      </label>

                      <label className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsForm.shuffleQuestions}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              shuffleQuestions: e.target.checked,
                            })
                          }
                          className="mt-1 w-4 h-4 text-[#0f294a] rounded"
                        />
                        <div>
                          <span className="text-sm font-semibold text-slate-900 block">
                            Acak Urutan Soal per Peserta
                          </span>
                          <span className="text-xs text-slate-500">
                            Setiap peserta menerima urutan soal 1–30 yang diacak oleh server.
                          </span>
                        </div>
                      </label>

                      <label className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsForm.shuffleOptions}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              shuffleOptions: e.target.checked,
                            })
                          }
                          className="mt-1 w-4 h-4 text-[#0f294a] rounded"
                        />
                        <div>
                          <span className="text-sm font-semibold text-slate-900 block">
                            Acak Urutan Opsi Jawaban (A–E)
                          </span>
                          <span className="text-xs text-slate-500">
                            Pemetaan kunci jawaban dijaga otomatis di sisi server.
                          </span>
                        </div>
                      </label>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                          Durasi Ujian (Menit)
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={240}
                          value={settingsForm.durationMinutes}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              durationMinutes: Number(e.target.value) || 60,
                            })
                          }
                          className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                          Jadwal Pembukaan (Opsional)
                        </label>
                        <input
                          type="datetime-local"
                          value={
                            settingsForm.scheduledStartAt
                              ? settingsForm.scheduledStartAt.slice(0, 16)
                              : ''
                          }
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              scheduledStartAt: e.target.value || null,
                            })
                          }
                          className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                          Kebijakan Pelanggaran Anti-Kecurangan
                        </label>
                        <select
                          value={settingsForm.violationPolicy}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              violationPolicy: e.target.value as ViolationPolicy,
                            })
                          }
                          className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                        >
                          <option value="LOG_ONLY">Hanya Mencatat di Dashboard</option>
                          <option value="WARN">Catat &amp; Beri Peringatan ke Siswa (Default)</option>
                          <option value="AUTO_SUBMIT">
                            Akhiri Ujian Otomatis Setelah Batas Tercapai
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                          Batas Maksimal Pelanggaran
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={settingsForm.maxViolations}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              maxViolations: Number(e.target.value) || 3,
                            })
                          }
                          className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="px-5 py-2.5 bg-[#0f294a] hover:bg-[#163863] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                      >
                        {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Ujian'}
                      </button>
                    </div>
                  </form>

                  {/* Ubah Password Administrator GURU_XI */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (newTeacherPw.length < 8) {
                        showToast('Password baru minimal 8 karakter.');
                        return;
                      }
                      if (newTeacherPw !== confirmTeacherPw) {
                        showToast('Konfirmasi password baru tidak cocok.');
                        return;
                      }
                      setChangingPw(true);
                      try {
                        const res = await fetch('/api/teacher/change-password', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify({
                            currentPassword: currentTeacherPw,
                            newPassword: newTeacherPw,
                          }),
                        });
                        const json = await res.json();
                        if (!res.ok) {
                          showToast(json.error || 'Gagal mengganti password guru.');
                        } else {
                          setCurrentTeacherPw('');
                          setNewTeacherPw('');
                          setConfirmTeacherPw('');
                          fetchDashboard();
                          showToast('Password administrator GURU_XI berhasil diperbarui.');
                        }
                      } finally {
                        setChangingPw(false);
                      }
                    }}
                    className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                  >
                    <div className="border-b border-slate-200 pb-3">
                      <h3 className="font-display font-bold text-base text-slate-900">
                        Keamanan Akun Administrator (GURU_XI)
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Perbarui password login dashboard guru secara berkala.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Password Saat Ini
                        </label>
                        <input
                          type="password"
                          required
                          value={currentTeacherPw}
                          onChange={(e) => setCurrentTeacherPw(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Password Baru (min. 8 karakter)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={newTeacherPw}
                          onChange={(e) => setNewTeacherPw(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Konfirmasi Password Baru
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={confirmTeacherPw}
                          onChange={(e) => setConfirmTeacherPw(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={changingPw}
                        className="px-4 py-2 bg-[#0f294a] hover:bg-[#163863] disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
                      >
                        {changingPw ? 'Menyimpan...' : 'Ubah Password Guru'}
                      </button>
                    </div>
                  </form>

                  {/* Audit Log */}
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200">
                      <h3 className="font-display font-bold text-base text-slate-900">
                        Catatan Audit Sistem &amp; Pengawasan
                      </h3>
                    </div>
                    <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                      {data.auditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="px-6 py-3 flex flex-wrap items-baseline justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5">
                            <span className="font-mono-tabular font-semibold text-[#0f294a] mr-2">
                              {log.action}
                            </span>
                            <span className="text-slate-500 mr-2">
                              [{log.actor} → {log.target}]
                            </span>
                            <span className="text-slate-700">{log.detail}</span>
                          </div>
                          <span className="font-mono-tabular text-slate-400">
                            {formatDateTime(log.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 7. EKSPOR DATA */}
              {activeTab === 'export' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:hidden">
                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                      <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                        <FileSpreadsheet className="w-5 h-5" />
                      </div>
                      <h3 className="font-display font-bold text-base text-slate-900">
                        Unduh Hasil Ujian (Excel)
                      </h3>
                      <p className="text-sm text-slate-600">
                        Mengekspor rekap nilai akhir, jumlah benar, salah, tidak dijawab, dan durasi seluruh 33 peserta dalam format Excel (.xls).
                      </p>
                      <button
                        type="button"
                        onClick={exportResultsExcel}
                        className="px-4 py-2 bg-[#0f294a] hover:bg-[#163863] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Hasil (.xls)</span>
                      </button>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                      <div className="w-10 h-10 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center">
                        <Users className="w-5 h-5" />
                      </div>
                      <h3 className="font-display font-bold text-base text-slate-900">
                        Unduh Rekap Peserta (CSV)
                      </h3>
                      <p className="text-sm text-slate-600">
                        Mengekspor daftar peserta XI01–XI33 lengkap dengan waktu mulai, waktu selesai, status ujian, dan jumlah pelanggaran.
                      </p>
                      <button
                        type="button"
                        onClick={exportParticipantsCsv}
                        className="px-4 py-2 bg-[#0f294a] hover:bg-[#163863] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Rekap Peserta (.csv)</span>
                      </button>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
                        <FileText className="w-5 h-5" />
                      </div>
                      <h3 className="font-display font-bold text-base text-slate-900">
                        Unduh Analisis Butir Soal (Excel)
                      </h3>
                      <p className="text-sm text-slate-600">
                        Mengekspor persentase benar, salah, dan tidak terjawab untuk seluruh 30 soal beserta materi dan kunci jawabannya.
                      </p>
                      <button
                        type="button"
                        onClick={exportItemAnalysisExcel}
                        className="px-4 py-2 bg-[#0f294a] hover:bg-[#163863] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Analisis Soal (.xls)</span>
                      </button>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                      <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                        <Printer className="w-5 h-5" />
                      </div>
                      <h3 className="font-display font-bold text-base text-slate-900">
                        Cetak Laporan Resmi (PDF)
                      </h3>
                      <p className="text-sm text-slate-600">
                        Mencetak atau menyimpan laporan hasil ujian resmi ke format PDF melalui dialog cetak browser.
                      </p>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-4 py-2 bg-[#0f294a] hover:bg-[#163863] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Cetak Laporan PDF</span>
                      </button>
                    </div>
                  </div>

                  {/* Print-ready Official Report Preview */}
                  <div className="bg-white border border-slate-200 rounded-xl p-8">
                    <div className="border-b border-slate-300 pb-4 mb-5 flex justify-between items-start">
                      <div>
                        <h2 className="font-display font-bold text-lg text-slate-900">
                          Laporan Hasil Simulasi Ujian Matematika Kelas XI
                        </h2>
                        <p className="text-xs text-slate-600 mt-1">
                          Penilaian Sumatif Akhir Semester Ganjil · 30 Soal Pilihan Ganda · 33 Peserta
                        </p>
                      </div>
                      <div className="text-right text-xs text-slate-600 font-mono-tabular">
                        <p>Rata-rata: {data.summary.avgScore ?? '—'}</p>
                        <p>
                          Tertinggi: {data.summary.maxScore ?? '—'} · Terendah:{' '}
                          {data.summary.minScore ?? '—'}
                        </p>
                      </div>
                    </div>

                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-300 text-slate-700">
                          <th className="py-2 pr-3">No</th>
                          <th className="py-2 pr-3">Username</th>
                          <th className="py-2 pr-3">Nama Peserta</th>
                          <th className="py-2 pr-3">Kelas</th>
                          <th className="py-2 pr-3 text-right">Benar</th>
                          <th className="py-2 pr-3 text-right">Nilai</th>
                          <th className="py-2 pr-3 text-right">Pelanggaran</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {data.students.map((s) => (
                          <tr key={s.username}>
                            <td className="py-1.5 pr-3 font-mono-tabular">{s.number}</td>
                            <td className="py-1.5 pr-3 font-mono-tabular font-semibold">
                              {s.username}
                            </td>
                            <td className="py-1.5 pr-3">{s.name}</td>
                            <td className="py-1.5 pr-3">{s.className}</td>
                            <td className="py-1.5 pr-3 text-right font-mono-tabular">
                              {s.correctCount ?? '—'}
                            </td>
                            <td className="py-1.5 pr-3 text-right font-mono-tabular font-bold">
                              {s.score ?? '—'}
                            </td>
                            <td className="py-1.5 pr-3 text-right font-mono-tabular">
                              {s.violationCount}
                            </td>
                            <td className="py-1.5">{statusDisplay(s).label}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modal: Edit Student Profile */}
      {editStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={handleSaveStudentProfile}
            className="max-w-md w-full bg-white rounded-xl border border-slate-200 p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-base text-slate-900">
              Edit Profil Peserta ({editStudent.username})
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Siswa
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kelas
              </label>
              <input
                type="text"
                required
                value={editClass}
                onChange={(e) => setEditClass(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditStudent(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0f294a] text-white rounded-lg text-xs font-semibold"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Admin Special Reset Session */}
      {resetSessionTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={handleAdminResetSession}
            className="max-w-md w-full bg-white rounded-xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Reset Sesi Khusus Administrator ({resetSessionTarget.username})
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Peserta ini sudah memulai atau menyelesaikan ujian. Tindakan reset akan menghapus jawaban sebelumnya dan tercatat permanen di Audit Log.
                </p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Audit (wajib minimal 5 karakter)
              </label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={resetReason}
                onChange={(e) => setResetReason(e.target.value)}
                placeholder="Contoh: Gangguan listrik sekolah saat baru masuk sesi."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetSessionTarget(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-semibold"
              >
                Konfirmasi Reset Sesi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Single Password Reset Result */}
      {singleResetResult && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:hidden">
          <div className="max-w-sm w-full bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-display font-bold text-base text-slate-900">
              Password Baru ({singleResetResult.username})
            </h3>
            <p className="text-xs text-slate-600">
              Simpan atau bagikan password ini secara pribadi kepada siswa bersangkutan. Password hanya ditampilkan satu kali di layar ini.
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between font-mono-tabular text-base font-bold text-[#0f294a]">
              <span>{singleResetResult.password}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(singleResetResult.password);
                  showToast('Password disalin ke clipboard.');
                }}
                className="p-1.5 text-slate-500 hover:text-slate-900"
                title="Salin password"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSingleResetResult(null)}
                className="px-4 py-2 bg-[#0f294a] text-white rounded-lg text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Generated 33 Student Credentials Sheet */}
      {credModalRows && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:hidden">
          <div className="max-w-3xl w-full bg-white rounded-xl border border-slate-200 p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  Daftar Kredensial Akun Siswa (XI01–XI33)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Simpan file ini secara pribadi oleh guru. Password tersimpan dalam bentuk hash di server dan hanya ditampilkan saat pembuatan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCredModalRows(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadCsv(
                    'Kartu_Akun_XI01_XI33.csv',
                    ['Username', 'Nama Siswa', 'Kelas', 'Password'],
                    credModalRows.map((r) => [r.username, r.name, r.className, r.password])
                  );
                }}
                className="px-3.5 py-2 bg-[#0f294a] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Kartu Akun (.csv)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const text = credModalRows
                    .map((r) => `${r.username}\t${r.name}\t${r.className}\t${r.password}`)
                    .join('\n');
                  navigator.clipboard?.writeText(text);
                  showToast('Seluruh 33 akun disalin ke clipboard.');
                }}
                className="px-3.5 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Seluruh Akun</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Username</th>
                    <th className="py-2.5 px-3">Nama Siswa</th>
                    <th className="py-2.5 px-3">Kelas</th>
                    <th className="py-2.5 px-3">Password</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {credModalRows.map((row) => (
                    <tr key={row.username}>
                      <td className="py-2 px-3 font-mono-tabular font-semibold text-slate-900">
                        {row.username}
                      </td>
                      <td className="py-2 px-3 text-slate-700">{row.name}</td>
                      <td className="py-2 px-3 text-slate-600">{row.className}</td>
                      <td className="py-2 px-3 font-mono-tabular font-bold text-[#0f294a]">
                        {row.password}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Violation Log Detail */}
      {violationDetailStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:hidden">
          <div className="max-w-lg w-full bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Catatan Pelanggaran — {violationDetailStudent.username}
                </h3>
                <p className="text-xs text-slate-500">
                  {violationDetailStudent.name} · Total: {violationDetailStudent.violationCount} kejadian
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViolationDetailStudent(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {violationDetailStudent.violations.map((v) => (
                <div key={v.id} className="p-3 text-xs space-y-0.5">
                  <div className="flex justify-between font-mono-tabular text-slate-500">
                    <span className="font-semibold text-red-700">{v.type}</span>
                    <span>{formatDateTime(v.timestamp)}</span>
                  </div>
                  <p className="text-slate-700">{v.message}</p>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViolationDetailStudent(null)}
                className="px-4 py-2 bg-[#0f294a] text-white rounded-lg text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
