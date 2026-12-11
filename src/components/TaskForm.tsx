import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { HomeworkTask, SubjectName, TaskFormValues, TaskPriority } from '../types/task';
import { getOffsetDateString, getTodayDateString } from '../utils/dateUtils';

const SUBJECTS: SubjectName[] = [
  'Mathématiques',
  'Informatique',
  'Littérature',
  'Physique',
  'Langues',
  'Histoire',
  'Autre',
];

const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'high', label: 'Haute' },
  { value: 'normal', label: 'Normale' },
  { value: 'low', label: 'Basse' },
];

const DURATION_PRESETS = [15, 30, 45, 60, 90];

interface TaskFormProps {
  editingTask: HomeworkTask | null;
  prefillDraft?: { title: string; notes: string } | null;
  onSubmit: (values: TaskFormValues, editingTask: HomeworkTask | null) => Promise<void>;
  onCancel?: () => void;
}

export function TaskForm({ editingTask, prefillDraft, onSubmit, onCancel }: TaskFormProps) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<SubjectName>('Informatique');
  const [dueDate, setDueDate] = useState(getOffsetDateString(1));
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [estimatedMinutes, setEstimatedMinutes] = useState(45);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.title);
      setSubject(editingTask.subject);
      setDueDate(editingTask.dueDate);
      setPriority(editingTask.priority);
      setEstimatedMinutes(editingTask.estimatedMinutes);
      setNotes(editingTask.notes);
      setError('');
    } else if (prefillDraft) {
      setTitle(prefillDraft.title);
      setSubject('Autre');
      setDueDate(getOffsetDateString(1));
      setPriority('normal');
      setEstimatedMinutes(45);
      setNotes(prefillDraft.notes);
      setError('');
    } else {
      setTitle('');
      setSubject('Informatique');
      setDueDate(getOffsetDateString(1));
      setPriority('normal');
      setEstimatedMinutes(45);
      setNotes('');
      setError('');
    }
  }, [editingTask, prefillDraft]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Veuillez saisir un intitulé pour ce devoir.');
      return;
    }
    if (!dueDate) {
      setError("Veuillez choisir une date d'échéance.");
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(
        {
          title: title.trim(),
          subject,
          dueDate,
          priority,
          estimatedMinutes,
          notes: notes.trim(),
        },
        editingTask
      );
      if (!editingTask) {
        setTitle('');
        setNotes('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const todayStr = getTodayDateString();
  const tomorrowStr = getOffsetDateString(1);
  const threeDaysStr = getOffsetDateString(3);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="task-title"
          className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
        >
          Intitulé du devoir
        </label>
        <input
          id="task-title"
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
          placeholder="Ex. Rédiger la fiche de lecture chapitre 4"
          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-blue-500"
        />
        {error && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
      </div>

      <div>
        <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
          Matière
        </span>
        <div className="flex flex-wrap gap-1.5">
          {SUBJECTS.map((item) => {
            const active = subject === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setSubject(item)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="task-due-date"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
          >
            Date d’échéance
          </label>
          <input
            id="task-due-date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm tabular-nums bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-blue-500"
          />
          <div className="mt-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDueDate(todayStr)}
              className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                dueDate === todayStr
                  ? 'bg-blue-600 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-400'
              }`}
            >
              Aujourd’hui
            </button>
            <button
              type="button"
              onClick={() => setDueDate(tomorrowStr)}
              className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                dueDate === tomorrowStr
                  ? 'bg-blue-600 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-400'
              }`}
            >
              Demain
            </button>
            <button
              type="button"
              onClick={() => setDueDate(threeDaysStr)}
              className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                dueDate === threeDaysStr
                  ? 'bg-blue-600 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-400'
              }`}
            >
              +3 jours
            </button>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
            Priorité
          </span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800">
            {PRIORITIES.map((p) => {
              const active = priority === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPriority(p.value)}
                  className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Temps estimé
          </span>
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
            {estimatedMinutes} min
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {DURATION_PRESETS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => setEstimatedMinutes(mins)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium tabular-nums transition-colors whitespace-nowrap ${
                estimatedMinutes === mins
                  ? 'bg-blue-600 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
              }`}
            >
              {mins} min
            </button>
          ))}
        </div>
      </div>

      <div>
        <label
          htmlFor="task-notes"
          className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
        >
          Consignes ou notes (optionnel)
        </label>
        <textarea
          id="task-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Pages à lire, lien du cours, matériel requis..."
          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-blue-500 resize-none"
        />
      </div>

      <div className="flex items-center gap-2.5 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap"
          >
            Annuler
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-60 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
        >
          {submitting
            ? 'Enregistrement...'
            : editingTask
              ? 'Mettre à jour'
              : 'Ajouter le devoir'}
        </button>
      </div>
    </form>
  );
}
