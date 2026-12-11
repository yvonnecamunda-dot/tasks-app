export type TaskStatus = 'in_progress' | 'completed';

export type TaskPriority = 'high' | 'normal' | 'low';

export type SubjectName =
  | 'Mathématiques'
  | 'Informatique'
  | 'Littérature'
  | 'Physique'
  | 'Langues'
  | 'Histoire'
  | 'Autre';

export type ActiveTab = 'in_progress' | 'completed' | 'gmail' | 'database';

export type ThemeMode = 'light' | 'dark';

export interface HomeworkTask {
  id: string;
  title: string;
  subject: SubjectName;
  dueDate: string; // YYYY-MM-DD
  priority: TaskPriority;
  estimatedMinutes: number;
  notes: string;
  status: TaskStatus;
  createdAt: string; // ISO string
  completedAt: string | null; // ISO string or null
}

export interface TaskFormValues {
  title: string;
  subject: SubjectName;
  dueDate: string;
  priority: TaskPriority;
  estimatedMinutes: number;
  notes: string;
}

export interface DatabaseStats {
  engine: 'IndexedDB' | 'localStorage';
  dbName: string;
  storeName: string;
  version: number;
  totalCount: number;
  inProgressCount: number;
  completedCount: number;
  estimatedBytes: number;
}
