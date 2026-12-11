import type { DatabaseStats, HomeworkTask, TaskFormValues } from '../types/task';

const DB_NAME = 'CahierEtudiantDB';
const DB_VERSION = 1;
const STORE_TASKS = 'tasks';
const STORE_META = 'meta';
const FALLBACK_KEY = 'cahier_tasks_fallback_v1';
const SEED_FLAG_KEY = 'cahier_db_seeded_v1';

function formatDateOffset(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildSampleTasks(): HomeworkTask[] {
  const now = Date.now();
  return [
    {
      id: 'task-algo-1',
      title: 'Exercices sur les arbres binaires et complexité',
      subject: 'Informatique',
      dueDate: formatDateOffset(0),
      priority: 'high',
      estimatedMinutes: 75,
      notes: 'Implémenter le parcours en largeur et rédiger la preuve de complexité O(n log n).',
      status: 'in_progress',
      createdAt: new Date(now - 1000 * 60 * 60 * 26).toISOString(),
      completedAt: null,
    },
    {
      id: 'task-maths-2',
      title: 'Feuille de TD 4 : Algèbre linéaire et diagonalisation',
      subject: 'Mathématiques',
      dueDate: formatDateOffset(1),
      priority: 'high',
      estimatedMinutes: 90,
      notes: 'Revoir les valeurs propres des matrices symétriques réelles avant le rendu.',
      status: 'in_progress',
      createdAt: new Date(now - 1000 * 60 * 60 * 48).toISOString(),
      completedAt: null,
    },
    {
      id: 'task-litt-3',
      title: 'Plan détaillé de dissertation : Le roman contemporain',
      subject: 'Littérature',
      dueDate: formatDateOffset(3),
      priority: 'normal',
      estimatedMinutes: 60,
      notes: 'Citer au moins trois passages analysés en cours magistral.',
      status: 'in_progress',
      createdAt: new Date(now - 1000 * 60 * 60 * 72).toISOString(),
      completedAt: null,
    },
    {
      id: 'task-lang-4',
      title: 'Fiche de vocabulaire académique — Unité 5',
      subject: 'Langues',
      dueDate: formatDateOffset(5),
      priority: 'low',
      estimatedMinutes: 30,
      notes: 'Préparer 15 phrases d’exemple pour l’oral de vendredi.',
      status: 'in_progress',
      createdAt: new Date(now - 1000 * 60 * 60 * 96).toISOString(),
      completedAt: null,
    },
    {
      id: 'task-phys-5',
      title: 'Compte-rendu de TP : Optique géométrique et lentilles',
      subject: 'Physique',
      dueDate: formatDateOffset(-1),
      priority: 'normal',
      estimatedMinutes: 50,
      notes: 'Courbes d’incertitude tracées et exportées en PDF.',
      status: 'completed',
      createdAt: new Date(now - 1000 * 60 * 60 * 120).toISOString(),
      completedAt: new Date(now - 1000 * 60 * 60 * 14).toISOString(),
    },
    {
      id: 'task-hist-6',
      title: 'Synthèse documentaire : Reconstruction européenne (1945-1957)',
      subject: 'Histoire',
      dueDate: formatDateOffset(-2),
      priority: 'high',
      estimatedMinutes: 45,
      notes: 'Fiches de lecture validées et bibliographie mise en forme.',
      status: 'completed',
      createdAt: new Date(now - 1000 * 60 * 60 * 144).toISOString(),
      completedAt: new Date(now - 1000 * 60 * 60 * 38).toISOString(),
    },
  ];
}

function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error('IndexedDB indisponible'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_TASKS)) {
        const taskStore = db.createObjectStore(STORE_TASKS, { keyPath: 'id' });
        taskStore.createIndex('status', 'status', { unique: false });
        taskStore.createIndex('dueDate', 'dueDate', { unique: false });
        taskStore.createIndex('subject', 'subject', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Erreur ouverture IndexedDB'));
  });
}

function readFallbackTasks(): HomeworkTask[] {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) {
      if (!localStorage.getItem(SEED_FLAG_KEY)) {
        const seed = buildSampleTasks();
        localStorage.setItem(FALLBACK_KEY, JSON.stringify(seed));
        localStorage.setItem(SEED_FLAG_KEY, '1');
        return seed;
      }
      return [];
    }
    return JSON.parse(raw) as HomeworkTask[];
  } catch {
    return [];
  }
}

function writeFallbackTasks(tasks: HomeworkTask[]): void {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(tasks));
    localStorage.setItem(SEED_FLAG_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}

function sortTasks(tasks: HomeworkTask[]): HomeworkTask[] {
  const priorityOrder = { high: 0, normal: 1, low: 2 };
  return [...tasks].sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === 'in_progress' ? -1 : 1;
    }
    if (a.status === 'in_progress') {
      if (a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    }
    return (b.completedAt ?? b.createdAt).localeCompare(a.completedAt ?? a.createdAt);
  });
}

async function ensureSeeded(db: IDBDatabase): Promise<void> {
  const alreadySeeded = await new Promise<boolean>((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const store = tx.objectStore(STORE_META);
    const req = store.get('seeded');
    req.onsuccess = () => resolve(Boolean(req.result?.value) || Boolean(localStorage.getItem(SEED_FLAG_KEY)));
    req.onerror = () => reject(req.error);
  });

  if (alreadySeeded) return;

  const existingCount = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE_TASKS, 'readonly');
    const req = tx.objectStore(STORE_TASKS).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  const seed = buildSampleTasks();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_TASKS, STORE_META], 'readwrite');
    const taskStore = tx.objectStore(STORE_TASKS);
    if (existingCount === 0) {
      for (const task of seed) {
        taskStore.put(task);
      }
    }
    tx.objectStore(STORE_META).put({ key: 'seeded', value: true });
    tx.oncomplete = () => {
      try {
        localStorage.setItem(SEED_FLAG_KEY, '1');
      } catch {
        // ignore
      }
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}

export const taskDatabase = {
  async getAllTasks(): Promise<{ tasks: HomeworkTask[]; engine: 'IndexedDB' | 'localStorage' }> {
    if (!isIndexedDbAvailable()) {
      return { tasks: sortTasks(readFallbackTasks()), engine: 'localStorage' };
    }
    try {
      const db = await openDatabase();
      await ensureSeeded(db);
      const tasks = await new Promise<HomeworkTask[]>((resolve, reject) => {
        const tx = db.transaction(STORE_TASKS, 'readonly');
        const req = tx.objectStore(STORE_TASKS).getAll();
        req.onsuccess = () => resolve((req.result as HomeworkTask[]) ?? []);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return { tasks: sortTasks(tasks), engine: 'IndexedDB' };
    } catch {
      return { tasks: sortTasks(readFallbackTasks()), engine: 'localStorage' };
    }
  },

  async createTask(values: TaskFormValues): Promise<HomeworkTask> {
    const newTask: HomeworkTask = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `task-${Date.now()}`,
      title: values.title.trim(),
      subject: values.subject,
      dueDate: values.dueDate,
      priority: values.priority,
      estimatedMinutes: Math.max(5, Math.min(600, Number(values.estimatedMinutes) || 30)),
      notes: values.notes.trim(),
      status: 'in_progress',
      createdAt: new Date().toISOString(),
      completedAt: null,
    };

    if (!isIndexedDbAvailable()) {
      const current = readFallbackTasks();
      writeFallbackTasks([newTask, ...current]);
      return newTask;
    }

    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_TASKS, 'readwrite');
        tx.objectStore(STORE_TASKS).put(newTask);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return newTask;
    } catch {
      const current = readFallbackTasks();
      writeFallbackTasks([newTask, ...current]);
      return newTask;
    }
  },

  async updateTask(task: HomeworkTask): Promise<HomeworkTask> {
    if (!isIndexedDbAvailable()) {
      const current = readFallbackTasks();
      writeFallbackTasks(current.map((t) => (t.id === task.id ? task : t)));
      return task;
    }

    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_TASKS, 'readwrite');
        tx.objectStore(STORE_TASKS).put(task);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return task;
    } catch {
      const current = readFallbackTasks();
      writeFallbackTasks(current.map((t) => (t.id === task.id ? task : t)));
      return task;
    }
  },

  async toggleTaskStatus(task: HomeworkTask): Promise<HomeworkTask> {
    const nextStatus = task.status === 'in_progress' ? 'completed' : 'in_progress';
    const updated: HomeworkTask = {
      ...task,
      status: nextStatus,
      completedAt: nextStatus === 'completed' ? new Date().toISOString() : null,
    };
    return this.updateTask(updated);
  },

  async deleteTask(id: string): Promise<void> {
    if (!isIndexedDbAvailable()) {
      const current = readFallbackTasks();
      writeFallbackTasks(current.filter((t) => t.id !== id));
      return;
    }

    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_TASKS, 'readwrite');
        tx.objectStore(STORE_TASKS).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      const current = readFallbackTasks();
      writeFallbackTasks(current.filter((t) => t.id !== id));
    }
  },

  async clearCompletedTasks(): Promise<void> {
    const { tasks } = await this.getAllTasks();
    const remaining = tasks.filter((t) => t.status !== 'completed');

    if (!isIndexedDbAvailable()) {
      writeFallbackTasks(remaining);
      return;
    }

    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_TASKS, 'readwrite');
        const store = tx.objectStore(STORE_TASKS);
        store.clear();
        for (const t of remaining) {
          store.put(t);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      writeFallbackTasks(remaining);
    }
  },

  async replaceAllTasks(tasks: HomeworkTask[]): Promise<void> {
    if (!isIndexedDbAvailable()) {
      writeFallbackTasks(tasks);
      return;
    }

    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_TASKS, STORE_META], 'readwrite');
        const store = tx.objectStore(STORE_TASKS);
        store.clear();
        for (const t of tasks) {
          store.put(t);
        }
        tx.objectStore(STORE_META).put({ key: 'seeded', value: true });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      writeFallbackTasks(tasks);
    }
  },

  async resetToSampleData(): Promise<HomeworkTask[]> {
    const sample = buildSampleTasks();
    await this.replaceAllTasks(sample);
    return sortTasks(sample);
  },

  computeStats(tasks: HomeworkTask[], engine: 'IndexedDB' | 'localStorage'): DatabaseStats {
    const serialized = JSON.stringify(tasks);
    return {
      engine,
      dbName: DB_NAME,
      storeName: STORE_TASKS,
      version: DB_VERSION,
      totalCount: tasks.length,
      inProgressCount: tasks.filter((t) => t.status === 'in_progress').length,
      completedCount: tasks.filter((t) => t.status === 'completed').length,
      estimatedBytes: new Blob([serialized]).size,
    };
  },
};
