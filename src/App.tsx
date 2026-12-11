import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  ListTodo,
  Mail,
  Moon,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { DatabaseView } from './components/DatabaseView';
import { GmailView } from './components/GmailView';
import { TaskForm } from './components/TaskForm';
import { TaskRow } from './components/TaskRow';
import { taskDatabase } from './db/taskDatabase';
import type {
  ActiveTab,
  HomeworkTask,
  SubjectName,
  TaskFormValues,
  ThemeMode,
} from './types/task';
import { formatDurationMinutes } from './utils/dateUtils';

const SUBJECT_FILTERS: ('Toutes' | SubjectName)[] = [
  'Toutes',
  'Informatique',
  'Mathématiques',
  'Littérature',
  'Physique',
  'Langues',
  'Histoire',
  'Autre',
];

function getInitialTheme(): ThemeMode {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export default function App() {
  const [tasks, setTasks] = useState<HomeworkTask[]>([]);
  const [engine, setEngine] = useState<'IndexedDB' | 'localStorage'>('IndexedDB');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('in_progress');
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'Toutes' | SubjectName>('Toutes');
  const [editingTask, setEditingTask] = useState<HomeworkTask | null>(null);
  const [prefillDraft, setPrefillDraft] = useState<{ title: string; notes: string } | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const result = await taskDatabase.getAllTasks();
      setTasks(result.tasks);
      setEngine(result.engine);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  function handleToggleTheme() {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('cahier_theme', next);
    } catch {
      // ignore storage errors
    }
  }

  async function handleFormSubmit(values: TaskFormValues, existing: HomeworkTask | null) {
    if (existing) {
      await taskDatabase.updateTask({
        ...existing,
        ...values,
      });
    } else {
      await taskDatabase.createTask(values);
    }
    await loadTasks();
    setEditingTask(null);
    setPrefillDraft(null);
    setIsSheetOpen(false);
    if (activeTab !== 'in_progress' && !existing) {
      setActiveTab('in_progress');
    }
  }

  async function handleToggleStatus(task: HomeworkTask) {
    await taskDatabase.toggleTaskStatus(task);
    await loadTasks();
  }

  async function handleDeleteTask(id: string) {
    await taskDatabase.deleteTask(id);
    if (editingTask?.id === id) {
      setEditingTask(null);
      setIsSheetOpen(false);
    }
    await loadTasks();
  }

  async function handleClearCompleted() {
    await taskDatabase.clearCompletedTasks();
    await loadTasks();
  }

  async function handleImportTasks(imported: HomeworkTask[]) {
    await taskDatabase.replaceAllTasks(imported);
    await loadTasks();
  }

  async function handleResetSamples() {
    await taskDatabase.resetToSampleData();
    await loadTasks();
  }

  function openNewTaskForm() {
    setEditingTask(null);
    setPrefillDraft(null);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      if (activeTab === 'database' || activeTab === 'gmail') {
        setActiveTab('in_progress');
      }
      setTimeout(() => {
        const input = document.getElementById('task-title');
        input?.focus();
        input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    } else {
      setIsSheetOpen(true);
    }
  }

  function handleCreateTaskFromEmail(draft: { title: string; notes: string }) {
    setEditingTask(null);
    setPrefillDraft(draft);
    setActiveTab('in_progress');
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setTimeout(() => {
        const input = document.getElementById('task-title');
        input?.focus();
      }, 60);
    } else {
      setIsSheetOpen(true);
    }
  }

  function handleEditTask(task: HomeworkTask) {
    setEditingTask(task);
    setPrefillDraft(null);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setTimeout(() => {
        const input = document.getElementById('task-title');
        input?.focus();
      }, 60);
    } else {
      setIsSheetOpen(true);
    }
  }

  const inProgressTasks = useMemo(
    () => tasks.filter((t) => t.status === 'in_progress'),
    [tasks]
  );

  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === 'completed'),
    [tasks]
  );

  const filteredTasks = useMemo(() => {
    const source = activeTab === 'completed' ? completedTasks : inProgressTasks;
    const query = searchQuery.trim().toLowerCase();
    return source.filter((t) => {
      const matchesSubject = subjectFilter === 'Toutes' || t.subject === subjectFilter;
      const matchesQuery =
        !query ||
        t.title.toLowerCase().includes(query) ||
        t.subject.toLowerCase().includes(query) ||
        t.notes.toLowerCase().includes(query);
      return matchesSubject && matchesQuery;
    });
  }, [activeTab, completedTasks, inProgressTasks, searchQuery, subjectFilter]);

  const totalRemainingMinutes = useMemo(
    () => inProgressTasks.reduce((sum, t) => sum + t.estimatedMinutes, 0),
    [inProgressTasks]
  );

  const completionPercent = useMemo(() => {
    if (tasks.length === 0) return 0;
    return Math.round((completedTasks.length / tasks.length) * 100);
  }, [tasks.length, completedTasks.length]);

  const dbStats = useMemo(
    () => taskDatabase.computeStats(tasks, engine),
    [tasks, engine]
  );

  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (completionPercent / 100) * ringCircumference;

  const navItems: { id: ActiveTab; label: string; count?: number }[] = [
    { id: 'in_progress', label: 'En cours', count: inProgressTasks.length },
    { id: 'completed', label: 'Terminées', count: completedTasks.length },
    { id: 'gmail', label: 'Gmail' },
    { id: 'database', label: 'Base locale' },
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100 pb-24 md:pb-12 transition-colors duration-150">
      {/* Desktop Top Bar Contract: strictly 3 zones */}
      <header className="hidden md:block border-b border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('in_progress')}
            className="text-xl font-bold tracking-tight font-display text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
          >
            Cahier
          </button>

          <nav aria-label="Navigation principale" className="flex items-center gap-7">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'border-blue-600 text-zinc-900 dark:border-blue-500 dark:text-zinc-100'
                      : 'border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                  {typeof item.count === 'number' ? ` (${item.count})` : ''}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={openNewTaskForm}
              className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Plus className="w-4 h-4" />
              Nouveau devoir
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Non-Sticky Top Bar (keeps sticky chrome <= 8% of mobile viewport) */}
      <header className="md:hidden px-4 h-14 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
        <span className="text-lg font-bold tracking-tight font-display text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0">
          Cahier
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={openNewTaskForm}
            aria-label="Ajouter un devoir"
            className="min-h-[44px] px-3.5 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
          >
            <Plus className="w-4 h-4" />
            Ajouter
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8">
        {/* Workspace Toolbar: Title + Theme Switch (Desktop) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 [text-wrap:balance]">
              {activeTab === 'in_progress' && 'Devoirs en cours'}
              {activeTab === 'completed' && 'Devoirs terminés'}
              {activeTab === 'gmail' && 'Messagerie Gmail'}
              {activeTab === 'database' && 'Stockage local'}
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {activeTab === 'in_progress' &&
                'Organisez vos rendus à venir et suivez votre charge de travail.'}
              {activeTab === 'completed' &&
                'Historique de vos devoirs validés et archivés localement.'}
              {activeTab === 'gmail' &&
                'Consultez vos e-mails scolaires et convertissez-les en devoirs.'}
              {activeTab === 'database' &&
                'Consultez, exportez ou restaurez votre base de données hors-ligne.'}
            </p>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4" />
                  Mode clair
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4" />
                  Mode sombre
                </>
              )}
            </button>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        {(activeTab === 'in_progress' || activeTab === 'completed') && (
          <section
            aria-label="Résumé des devoirs"
            className="grid grid-cols-3 gap-3 sm:gap-4 mb-6"
          >
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col justify-between">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                En cours
              </span>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-display tabular-nums text-zinc-900 dark:text-zinc-100">
                  {inProgressTasks.length}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums hidden sm:inline">
                  {formatDurationMinutes(totalRemainingMinutes)}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col justify-between">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Terminées
              </span>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-display tabular-nums text-emerald-600 dark:text-emerald-400">
                  {completedTasks.length}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums hidden sm:inline">
                  sur {tasks.length}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block">
                  Avancement
                </span>
                <span className="mt-2 block text-xl sm:text-2xl font-bold font-display tabular-nums text-zinc-900 dark:text-zinc-100">
                  {completionPercent}%
                </span>
              </div>
              <svg
                width="48"
                height="48"
                viewBox="0 0 48 48"
                className="shrink-0 -rotate-90 hidden sm:block"
                aria-hidden="true"
              >
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  className="text-zinc-200 dark:text-zinc-800"
                />
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="text-blue-600 dark:text-blue-500 transition-all duration-300"
                />
              </svg>
            </div>
          </section>
        )}

        {/* Main Workspace Content */}
        {activeTab === 'database' ? (
          <DatabaseView
            tasks={tasks}
            stats={dbStats}
            onImportTasks={handleImportTasks}
            onResetSamples={handleResetSamples}
            onClearCompleted={handleClearCompleted}
          />
        ) : activeTab === 'gmail' ? (
          <GmailView onCreateTaskFromEmail={handleCreateTaskFromEmail} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Filters + Task List */}
            <div className="lg:col-span-8 space-y-4">
              {/* Quick segmented switch + Search */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="grid grid-cols-2 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('in_progress')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                      activeTab === 'in_progress'
                        ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    En cours ({inProgressTasks.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('completed')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                      activeTab === 'completed'
                        ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    Terminées ({completedTasks.length})
                  </button>
                </div>

                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un devoir ou une matière..."
                    aria-label="Rechercher un devoir"
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl text-sm bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Subject Filter Bar */}
              <div
                role="group"
                aria-label="Filtrer par matière"
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
              >
                {SUBJECT_FILTERS.map((subj) => {
                  const active = subjectFilter === subj;
                  return (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => setSubjectFilter(subj)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                          : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-400 dark:border-zinc-800 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>

              {/* Task List Container */}
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                {loading ? (
                  <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    Chargement de vos devoirs...
                  </div>
                ) : filteredTasks.length === 0 ? (
                  <div className="p-8 sm:p-10 text-center">
                    <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {activeTab === 'in_progress'
                        ? 'Aucun devoir en cours'
                        : 'Aucun devoir terminé'}
                    </p>
                    <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                      {searchQuery || subjectFilter !== 'Toutes'
                        ? 'Essayez de modifier vos filtres ou votre recherche.'
                        : activeTab === 'in_progress'
                          ? 'Ajoutez un nouveau devoir avec le formulaire pour commencer.'
                          : 'Cochez un devoir en cours pour le retrouver ici.'}
                    </p>
                    {activeTab === 'in_progress' && !searchQuery && subjectFilter === 'Toutes' && (
                      <button
                        type="button"
                        onClick={openNewTaskForm}
                        className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        Ajouter un devoir
                      </button>
                    )}
                  </div>
                ) : (
                  <div>
                    {filteredTasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        onToggleStatus={handleToggleStatus}
                        onEdit={handleEditTask}
                        onDelete={handleDeleteTask}
                      />
                    ))}
                  </div>
                )}
              </div>

              {activeTab === 'completed' && completedTasks.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleClearCompleted}
                    className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                  >
                    Effacer tout l’historique terminé
                  </button>
                </div>
              )}
            </div>

            {/* Right Column on Desktop: Inline Add/Edit Homework Form */}
            <aside className="hidden lg:block lg:col-span-4">
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sticky top-24">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {editingTask ? 'Modifier le devoir' : 'Ajouter un devoir'}
                  </h2>
                  {editingTask && (
                    <button
                      type="button"
                      onClick={() => setEditingTask(null)}
                      className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                    >
                      Annuler
                    </button>
                  )}
                </div>
                <TaskForm
                  editingTask={editingTask}
                  prefillDraft={prefillDraft}
                  onSubmit={handleFormSubmit}
                  onCancel={
                    editingTask || prefillDraft
                      ? () => {
                          setEditingTask(null);
                          setPrefillDraft(null);
                        }
                      : undefined
                  }
                />
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Mobile Bottom Sheet for Add / Edit Task */}
      {isSheetOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end justify-center bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-form-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsSheetOpen(false);
              setEditingTask(null);
            }
          }}
        >
          <div className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-t-3xl border-t border-zinc-200 dark:border-zinc-800 max-h-[90vh] flex flex-col">
            <div className="pt-3 pb-2 px-5 border-b border-zinc-200/80 dark:border-zinc-800/80">
              <div className="w-10 h-1.5 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <h2
                  id="sheet-form-title"
                  className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  {editingTask ? 'Modifier le devoir' : 'Nouveau devoir'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setIsSheetOpen(false);
                    setEditingTask(null);
                  }}
                  aria-label="Fermer le formulaire"
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto pb-safe">
              <TaskForm
                editingTask={editingTask}
                prefillDraft={prefillDraft}
                onSubmit={handleFormSubmit}
                onCancel={() => {
                  setIsSheetOpen(false);
                  setEditingTask(null);
                  setPrefillDraft(null);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('in_progress')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'in_progress'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <ListTodo className="w-5 h-5" />
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              En cours
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('completed')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'completed'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" />
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              Terminées
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('gmail')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'gmail'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Mail className="w-5 h-5" />
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              Gmail
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('database')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'database'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Database className="w-5 h-5" />
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              Base locale
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
