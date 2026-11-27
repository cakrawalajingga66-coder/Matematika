import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { AuthTokenPayload, signAuthToken, verifyAuthToken } from './server/auth.ts';
import { OptionKey } from './server/questions.ts';
import { examStore } from './server/store.ts';

interface AuthedRequest extends Request {
  auth?: AuthTokenPayload;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim();
}

function requireAuth(role: 'TEACHER' | 'STUDENT') {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const token = extractBearer(req);
    if (!token) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    const payload = verifyAuthToken(token);
    if (!payload || payload.role !== role) {
      res.status(403).json({ error: 'Akses ditolak untuk peran ini.' });
      return;
    }
    req.auth = payload;
    next();
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Background timer sweep every 5 seconds to guarantee auto-submit even if student closes browser
  setInterval(() => {
    examStore.sweepExpiredSessions();
  }, 5000);

  // Public exam metadata (NO credentials, NO answer keys)
  app.get('/api/public/exam-info', (_req, res) => {
    examStore.sweepExpiredSessions();
    const dash = examStore.getTeacherDashboard();
    res.json({
      serverNow: Date.now(),
      teacherSetupRequired: examStore.isTeacherSetupRequired(),
      examEnabled: dash.settings.examEnabled,
      durationMinutes: dash.settings.durationMinutes,
      scheduledStartAt: dash.settings.scheduledStartAt,
      totalQuestions: 30,
      totalStudents: 33,
    });
  });

  // First-run teacher claim (only when TEACHER_PASSWORD env is unset & not yet claimed)
  app.post('/api/auth/teacher-claim', (req, res) => {
    const { password } = req.body || {};
    if (typeof password !== 'string') {
      res.status(400).json({ error: 'Password wajib diisi.' });
      return;
    }
    const result = examStore.claimTeacherPassword(password);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const token = signAuthToken({ sub: 'GURU_XI', role: 'TEACHER' });
    res.json({ token, role: 'TEACHER', username: 'GURU_XI' });
  });

  // Teacher login
  app.post('/api/auth/teacher-login', (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }
    const result = examStore.verifyTeacherLogin(username, password);
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }
    const token = signAuthToken({ sub: 'GURU_XI', role: 'TEACHER' });
    res.json({ token, role: 'TEACHER', username: 'GURU_XI' });
  });

  // Student login (XI01 - XI33)
  app.post('/api/auth/student-login', (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }
    const result = examStore.verifyStudentLogin(username, password);
    if (!result.ok || !result.student || !result.sessionId) {
      res.status(result.code === 'EXAM_ALREADY_FINISHED' ? 403 : 401).json({
        error: result.error,
        code: result.code,
      });
      return;
    }
    const token = signAuthToken({
      sub: result.student.username,
      role: 'STUDENT',
      sessionId: result.sessionId,
    });
    res.json({
      token,
      role: 'STUDENT',
      username: result.student.username,
      name: result.student.name,
      className: result.student.className,
      status: result.student.status,
      resumed: Boolean(result.resumed),
    });
  });

  // Student endpoints
  app.get('/api/student/session', requireAuth('STUDENT'), (req: AuthedRequest, res) => {
    const payload = req.auth!;
    const result = examStore.getStudentExamPayload(payload.sub, payload.sessionId || '');
    if (!result.ok) {
      res.status(result.status || 400).json({ error: result.error, code: result.code });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/student/start', requireAuth('STUDENT'), (req: AuthedRequest, res) => {
    const payload = req.auth!;
    const result = examStore.startStudentExam(payload.sub, payload.sessionId || '');
    if (!result.ok) {
      res.status(409).json({ error: result.error, code: result.code });
      return;
    }
    const sessionData = examStore.getStudentExamPayload(payload.sub, payload.sessionId || '');
    res.json(sessionData.data);
  });

  app.post('/api/student/answer', requireAuth('STUDENT'), (req: AuthedRequest, res) => {
    const payload = req.auth!;
    const { questionId, choice } = req.body || {};
    if (
      typeof questionId !== 'number' ||
      !Number.isInteger(questionId) ||
      typeof choice !== 'string' ||
      !['A', 'B', 'C', 'D', 'E'].includes(choice)
    ) {
      res.status(400).json({ error: 'Payload jawaban tidak valid.' });
      return;
    }
    const result = examStore.recordStudentAnswer(
      payload.sub,
      payload.sessionId || '',
      questionId,
      choice as OptionKey
    );
    if (!result.ok) {
      res.status(409).json({ error: result.error, code: result.code });
      return;
    }
    res.json({ ok: true, answeredCount: result.answeredCount });
  });

  app.post('/api/student/violation', requireAuth('STUDENT'), (req: AuthedRequest, res) => {
    const payload = req.auth!;
    const { type, message } = req.body || {};
    const result = examStore.recordStudentViolation(
      payload.sub,
      payload.sessionId || '',
      typeof type === 'string' ? type : 'OTHER',
      typeof message === 'string' ? message : 'Pelanggaran terdeteksi'
    );
    if (!result.ok) {
      res.status(409).json({ error: result.error, code: result.code });
      return;
    }
    res.json(result);
  });

  app.post('/api/student/submit', requireAuth('STUDENT'), (req: AuthedRequest, res) => {
    const payload = req.auth!;
    const result = examStore.submitStudentExam(payload.sub, payload.sessionId || '');
    if (!result.ok) {
      res.status(409).json({ error: result.error, code: result.code });
      return;
    }
    const sessionData = examStore.getStudentExamPayload(payload.sub, payload.sessionId || '');
    res.json(sessionData.data);
  });

  // Teacher Admin endpoints
  app.get('/api/teacher/dashboard', requireAuth('TEACHER'), (_req, res) => {
    res.json(examStore.getTeacherDashboard());
  });

  app.post('/api/teacher/credentials/generate-all', requireAuth('TEACHER'), (_req, res) => {
    const credentials = examStore.generateAllStudentCredentials();
    res.json({ credentials });
  });

  app.post('/api/teacher/credentials/reset', requireAuth('TEACHER'), (req, res) => {
    const { username, customPassword } = req.body || {};
    if (typeof username !== 'string') {
      res.status(400).json({ error: 'Username siswa wajib diisi.' });
      return;
    }
    const result = examStore.resetStudentCredential(
      username.trim().toUpperCase(),
      typeof customPassword === 'string' ? customPassword : undefined
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.patch('/api/teacher/student', requireAuth('TEACHER'), (req, res) => {
    const { username, name, className } = req.body || {};
    if (typeof username !== 'string' || typeof name !== 'string' || typeof className !== 'string') {
      res.status(400).json({ error: 'Username, nama, dan kelas wajib diisi.' });
      return;
    }
    const result = examStore.updateStudentProfile(username.trim().toUpperCase(), name, className);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/teacher/student/reset-session', requireAuth('TEACHER'), (req, res) => {
    const { username, reason } = req.body || {};
    if (typeof username !== 'string' || typeof reason !== 'string') {
      res.status(400).json({ error: 'Username dan alasan audit wajib diisi.' });
      return;
    }
    const result = examStore.resetStudentExamSession(username.trim().toUpperCase(), reason);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.put('/api/teacher/settings', requireAuth('TEACHER'), (req, res) => {
    const result = examStore.updateExamSettings(req.body || {});
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ settings: result.settings });
  });

  app.post('/api/teacher/change-password', requireAuth('TEACHER'), (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Password lama dan password baru wajib diisi.' });
      return;
    }
    const result = examStore.changeTeacherPassword(currentPassword, newPassword);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Simulasi Ujian Matematika XI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
