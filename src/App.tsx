import { useCallback, useEffect, useState } from 'react';
import { ExamFinishedPage } from './components/ExamFinishedPage';
import { ExamInstructionsPage } from './components/ExamInstructionsPage';
import { ExamRunnerPage } from './components/ExamRunnerPage';
import { LoginPage } from './components/LoginPage';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentSessionPayload } from './types';

interface PublicExamInfo {
  serverNow: number;
  teacherSetupRequired: boolean;
  examEnabled: boolean;
  durationMinutes: number;
  scheduledStartAt: string | null;
  totalQuestions: number;
  totalStudents: number;
}

export default function App() {
  const [examInfo, setExamInfo] = useState<PublicExamInfo>({
    serverNow: Date.now(),
    teacherSetupRequired: false,
    examEnabled: true,
    durationMinutes: 60,
    scheduledStartAt: null,
    totalQuestions: 30,
    totalStudents: 33,
  });
  const [infoLoaded, setInfoLoaded] = useState(false);

  const [role, setRole] = useState<'NONE' | 'STUDENT' | 'TEACHER'>('NONE');
  const [token, setToken] = useState<string | null>(null);
  const [studentSession, setStudentSession] = useState<StudentSessionPayload | null>(null);
  const [supersededMsg, setSupersededMsg] = useState<string | null>(null);

  const loadExamInfo = useCallback(async () => {
    try {
      const res = await fetch('/api/public/exam-info');
      if (res.ok) {
        const data = (await res.json()) as PublicExamInfo;
        setExamInfo(data);
      }
    } finally {
      setInfoLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadExamInfo();
  }, [loadExamInfo]);

  const fetchStudentSession = useCallback(async (authToken: string) => {
    const res = await fetch('/api/student/session', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memuat sesi ujian.');
    }
    setStudentSession(data as StudentSessionPayload);
  }, []);

  const handleStudentLogin = async (newToken: string) => {
    setSupersededMsg(null);
    setToken(newToken);
    setRole('STUDENT');
    await fetchStudentSession(newToken);
  };

  const handleTeacherLogin = (newToken: string) => {
    setSupersededMsg(null);
    setToken(newToken);
    setRole('TEACHER');
    setStudentSession(null);
  };

  const handleStartExam = async () => {
    if (!token) return;
    const res = await fetch('/api/student/start', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memulai ujian.');
    }
    setStudentSession(data as StudentSessionPayload);
  };

  const handleLogout = () => {
    setRole('NONE');
    setToken(null);
    setStudentSession(null);
    loadExamInfo();
  };

  const handleSessionSuperseded = (message: string) => {
    setRole('NONE');
    setToken(null);
    setStudentSession(null);
    setSupersededMsg(message);
    loadExamInfo();
  };

  if (!infoLoaded) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Memuat aplikasi Simulasi Ujian Matematika XI...</p>
      </div>
    );
  }

  if (role === 'TEACHER' && token) {
    return <TeacherDashboard token={token} onLogout={handleLogout} />;
  }

  if (role === 'STUDENT' && token && studentSession) {
    if (studentSession.status === 'NOT_STARTED') {
      return (
        <ExamInstructionsPage
          session={studentSession}
          onStartExam={handleStartExam}
          onLogout={handleLogout}
        />
      );
    }

    if (studentSession.status === 'IN_PROGRESS') {
      return (
        <ExamRunnerPage
          token={token}
          initialSession={studentSession}
          onSessionUpdate={(updated) => setStudentSession(updated)}
          onSessionSuperseded={handleSessionSuperseded}
        />
      );
    }

    return <ExamFinishedPage session={studentSession} onExit={handleLogout} />;
  }

  return (
    <div>
      {supersededMsg && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-6 py-3 text-sm text-center">
          {supersededMsg}
        </div>
      )}
      <LoginPage
        examInfo={examInfo}
        onStudentLogin={handleStudentLogin}
        onTeacherLogin={handleTeacherLogin}
      />
    </div>
  );
}
