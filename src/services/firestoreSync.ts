import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  FocusSessionRecord,
  MiniSizeMode,
  StudyTask,
  TaskHistoryEntry,
  TaskHistoryMap,
} from '../types';

const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

function sanitizeText(raw: string, fallback = 'Untitled'): string {
  const trimmed = raw.trim().slice(0, 240);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeDateKey(raw: string | undefined | null, fallback: string): string {
  if (raw && DATE_RE.test(raw)) return raw;
  return fallback;
}

export interface CloudWorkspaceData {
  existed: boolean;
  seeded: boolean;
  miniSizeMode: MiniSizeMode;
  lastVisitDate: string;
  tasks: StudyTask[];
  sessions: FocusSessionRecord[];
  taskHistory: TaskHistoryMap;
}

export async function ensureAndLoadCloudWorkspace(
  uid: string,
  todayKey: string,
  defaultMiniSize: MiniSizeMode
): Promise<CloudWorkspaceData> {
  const userPath = `users/${uid}`;
  let existed = false;
  let seeded = false;
  let miniSizeMode: MiniSizeMode = defaultMiniSize;
  let lastVisitDate = todayKey;

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      existed = true;
      const d = snap.data();
      seeded = Boolean(d.seeded);
      if (
        d.miniSizeMode === 'minimized' ||
        d.miniSizeMode === 'normal' ||
        d.miniSizeMode === 'maximized'
      ) {
        miniSizeMode = d.miniSizeMode;
      }
      if (typeof d.lastVisitDate === 'string' && DATE_RE.test(d.lastVisitDate)) {
        lastVisitDate = d.lastVisitDate;
      }
    } else {
      await setDoc(doc(db, 'users', uid), {
        ownerId: uid,
        miniSizeMode: defaultMiniSize,
        lastVisitDate: todayKey,
        seeded: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existed ? OperationType.GET : OperationType.WRITE, userPath);
  }

  let tasks: StudyTask[] = [];
  const tasksPath = `users/${uid}/tasks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'tasks'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const res = await getDocs(q);
    tasks = res.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        text: String(d.text ?? ''),
        done: Boolean(d.done),
        active: Boolean(d.active),
        category: d.category === 'personal' ? 'personal' : 'professional',
        date: sanitizeDateKey(d.date, todayKey),
        completedAt: typeof d.completedAt === 'string' && d.completedAt ? d.completedAt : null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, tasksPath);
  }

  let sessions: FocusSessionRecord[] = [];
  const sessionsPath = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const res = await getDocs(q);
    sessions = res.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        date: sanitizeDateKey(d.date, todayKey),
        completedAt: String(d.completedAt ?? '00:00'),
        mode: d.mode === 'short' || d.mode === 'long' ? d.mode : 'focus',
        minutes: Number(d.minutes ?? 25),
        objective: String(d.objective ?? 'Study block'),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, sessionsPath);
  }

  const taskHistory: TaskHistoryMap = {};
  const historyPath = `users/${uid}/history`;
  try {
    const q = query(
      collection(db, 'users', uid, 'history'),
      where('ownerId', '==', uid),
      limit(300)
    );
    const res = await getDocs(q);
    res.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const dateKey = sanitizeDateKey(d.date, todayKey);
      const entry: TaskHistoryEntry = {
        id: docSnap.id,
        text: String(d.text ?? ''),
        category: d.category === 'personal' ? 'personal' : 'professional',
        points: d.category === 'personal' ? 10 : 15,
      };
      if (!taskHistory[dateKey]) taskHistory[dateKey] = [];
      taskHistory[dateKey].push(entry);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, historyPath);
  }

  return {
    existed,
    seeded,
    miniSizeMode,
    lastVisitDate,
    tasks,
    sessions,
    taskHistory,
  };
}

export async function seedCloudFromLocal(
  uid: string,
  todayKey: string,
  miniSizeMode: MiniSizeMode,
  localTasks: StudyTask[],
  localSessions: FocusSessionRecord[],
  localHistory: TaskHistoryMap
): Promise<void> {
  const batchPath = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    // Keep initial import bounded and clean
    localTasks.slice(0, 20).forEach((t) => {
      const taskId = sanitizeId(t.id);
      batch.set(doc(db, 'users', uid, 'tasks', taskId), {
        ownerId: uid,
        text: sanitizeText(t.text, 'Study objective'),
        done: Boolean(t.done),
        active: Boolean(t.active),
        category: t.category === 'personal' ? 'personal' : 'professional',
        date: sanitizeDateKey(t.date, todayKey),
        completedAt: t.completedAt && DATE_RE.test(t.completedAt) ? t.completedAt : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    localSessions.slice(0, 25).forEach((s) => {
      const sid = sanitizeId(s.id);
      batch.set(doc(db, 'users', uid, 'sessions', sid), {
        ownerId: uid,
        date: sanitizeDateKey(s.date, todayKey),
        completedAt: String(s.completedAt || '09:00').slice(0, 10),
        mode: s.mode === 'short' || s.mode === 'long' ? s.mode : 'focus',
        minutes: Math.max(1, Math.min(240, Math.round(Number(s.minutes) || 25))),
        objective: sanitizeText(s.objective, 'Study block'),
        createdAt: serverTimestamp(),
      });
    });

    let historyCount = 0;
    Object.entries(localHistory).forEach(([dateKey, entries]) => {
      if (!DATE_RE.test(dateKey)) return;
      entries.forEach((entry) => {
        if (historyCount >= 40) return;
        const hid = sanitizeId(`${dateKey}_${entry.id}`);
        const cat = entry.category === 'personal' ? 'personal' : 'professional';
        batch.set(doc(db, 'users', uid, 'history', hid), {
          ownerId: uid,
          date: dateKey,
          text: sanitizeText(entry.text, 'Completed objective'),
          category: cat,
          points: cat === 'personal' ? 10 : 15,
          createdAt: serverTimestamp(),
        });
        historyCount += 1;
      });
    });

    batch.update(doc(db, 'users', uid), {
      miniSizeMode,
      lastVisitDate: todayKey,
      seeded: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, batchPath);
  }
}

export async function updateCloudWorkspacePrefs(
  uid: string,
  updates: { miniSizeMode?: MiniSizeMode; lastVisitDate?: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudTask(uid: string, task: StudyTask, todayKey: string): Promise<void> {
  const taskId = sanitizeId(task.id);
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', taskId), {
      ownerId: uid,
      text: sanitizeText(task.text, 'Study objective'),
      done: Boolean(task.done),
      active: Boolean(task.active),
      category: task.category === 'personal' ? 'personal' : 'professional',
      date: sanitizeDateKey(task.date, todayKey),
      completedAt: task.completedAt && DATE_RE.test(task.completedAt) ? task.completedAt : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudTaskDone(
  uid: string,
  taskId: string,
  done: boolean,
  completedAt: string | null
): Promise<void> {
  const sid = sanitizeId(taskId);
  const path = `users/${uid}/tasks/${sid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', sid), {
      done,
      completedAt: done && completedAt && DATE_RE.test(completedAt) ? completedAt : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setCloudTaskActiveBatch(
  uid: string,
  tasks: StudyTask[],
  activeId: string
): Promise<void> {
  const path = `users/${uid}/tasks`;
  try {
    const batch = writeBatch(db);
    let changes = 0;
    tasks.forEach((t) => {
      const shouldBeActive = t.id === activeId;
      if (t.active !== shouldBeActive) {
        batch.update(doc(db, 'users', uid, 'tasks', sanitizeId(t.id)), {
          active: shouldBeActive,
          updatedAt: serverTimestamp(),
        });
        changes += 1;
      }
    });
    if (changes > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudTask(uid: string, taskId: string): Promise<void> {
  const sid = sanitizeId(taskId);
  const path = `users/${uid}/tasks/${sid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', sid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudSession(
  uid: string,
  session: FocusSessionRecord,
  todayKey: string
): Promise<void> {
  const sid = sanitizeId(session.id);
  const path = `users/${uid}/sessions/${sid}`;
  try {
    await setDoc(doc(db, 'users', uid, 'sessions', sid), {
      ownerId: uid,
      date: sanitizeDateKey(session.date, todayKey),
      completedAt: String(session.completedAt || '09:00').slice(0, 10),
      mode: session.mode === 'short' || session.mode === 'long' ? session.mode : 'focus',
      minutes: Math.max(1, Math.min(240, Math.round(Number(session.minutes) || 25))),
      objective: sanitizeText(session.objective, 'Study block'),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudSession(uid: string, sessionId: string): Promise<void> {
  const sid = sanitizeId(sessionId);
  const path = `users/${uid}/sessions/${sid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', sid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudHistoryEntry(
  uid: string,
  dateKey: string,
  task: StudyTask
): Promise<void> {
  const hid = sanitizeId(`${dateKey}_${task.id}`);
  const cat = task.category === 'personal' ? 'personal' : 'professional';
  const path = `users/${uid}/history/${hid}`;
  try {
    await setDoc(doc(db, 'users', uid, 'history', hid), {
      ownerId: uid,
      date: dateKey,
      text: sanitizeText(task.text, 'Completed objective'),
      category: cat,
      points: cat === 'personal' ? 10 : 15,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudHistoryEntry(
  uid: string,
  dateKey: string,
  taskId: string
): Promise<void> {
  const hid = sanitizeId(`${dateKey}_${taskId}`);
  const path = `users/${uid}/history/${hid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'history', hid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const LEGACY_DEMO_SESSION_IDS = new Set([
  's-today-1',
  's-today-2',
  's-today-3',
  's-d1-1',
  's-d2-1',
  's-d3-1',
  's-d4-1',
  's-d5-1',
  's-d6-1',
]);

const LEGACY_DEMO_TASK_TEXT = 'Outline distributed consensus lecture notes';

export function hasLegacyDemoCloudData(cloud: CloudWorkspaceData): boolean {
  if (cloud.sessions.some((s) => LEGACY_DEMO_SESSION_IDS.has(s.id))) return true;
  if (cloud.tasks.some((t) => t.text === LEGACY_DEMO_TASK_TEXT)) return true;
  return false;
}

export async function resetCloudWorkspace(
  uid: string,
  todayKey: string,
  miniSizeMode: MiniSizeMode
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    const [tasksSnap, sessionsSnap, historySnap] = await Promise.all([
      getDocs(query(collection(db, 'users', uid, 'tasks'), where('ownerId', '==', uid))),
      getDocs(query(collection(db, 'users', uid, 'sessions'), where('ownerId', '==', uid))),
      getDocs(query(collection(db, 'users', uid, 'history'), where('ownerId', '==', uid))),
    ]);

    const refs = [
      ...tasksSnap.docs.map((d) => d.ref),
      ...sessionsSnap.docs.map((d) => d.ref),
      ...historySnap.docs.map((d) => d.ref),
    ];

    for (let i = 0; i < refs.length; i += 400) {
      const chunk = refs.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((ref) => batch.delete(ref));
      await batch.commit();
    }

    await updateDoc(doc(db, 'users', uid), {
      miniSizeMode,
      lastVisitDate: todayKey,
      seeded: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, userPath);
  }
}

