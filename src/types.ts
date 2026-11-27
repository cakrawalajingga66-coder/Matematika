export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export type ExamStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'TIME_UP'
  | 'LOCKED_VIOLATION';

export type ViolationPolicy = 'LOG_ONLY' | 'WARN' | 'AUTO_SUBMIT';

export interface PublicQuestion {
  id: number;
  topic: string;
  prompt: string;
  diagramUrl?: string;
  options: { key: OptionKey; text: string }[];
}

export interface StudentSessionPayload {
  username: string;
  name: string;
  className: string;
  status: ExamStatus;
  startedAt: number | null;
  serverEndAt: number | null;
  finishedAt: number | null;
  durationSeconds: number | null;
  violationCount: number;
  serverNow: number;
  answeredCount?: number;
  score?: number | null;
  correctCount?: number | null;
  settings: {
    durationMinutes: number;
    maxViolations: number;
    violationPolicy: ViolationPolicy;
    showScoreToStudent: boolean;
  };
  questions: PublicQuestion[];
  answers: Record<number, OptionKey>;
}

export interface ExamSettings {
  examEnabled: boolean;
  durationMinutes: number;
  scheduledStartAt: string | null;
  maxViolations: number;
  violationPolicy: ViolationPolicy;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showScoreToStudent: boolean;
  updatedAt: string;
}

export interface TeacherStudentRow {
  username: string;
  number: number;
  name: string;
  className: string;
  credentialsInitialized: boolean;
  status: ExamStatus;
  isDisconnected: boolean;
  startedAt: number | null;
  serverEndAt: number | null;
  finishedAt: number | null;
  durationSeconds: number | null;
  remainingSeconds: number;
  answeredCount: number;
  violationCount: number;
  violations: { id: string; type: string; message: string; timestamp: number }[];
  lastActivityAt: number | null;
  score: number | null;
  correctCount: number | null;
  wrongCount: number | null;
  unansweredCount: number | null;
}

export interface ItemAnalysisRow {
  questionNumber: number;
  topic: string;
  correctOption: OptionKey;
  totalEvaluated: number;
  correct: number;
  wrong: number;
  unanswered: number;
  correctPct: number;
  wrongPct: number;
  unansweredPct: number;
}

export interface TeacherDashboardPayload {
  serverNow: number;
  settings: ExamSettings;
  summary: {
    totalStudents: number;
    notStarted: number;
    inProgress: number;
    completed: number;
    withViolationsOrLate: number;
    avgScore: number | null;
    maxScore: number | null;
    minScore: number | null;
  };
  students: TeacherStudentRow[];
  itemAnalysis: {
    totalEvaluated: number;
    easiestQuestion: number | null;
    hardestQuestion: number | null;
    items: ItemAnalysisRow[];
  };
  answerKeys: {
    id: number;
    topic: string;
    correctOption: OptionKey;
    explanation: string;
  }[];
  questions: PublicQuestion[];
  auditLogs: {
    id: string;
    timestamp: number;
    actor: string;
    role: 'TEACHER' | 'STUDENT' | 'SYSTEM';
    action: string;
    target: string;
    detail: string;
  }[];
}
