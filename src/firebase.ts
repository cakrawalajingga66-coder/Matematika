import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export async function signInTeacherWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const user = result.user;

  if (user.emailVerified && user.email) {
    const adminPath = `admins/${user.uid}`;
    try {
      await setDoc(
        doc(db, 'admins', user.uid),
        {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || 'Guru Matematika XI',
          role: 'TEACHER_ADMIN',
          createdAt: serverTimestamp(),
        },
        { merge: false }
      );
    } catch (err) {
      // If doc already exists (update blocked by rule), verify existence silently
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('Missing or insufficient permissions')) {
        console.warn('Admin doc registration check:', err);
      }
      try {
        await getDocFromServer(doc(db, 'admins', user.uid));
      } catch (getErr) {
        handleFirestoreError(getErr, OperationType.GET, adminPath);
      }
    }
  }
  return user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export interface SyncPayload {
  settings: {
    examEnabled: boolean;
    durationMinutes: number;
    scheduledStartAt: string | null;
    maxViolations: number;
    violationPolicy: 'LOG_ONLY' | 'WARN' | 'AUTO_SUBMIT';
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    showScoreToStudent: boolean;
  };
  students: {
    username: string;
    name: string;
    className: string;
    status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'TIME_UP' | 'LOCKED_VIOLATION';
    startedAt: number | null;
    serverEndAt: number | null;
    finishedAt: number | null;
    durationSeconds: number | null;
    score: number | null;
    correctCount: number | null;
    wrongCount: number | null;
    unansweredCount: number | null;
    violationCount: number;
    answeredCount: number;
  }[];
  answerKeys: {
    id: number;
    correctOption: 'A' | 'B' | 'C' | 'D' | 'E';
    topic: string;
  }[];
}

export async function syncSnapshotToFirestore(payload: SyncPayload): Promise<number> {
  if (!auth.currentUser) {
    throw new Error('Silakan hubungkan akun Google guru terlebih dahulu.');
  }

  const batch = writeBatch(db);
  let writes = 0;

  batch.set(doc(db, 'exam_settings', 'config'), {
    examEnabled: payload.settings.examEnabled,
    durationMinutes: payload.settings.durationMinutes,
    scheduledStartAt: payload.settings.scheduledStartAt,
    maxViolations: payload.settings.maxViolations,
    violationPolicy: payload.settings.violationPolicy,
    shuffleQuestions: payload.settings.shuffleQuestions,
    shuffleOptions: payload.settings.shuffleOptions,
    showScoreToStudent: payload.settings.showScoreToStudent,
    updatedAt: serverTimestamp(),
  });
  writes++;

  for (const s of payload.students) {
    batch.set(doc(db, 'students', s.username), {
      username: s.username,
      name: s.name.slice(0, 120),
      className: s.className.slice(0, 40),
      status: s.status,
      startedAtMs: s.startedAt,
      serverEndAtMs: s.serverEndAt,
      finishedAtMs: s.finishedAt,
      durationSeconds: s.durationSeconds,
      score: s.score,
      correctCount: s.correctCount,
      wrongCount: s.wrongCount,
      unansweredCount: s.unansweredCount,
      violationCount: s.violationCount,
      answersCount: s.answeredCount,
      updatedAt: serverTimestamp(),
    });
    writes++;
  }

  for (const k of payload.answerKeys) {
    batch.set(doc(db, 'answer_keys', `q_${k.id}`), {
      questionNumber: k.id,
      correctOption: k.correctOption,
      topic: k.topic.slice(0, 120),
      updatedAt: serverTimestamp(),
    });
    writes++;
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'exam_settings/students/answer_keys');
  }
  return writes;
}
