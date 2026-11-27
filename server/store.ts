import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  generateReadablePassword,
  hashPassword,
  timingSafeStringEqual,
  verifyPassword,
} from './auth.ts';
import {
  OptionKey,
  PUBLIC_QUESTIONS,
  PublicQuestion,
  SERVER_ANSWER_KEYS,
} from './questions.ts';

export type ExamStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'TIME_UP'
  | 'LOCKED_VIOLATION';

export type ViolationPolicy = 'LOG_ONLY' | 'WARN' | 'AUTO_SUBMIT';

export interface ViolationEvent {
  id: string;
  type: string;
  message: string;
  timestamp: number;
}

export interface StudentAccount {
  username: string;
  number: number;
  name: string;
  className: string;
  passwordHash: string | null;
  passwordSalt: string | null;
  credentialsInitialized: boolean;
  status: ExamStatus;
  startedAt: number | null;
  serverEndAt: number | null;
  finishedAt: number | null;
  durationSeconds: number | null;
  questionOrder: number[];
  optionOrders: Record<number, OptionKey[]>;
  displayedAnswers: Record<number, OptionKey>;
  answers: Record<number, OptionKey>;
  violations: ViolationEvent[];
  violationCount: number;
  lastActivityAt: number | null;
  activeSessionId: string | null;
  score: number | null;
  correctCount: number | null;
  wrongCount: number | null;
  unansweredCount: number | null;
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

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  actor: string;
  role: 'TEACHER' | 'STUDENT' | 'SYSTEM';
  action: string;
  target: string;
  detail: string;
}

export interface TeacherAuthState {
  claimed: boolean;
  passwordHash: string | null;
  passwordSalt: string | null;
  updatedAt: string | null;
}

interface PersistedState {
  teacherAuth: TeacherAuthState;
  settings: ExamSettings;
  students: Record<string, StudentAccount>;
  auditLogs: AuditLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = path.join(DATA_DIR, 'exam-state.json');

function createInitialStudents(): Record<string, StudentAccount> {
  const students: Record<string, StudentAccount> = {};
  for (let i = 1; i <= 33; i++) {
    const numStr = String(i).padStart(2, '0');
    const username = `XI${numStr}`;
    students[username] = {
      username,
      number: i,
      name: `Siswa ${username}`,
      className: 'XI-A',
      passwordHash: null,
      passwordSalt: null,
      credentialsInitialized: false,
      status: 'NOT_STARTED',
      startedAt: null,
      serverEndAt: null,
      finishedAt: null,
      durationSeconds: null,
      questionOrder: [],
      optionOrders: {},
      displayedAnswers: {},
      answers: {},
      violations: [],
      violationCount: 0,
      lastActivityAt: null,
      activeSessionId: null,
      score: null,
      correctCount: null,
      wrongCount: null,
      unansweredCount: null,
    };
  }
  return students;
}

function createInitialState(): PersistedState {
  return {
    teacherAuth: {
      claimed: false,
      passwordHash: null,
      passwordSalt: null,
      updatedAt: null,
    },
    settings: {
      examEnabled: true,
      durationMinutes: 60,
      scheduledStartAt: null,
      maxViolations: 3,
      violationPolicy: 'WARN',
      shuffleQuestions: true,
      shuffleOptions: false,
      showScoreToStudent: false,
      updatedAt: new Date().toISOString(),
    },
    students: createInitialStudents(),
    auditLogs: [
      {
        id: `log-${crypto.randomUUID()}`,
        timestamp: Date.now(),
        actor: 'SYSTEM',
        role: 'SYSTEM',
        action: 'SYSTEM_INIT',
        target: 'EXAM_DATABASE',
        detail: 'Inisialisasi 33 akun peserta (XI01–XI33) dan 30 butir soal Matematika XI.',
      },
    ],
  };
}

class ExamStore {
  private state: PersistedState;

  constructor() {
    this.state = this.load();
    this.sweepExpiredSessions();
  }

  private load(): PersistedState {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STATE_FILE)) {
        const raw = fs.readFileSync(STATE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && parsed.students && parsed.settings && parsed.teacherAuth) {
          // Ensure all 33 students exist
          const base = createInitialStudents();
          for (const key of Object.keys(base)) {
            if (!parsed.students[key]) {
              parsed.students[key] = base[key];
            }
          }
          if (!Array.isArray(parsed.auditLogs)) {
            parsed.auditLogs = [];
          }
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to load exam state, reinitializing:', err);
    }
    const fresh = createInitialState();
    this.saveState(fresh);
    return fresh;
  }

  private saveState(targetState: PersistedState = this.state): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${STATE_FILE}.tmp.${process.pid}`;
    fs.writeFileSync(tmpFile, JSON.stringify(targetState, null, 2), 'utf8');
    fs.renameSync(tmpFile, STATE_FILE);
  }

  private addAudit(
    actor: string,
    role: 'TEACHER' | 'STUDENT' | 'SYSTEM',
    action: string,
    target: string,
    detail: string
  ): void {
    this.state.auditLogs.unshift({
      id: `log-${crypto.randomUUID()}`,
      timestamp: Date.now(),
      actor,
      role,
      action,
      target,
      detail,
    });
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 500);
    }
  }

  public isTeacherSetupRequired(): boolean {
    if (this.state.teacherAuth.claimed && this.state.teacherAuth.passwordHash && this.state.teacherAuth.passwordSalt) {
      return false;
    }
    const envPass = process.env.TEACHER_PASSWORD;
    if (envPass && envPass.trim().length > 0) {
      return false;
    }
    return true;
  }

  public claimTeacherPassword(password: string): { ok: boolean; error?: string } {
    if (this.state.teacherAuth.claimed) {
      return { ok: false, error: 'Akun guru GURU_XI sudah diaktifkan sebelumnya.' };
    }
    const envPass = process.env.TEACHER_PASSWORD;
    if (envPass && envPass.trim().length > 0) {
      return { ok: false, error: 'Password guru sudah dikonfigurasi melalui environment server.' };
    }
    if (password.length < 8 || password.length > 128) {
      return { ok: false, error: 'Password guru minimal 8 karakter dan maksimal 128 karakter.' };
    }
    const { hash, salt } = hashPassword(password);
    this.state.teacherAuth = {
      claimed: true,
      passwordHash: hash,
      passwordSalt: salt,
      updatedAt: new Date().toISOString(),
    };
    this.addAudit('GURU_XI', 'TEACHER', 'TEACHER_CLAIMED', 'GURU_XI', 'Aktivasi awal password administrator GURU_XI.');
    this.saveState();
    return { ok: true };
  }

  public verifyTeacherLogin(username: string, password: string): { ok: boolean; error?: string } {
    if (username.trim().toUpperCase() !== 'GURU_XI') {
      return { ok: false, error: 'Username administrator tidak valid.' };
    }
    if (
      this.state.teacherAuth.claimed &&
      this.state.teacherAuth.passwordHash &&
      this.state.teacherAuth.passwordSalt
    ) {
      const valid = verifyPassword(
        password,
        this.state.teacherAuth.passwordHash,
        this.state.teacherAuth.passwordSalt
      );
      if (!valid) {
        return { ok: false, error: 'Username atau password guru salah.' };
      }
      this.addAudit('GURU_XI', 'TEACHER', 'TEACHER_LOGIN', 'GURU_XI', 'Guru masuk ke dashboard administrasi.');
      this.saveState();
      return { ok: true };
    }
    const envPass = process.env.TEACHER_PASSWORD;
    if (envPass && envPass.trim().length > 0) {
      if (!timingSafeStringEqual(password, envPass)) {
        return { ok: false, error: 'Username atau password guru salah.' };
      }
      this.addAudit('GURU_XI', 'TEACHER', 'TEACHER_LOGIN', 'GURU_XI', 'Guru masuk ke dashboard administrasi.');
      this.saveState();
      return { ok: true };
    }
    return { ok: false, error: 'Akun guru belum diaktifkan. Silakan tetapkan password awal terlebih dahulu.' };
  }

  public changeTeacherPassword(
    currentPassword: string,
    newPassword: string
  ): { ok: boolean; error?: string } {
    let validCurrent = false;
    if (
      this.state.teacherAuth.claimed &&
      this.state.teacherAuth.passwordHash &&
      this.state.teacherAuth.passwordSalt
    ) {
      validCurrent = verifyPassword(
        currentPassword,
        this.state.teacherAuth.passwordHash,
        this.state.teacherAuth.passwordSalt
      );
    } else {
      const envPass = process.env.TEACHER_PASSWORD;
      if (envPass && envPass.trim().length > 0) {
        validCurrent = timingSafeStringEqual(currentPassword, envPass);
      } else {
        return { ok: false, error: 'Akun guru belum diaktifkan.' };
      }
    }
    if (!validCurrent) {
      return { ok: false, error: 'Password saat ini salah.' };
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return { ok: false, error: 'Password baru minimal 8 karakter dan maksimal 128 karakter.' };
    }
    const { hash, salt } = hashPassword(newPassword);
    this.state.teacherAuth = {
      claimed: true,
      passwordHash: hash,
      passwordSalt: salt,
      updatedAt: new Date().toISOString(),
    };
    this.addAudit('GURU_XI', 'TEACHER', 'TEACHER_PASSWORD_CHANGED', 'GURU_XI', 'Password administrator GURU_XI berhasil diperbarui.');
    this.saveState();
    return { ok: true };
  }

  public sweepExpiredSessions(): void {
    const now = Date.now();
    let changed = false;
    for (const student of Object.values(this.state.students)) {
      if (student.status === 'IN_PROGRESS' && student.serverEndAt && now >= student.serverEndAt) {
        this.finalizeStudentInternal(student, 'TIME_UP', student.serverEndAt);
        this.addAudit(
          'SYSTEM',
          'SYSTEM',
          'AUTO_SUBMIT_TIME_UP',
          student.username,
          `Waktu ujian ${student.username} habis. Jawaban dikunci dan dinilai otomatis (Nilai: ${student.score}).`
        );
        changed = true;
      }
    }
    if (changed) {
      this.saveState();
    }
  }

  private finalizeStudentInternal(
    student: StudentAccount,
    finalStatus: 'COMPLETED' | 'TIME_UP' | 'LOCKED_VIOLATION',
    finishedTimestamp: number
  ): void {
    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;

    for (const keyEntry of SERVER_ANSWER_KEYS) {
      const selected = student.answers[keyEntry.id];
      if (!selected) {
        unansweredCount++;
      } else if (selected === keyEntry.correctOption) {
        correctCount++;
      } else {
        wrongCount++;
      }
    }

    const score = Number(((correctCount / SERVER_ANSWER_KEYS.length) * 100).toFixed(2));
    const maxAllowedMs = this.state.settings.durationMinutes * 60_000;
    const rawElapsedMs = student.startedAt ? Math.max(0, finishedTimestamp - student.startedAt) : 0;
    const clampedSeconds = Math.round(Math.min(rawElapsedMs, maxAllowedMs) / 1000);

    student.status = finalStatus;
    student.finishedAt = finishedTimestamp;
    student.durationSeconds = clampedSeconds;
    student.correctCount = correctCount;
    student.wrongCount = wrongCount;
    student.unansweredCount = unansweredCount;
    student.score = score;
    student.lastActivityAt = finishedTimestamp;
  }

  public verifyStudentLogin(
    rawUsername: string,
    password: string
  ): {
    ok: boolean;
    error?: string;
    code?: string;
    student?: StudentAccount;
    sessionId?: string;
    resumed?: boolean;
  } {
    this.sweepExpiredSessions();
    const username = rawUsername.trim().toUpperCase();
    const student = this.state.students[username];
    if (!student) {
      return { ok: false, error: 'Username atau password tidak valid.' };
    }
    if (!student.credentialsInitialized || !student.passwordHash || !student.passwordSalt) {
      return {
        ok: false,
        error: 'Kredensial siswa belum diaktifkan oleh guru. Silakan hubungi pengawas ujian.',
      };
    }
    const valid = verifyPassword(password, student.passwordHash, student.passwordSalt);
    if (!valid) {
      return { ok: false, error: 'Username atau password salah.' };
    }

    if (
      student.status === 'COMPLETED' ||
      student.status === 'TIME_UP' ||
      student.status === 'LOCKED_VIOLATION'
    ) {
      this.addAudit(
        username,
        'STUDENT',
        'LOGIN_REJECTED_FINISHED',
        username,
        `Percobaan login ditolak karena sesi ujian sudah berstatus ${student.status}.`
      );
      this.saveState();
      return {
        ok: false,
        code: 'EXAM_ALREADY_FINISHED',
        error: 'Akun ini sudah menyelesaikan ujian dan tidak dapat digunakan untuk sesi kedua.',
      };
    }

    if (student.status === 'NOT_STARTED') {
      if (!this.state.settings.examEnabled) {
        return {
          ok: false,
          code: 'EXAM_DISABLED',
          error: 'Ujian belum dibuka oleh guru. Silakan tunggu hingga pengawas mengaktifkan ujian.',
        };
      }
      if (this.state.settings.scheduledStartAt) {
        const schedMs = Date.parse(this.state.settings.scheduledStartAt);
        if (!Number.isNaN(schedMs) && Date.now() < schedMs) {
          return {
            ok: false,
            code: 'EXAM_NOT_YET_SCHEDULED',
            error: `Ujian dijadwalkan dibuka pada ${new Date(schedMs).toLocaleString('id-ID')}.`,
          };
        }
      }
    }

    const newSessionId = crypto.randomUUID();
    const wasInProgress = student.status === 'IN_PROGRESS';
    student.activeSessionId = newSessionId;
    student.lastActivityAt = Date.now();

    if (wasInProgress) {
      this.addAudit(
        username,
        'STUDENT',
        'SESSION_RESUMED',
        username,
        'Siswa autentikasi ulang dan melanjutkan sesi ujian yang sedang berjalan.'
      );
    } else {
      this.addAudit(username, 'STUDENT', 'STUDENT_LOGIN', username, 'Siswa masuk ke halaman petunjuk ujian.');
    }

    this.saveState();
    return {
      ok: true,
      student,
      sessionId: newSessionId,
      resumed: wasInProgress,
    };
  }

  public startStudentExam(
    username: string,
    sessionId: string
  ): { ok: boolean; error?: string; code?: string; student?: StudentAccount } {
    this.sweepExpiredSessions();
    const student = this.state.students[username];
    if (!student) return { ok: false, error: 'Peserta tidak ditemukan.' };
    if (student.activeSessionId !== sessionId) {
      return { ok: false, code: 'SESSION_SUPERSEDED', error: 'Sesi login telah digantikan atau tidak valid.' };
    }
    if (
      student.status === 'COMPLETED' ||
      student.status === 'TIME_UP' ||
      student.status === 'LOCKED_VIOLATION'
    ) {
      return { ok: false, code: 'EXAM_ALREADY_FINISHED', error: 'Ujian telah berakhir untuk akun ini.' };
    }

    // If already started, return existing session without resetting timer (atomic one-time start)
    if (student.status === 'IN_PROGRESS' && student.startedAt && student.serverEndAt) {
      return { ok: true, student };
    }

    if (!this.state.settings.examEnabled) {
      return { ok: false, code: 'EXAM_DISABLED', error: 'Ujian sedang dinonaktifkan oleh guru.' };
    }

    const now = Date.now();
    const durationMs = this.state.settings.durationMinutes * 60_000;
    const questionIds = PUBLIC_QUESTIONS.map((q) => q.id);
    if (this.state.settings.shuffleQuestions) {
      for (let i = questionIds.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [questionIds[i], questionIds[j]] = [questionIds[j], questionIds[i]];
      }
    }

    const optionOrders: Record<number, OptionKey[]> = {};
    const baseKeys: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];
    for (const qId of questionIds) {
      const order = [...baseKeys];
      if (this.state.settings.shuffleOptions) {
        for (let i = order.length - 1; i > 0; i--) {
          const j = crypto.randomInt(0, i + 1);
          [order[i], order[j]] = [order[j], order[i]];
        }
      }
      optionOrders[qId] = order;
    }

    student.status = 'IN_PROGRESS';
    student.startedAt = now;
    student.serverEndAt = now + durationMs;
    student.questionOrder = questionIds;
    student.optionOrders = optionOrders;
    student.lastActivityAt = now;

    this.addAudit(
      username,
      'STUDENT',
      'EXAM_STARTED',
      username,
      `Sesi ujian dimulai (${this.state.settings.durationMinutes} menit). Akun terkunci untuk sesi tunggal.`
    );
    this.saveState();
    return { ok: true, student };
  }

  public getStudentExamPayload(username: string, sessionId: string) {
    this.sweepExpiredSessions();
    const student = this.state.students[username];
    if (!student) return { ok: false, status: 404, error: 'Peserta tidak ditemukan.' };
    if (student.activeSessionId !== sessionId) {
      return {
        ok: false,
        status: 401,
        code: 'SESSION_SUPERSEDED',
        error: 'Sesi Anda telah dibuka di perangkat/tab lain atau kedaluwarsa.',
      };
    }

    student.lastActivityAt = Date.now();
    this.saveState();

    const baseInfo = {
      username: student.username,
      name: student.name,
      className: student.className,
      status: student.status,
      startedAt: student.startedAt,
      serverEndAt: student.serverEndAt,
      finishedAt: student.finishedAt,
      durationSeconds: student.durationSeconds,
      violationCount: student.violationCount,
      serverNow: Date.now(),
      settings: {
        durationMinutes: this.state.settings.durationMinutes,
        maxViolations: this.state.settings.maxViolations,
        violationPolicy: this.state.settings.violationPolicy,
        showScoreToStudent: this.state.settings.showScoreToStudent,
      },
    };

    if (student.status === 'NOT_STARTED') {
      return { ok: true, data: { ...baseInfo, questions: [], answers: {} } };
    }

    if (
      student.status === 'COMPLETED' ||
      student.status === 'TIME_UP' ||
      student.status === 'LOCKED_VIOLATION'
    ) {
      return {
        ok: true,
        data: {
          ...baseInfo,
          questions: [],
          answers: {},
          answeredCount: Object.keys(student.answers).length,
          score: this.state.settings.showScoreToStudent ? student.score : null,
          correctCount: this.state.settings.showScoreToStudent ? student.correctCount : null,
        },
      };
    }

    // Build ordered, sanitized public questions without answer keys
    const questionMap = new Map(PUBLIC_QUESTIONS.map((q) => [q.id, q]));
    const letters: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];
    const orderedQuestions: PublicQuestion[] = student.questionOrder.map((qId) => {
      const q = questionMap.get(qId)!;
      const order = student.optionOrders[qId] || letters;
      const optionByOrig = new Map(q.options.map((opt) => [opt.key, opt.text]));
      return {
        id: q.id,
        topic: q.topic,
        prompt: q.prompt,
        ...(q.diagramUrl ? { diagramUrl: q.diagramUrl } : {}),
        options: order.map((origKey, idx) => ({
          key: letters[idx],
          text: optionByOrig.get(origKey) || '',
        })),
      };
    });

    return {
      ok: true,
      data: {
        ...baseInfo,
        questions: orderedQuestions,
        answers: student.displayedAnswers,
      },
    };
  }

  public recordStudentAnswer(
    username: string,
    sessionId: string,
    questionId: number,
    displayedChoice: OptionKey
  ): { ok: boolean; error?: string; code?: string; answeredCount?: number } {
    this.sweepExpiredSessions();
    const student = this.state.students[username];
    if (!student) return { ok: false, error: 'Peserta tidak ditemukan.' };
    if (student.activeSessionId !== sessionId) {
      return { ok: false, code: 'SESSION_SUPERSEDED', error: 'Sesi tidak valid atau dibuka di tempat lain.' };
    }
    if (student.status !== 'IN_PROGRESS' || !student.serverEndAt) {
      return { ok: false, code: 'EXAM_ALREADY_FINISHED', error: 'Ujian sudah selesai atau waktu habis.' };
    }
    if (Date.now() >= student.serverEndAt) {
      this.finalizeStudentInternal(student, 'TIME_UP', student.serverEndAt);
      this.saveState();
      return { ok: false, code: 'EXAM_TIME_EXPIRED', error: 'Waktu ujian telah habis.' };
    }
    if (!student.questionOrder.includes(questionId)) {
      return { ok: false, error: 'Nomor soal tidak valid.' };
    }

    const letters: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];
    const idx = letters.indexOf(displayedChoice);
    if (idx === -1) return { ok: false, error: 'Pilihan jawaban tidak valid.' };

    const order = student.optionOrders[questionId] || letters;
    const originalChoice = order[idx];

    student.displayedAnswers[questionId] = displayedChoice;
    student.answers[questionId] = originalChoice;
    student.lastActivityAt = Date.now();
    this.saveState();

    return { ok: true, answeredCount: Object.keys(student.answers).length };
  }

  public recordStudentViolation(
    username: string,
    sessionId: string,
    type: string,
    message: string
  ): {
    ok: boolean;
    error?: string;
    code?: string;
    violationCount?: number;
    maxViolations?: number;
    policy?: ViolationPolicy;
    autoSubmitted?: boolean;
  } {
    this.sweepExpiredSessions();
    const student = this.state.students[username];
    if (!student) return { ok: false, error: 'Peserta tidak ditemukan.' };
    if (student.activeSessionId !== sessionId) {
      return { ok: false, code: 'SESSION_SUPERSEDED', error: 'Sesi tidak valid.' };
    }
    if (student.status !== 'IN_PROGRESS') {
      return { ok: false, code: 'EXAM_ALREADY_FINISHED', error: 'Ujian sudah berakhir.' };
    }

    const sanitizedType = String(type || 'UNKNOWN').slice(0, 60);
    const sanitizedMsg = String(message || 'Pelanggaran terdeteksi').slice(0, 200);
    const now = Date.now();

    student.violations.push({
      id: `vio-${crypto.randomUUID()}`,
      type: sanitizedType,
      message: sanitizedMsg,
      timestamp: now,
    });
    student.violationCount = student.violations.length;
    student.lastActivityAt = now;

    this.addAudit(
      username,
      'STUDENT',
      'VIOLATION_DETECTED',
      username,
      `Pelanggaran #${student.violationCount} (${sanitizedType}): ${sanitizedMsg}`
    );

    let autoSubmitted = false;
    if (
      this.state.settings.violationPolicy === 'AUTO_SUBMIT' &&
      student.violationCount >= this.state.settings.maxViolations
    ) {
      this.finalizeStudentInternal(student, 'LOCKED_VIOLATION', now);
      this.addAudit(
        'SYSTEM',
        'SYSTEM',
        'AUTO_SUBMIT_VIOLATION',
        username,
        `Ujian diakhiri otomatis karena mencapai batas ${this.state.settings.maxViolations} pelanggaran.`
      );
      autoSubmitted = true;
    }

    this.saveState();
    return {
      ok: true,
      violationCount: student.violationCount,
      maxViolations: this.state.settings.maxViolations,
      policy: this.state.settings.violationPolicy,
      autoSubmitted,
    };
  }

  public submitStudentExam(
    username: string,
    sessionId: string
  ): { ok: boolean; error?: string; code?: string } {
    this.sweepExpiredSessions();
    const student = this.state.students[username];
    if (!student) return { ok: false, error: 'Peserta tidak ditemukan.' };
    if (student.activeSessionId !== sessionId) {
      return { ok: false, code: 'SESSION_SUPERSEDED', error: 'Sesi tidak valid.' };
    }
    if (
      student.status === 'COMPLETED' ||
      student.status === 'TIME_UP' ||
      student.status === 'LOCKED_VIOLATION'
    ) {
      return { ok: true };
    }
    if (student.status !== 'IN_PROGRESS') {
      return { ok: false, error: 'Ujian belum dimulai.' };
    }

    const now = Date.now();
    const finalStatus: ExamStatus =
      student.serverEndAt && now >= student.serverEndAt ? 'TIME_UP' : 'COMPLETED';
    const finishedAt =
      finalStatus === 'TIME_UP' && student.serverEndAt ? student.serverEndAt : now;

    this.finalizeStudentInternal(student, finalStatus, finishedAt);
    this.addAudit(
      username,
      'STUDENT',
      'EXAM_SUBMITTED',
      username,
      `Siswa mengumpulkan ujian (${Object.keys(student.answers).length}/30 terjawab, nilai: ${student.score}).`
    );
    this.saveState();
    return { ok: true };
  }

  public getTeacherDashboard() {
    this.sweepExpiredSessions();
    const now = Date.now();
    const studentList = Object.values(this.state.students)
      .sort((a, b) => a.number - b.number)
      .map((s) => {
        const remainingSeconds =
          s.status === 'IN_PROGRESS' && s.serverEndAt
            ? Math.max(0, Math.floor((s.serverEndAt - now) / 1000))
            : 0;
        const isDisconnected =
          s.status === 'IN_PROGRESS' &&
          s.lastActivityAt !== null &&
          now - s.lastActivityAt > 35_000;
        return {
          username: s.username,
          number: s.number,
          name: s.name,
          className: s.className,
          credentialsInitialized: s.credentialsInitialized,
          status: s.status,
          isDisconnected,
          startedAt: s.startedAt,
          serverEndAt: s.serverEndAt,
          finishedAt: s.finishedAt,
          durationSeconds: s.durationSeconds,
          remainingSeconds,
          answeredCount: Object.keys(s.answers).length,
          violationCount: s.violationCount,
          violations: s.violations.slice(-20),
          lastActivityAt: s.lastActivityAt,
          score: s.score,
          correctCount: s.correctCount,
          wrongCount: s.wrongCount,
          unansweredCount: s.unansweredCount,
        };
      });

    const finishedStudents = studentList.filter(
      (s) => s.status === 'COMPLETED' || s.status === 'TIME_UP' || s.status === 'LOCKED_VIOLATION'
    );
    const scores = finishedStudents.map((s) => s.score ?? 0);
    const avgScore =
      scores.length > 0 ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : null;
    const maxScore = scores.length > 0 ? Math.max(...scores) : null;
    const minScore = scores.length > 0 ? Math.min(...scores) : null;

    const itemAnalysis = this.computeItemAnalysis();

    return {
      serverNow: now,
      settings: this.state.settings,
      summary: {
        totalStudents: studentList.length,
        notStarted: studentList.filter((s) => s.status === 'NOT_STARTED').length,
        inProgress: studentList.filter((s) => s.status === 'IN_PROGRESS').length,
        completed: finishedStudents.length,
        withViolationsOrLate: studentList.filter(
          (s) => s.violationCount > 0 || s.status === 'TIME_UP' || s.status === 'LOCKED_VIOLATION'
        ).length,
        avgScore,
        maxScore,
        minScore,
      },
      students: studentList,
      itemAnalysis,
      answerKeys: SERVER_ANSWER_KEYS,
      questions: PUBLIC_QUESTIONS,
      auditLogs: this.state.auditLogs.slice(0, 150),
    };
  }

  private computeItemAnalysis() {
    const finished = Object.values(this.state.students).filter(
      (s) => s.status === 'COMPLETED' || s.status === 'TIME_UP' || s.status === 'LOCKED_VIOLATION'
    );
    const total = finished.length;

    const items = SERVER_ANSWER_KEYS.map((keyItem) => {
      let correct = 0;
      let wrong = 0;
      let unanswered = 0;

      for (const s of finished) {
        const ans = s.answers[keyItem.id];
        if (!ans) unanswered++;
        else if (ans === keyItem.correctOption) correct++;
        else wrong++;
      }

      const correctPct = total > 0 ? Number(((correct / total) * 100).toFixed(1)) : 0;
      const wrongPct = total > 0 ? Number(((wrong / total) * 100).toFixed(1)) : 0;
      const unansweredPct = total > 0 ? Number(((unanswered / total) * 100).toFixed(1)) : 0;

      return {
        questionNumber: keyItem.id,
        topic: keyItem.topic,
        correctOption: keyItem.correctOption,
        totalEvaluated: total,
        correct,
        wrong,
        unanswered,
        correctPct,
        wrongPct,
        unansweredPct,
      };
    });

    let easiestQuestion: number | null = null;
    let hardestQuestion: number | null = null;
    if (total > 0) {
      const sorted = [...items].sort((a, b) => b.correctPct - a.correctPct);
      easiestQuestion = sorted[0]?.questionNumber ?? null;
      hardestQuestion = sorted[sorted.length - 1]?.questionNumber ?? null;
    }

    return {
      totalEvaluated: total,
      easiestQuestion,
      hardestQuestion,
      items,
    };
  }

  public generateAllStudentCredentials(): {
    username: string;
    name: string;
    className: string;
    password: string;
    skipped: boolean;
  }[] {
    const generated: {
      username: string;
      name: string;
      className: string;
      password: string;
      skipped: boolean;
    }[] = [];

    for (let i = 1; i <= 33; i++) {
      const username = `XI${String(i).padStart(2, '0')}`;
      const student = this.state.students[username];
      if (!student) continue;
      if (student.status !== 'NOT_STARTED') {
        generated.push({
          username,
          name: student.name,
          className: student.className,
          password: '(Sudah mulai ujian - tidak diubah)',
          skipped: true,
        });
        continue;
      }
      const password = generateReadablePassword(8);
      const { hash, salt } = hashPassword(password);
      student.passwordHash = hash;
      student.passwordSalt = salt;
      student.credentialsInitialized = true;
      generated.push({
        username,
        name: student.name,
        className: student.className,
        password,
        skipped: false,
      });
    }

    this.addAudit(
      'GURU_XI',
      'TEACHER',
      'CREDENTIALS_GENERATED_ALL',
      'XI01–XI33',
      'Guru membuat/memperbarui kredensial akun siswa yang belum memulai ujian.'
    );
    this.saveState();
    return generated;
  }

  public resetStudentCredential(
    username: string,
    customPassword?: string
  ): { ok: boolean; error?: string; username?: string; password?: string } {
    const student = this.state.students[username];
    if (!student) return { ok: false, error: 'Akun siswa tidak ditemukan.' };
    if (student.status !== 'NOT_STARTED') {
      return {
        ok: false,
        error: 'Tidak dapat mengubah kredensial siswa yang sudah memulai atau menyelesaikan ujian.',
      };
    }
    const password =
      customPassword && customPassword.trim().length >= 6
        ? customPassword.trim().slice(0, 64)
        : generateReadablePassword(8);
    const { hash, salt } = hashPassword(password);
    student.passwordHash = hash;
    student.passwordSalt = salt;
    student.credentialsInitialized = true;
    this.addAudit('GURU_XI', 'TEACHER', 'CREDENTIAL_RESET', username, `Password akun ${username} diatur ulang.`);
    this.saveState();
    return { ok: true, username, password };
  }

  public updateStudentProfile(
    username: string,
    name: string,
    className: string
  ): { ok: boolean; error?: string } {
    const student = this.state.students[username];
    if (!student) return { ok: false, error: 'Akun siswa tidak ditemukan.' };
    const cleanName = name.trim().slice(0, 120);
    const cleanClass = className.trim().slice(0, 40);
    if (!cleanName || !cleanClass) {
      return { ok: false, error: 'Nama siswa dan kelas wajib diisi.' };
    }
    student.name = cleanName;
    student.className = cleanClass;
    this.addAudit(
      'GURU_XI',
      'TEACHER',
      'STUDENT_UPDATED',
      username,
      `Profil diperbarui: ${cleanName} (${cleanClass}).`
    );
    this.saveState();
    return { ok: true };
  }

  public resetStudentExamSession(
    username: string,
    reason: string
  ): { ok: boolean; error?: string } {
    const student = this.state.students[username];
    if (!student) return { ok: false, error: 'Akun siswa tidak ditemukan.' };
    const cleanReason = reason.trim();
    if (cleanReason.length < 5) {
      return { ok: false, error: 'Alasan audit wajib diisi (minimal 5 karakter).' };
    }
    const prevStatus = student.status;
    student.status = 'NOT_STARTED';
    student.startedAt = null;
    student.serverEndAt = null;
    student.finishedAt = null;
    student.durationSeconds = null;
    student.questionOrder = [];
    student.optionOrders = {};
    student.displayedAnswers = {};
    student.answers = {};
    student.violations = [];
    student.violationCount = 0;
    student.lastActivityAt = null;
    student.activeSessionId = null;
    student.score = null;
    student.correctCount = null;
    student.wrongCount = null;
    student.unansweredCount = null;

    this.addAudit(
      'GURU_XI',
      'TEACHER',
      'ADMIN_EXAM_RESET',
      username,
      `Reset sesi ujian dari status ${prevStatus} oleh administrator. Alasan: ${cleanReason.slice(0, 250)}`
    );
    this.saveState();
    return { ok: true };
  }

  public updateExamSettings(patch: Partial<ExamSettings>): { ok: boolean; error?: string; settings?: ExamSettings } {
    const next = { ...this.state.settings };
    if (typeof patch.examEnabled === 'boolean') next.examEnabled = patch.examEnabled;
    if (typeof patch.durationMinutes === 'number') {
      if (patch.durationMinutes < 5 || patch.durationMinutes > 240) {
        return { ok: false, error: 'Durasi ujian harus antara 5 hingga 240 menit.' };
      }
      next.durationMinutes = Math.round(patch.durationMinutes);
    }
    if (patch.scheduledStartAt !== undefined) {
      next.scheduledStartAt = patch.scheduledStartAt ? String(patch.scheduledStartAt).slice(0, 64) : null;
    }
    if (typeof patch.maxViolations === 'number') {
      if (patch.maxViolations < 1 || patch.maxViolations > 20) {
        return { ok: false, error: 'Batas pelanggaran harus antara 1 hingga 20.' };
      }
      next.maxViolations = Math.round(patch.maxViolations);
    }
    if (patch.violationPolicy && ['LOG_ONLY', 'WARN', 'AUTO_SUBMIT'].includes(patch.violationPolicy)) {
      next.violationPolicy = patch.violationPolicy;
    }
    if (typeof patch.shuffleQuestions === 'boolean') next.shuffleQuestions = patch.shuffleQuestions;
    if (typeof patch.shuffleOptions === 'boolean') next.shuffleOptions = patch.shuffleOptions;
    if (typeof patch.showScoreToStudent === 'boolean') next.showScoreToStudent = patch.showScoreToStudent;

    next.updatedAt = new Date().toISOString();
    this.state.settings = next;
    this.addAudit(
      'GURU_XI',
      'TEACHER',
      'SETTINGS_UPDATED',
      'EXAM_SETTINGS',
      `Pengaturan diperbarui: aktif=${next.examEnabled}, durasi=${next.durationMinutes}m, kebijakan=${next.violationPolicy} (maks ${next.maxViolations}), tampilkanNilai=${next.showScoreToStudent}.`
    );
    this.saveState();
    return { ok: true, settings: next };
  }
}

export const examStore = new ExamStore();
