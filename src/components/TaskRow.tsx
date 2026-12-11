import { Check, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import type { HomeworkTask } from '../types/task';
import {
  formatCompletedTimestamp,
  formatDueDateLabel,
  formatDurationMinutes,
} from '../utils/dateUtils';

interface TaskRowProps {
  task: HomeworkTask;
  onToggleStatus: (task: HomeworkTask) => void;
  onEdit: (task: HomeworkTask) => void;
  onDelete: (id: string) => void;
}

const PRIORITY_TEXT: Record<HomeworkTask['priority'], string> = {
  high: 'Priorité haute',
  normal: 'Priorité normale',
  low: 'Priorité basse',
};

export function TaskRow({ task, onToggleStatus, onEdit, onDelete }: TaskRowProps) {
  const isCompleted = task.status === 'completed';
  const dueInfo = formatDueDateLabel(task.dueDate);

  return (
    <article
      className={`group flex items-start gap-2 sm:gap-3 px-4 py-3.5 transition-colors duration-150 border-b border-zinc-200/80 dark:border-zinc-800/80 last:border-b-0 ${
        isCompleted
          ? 'bg-zinc-50/70 dark:bg-zinc-900/40'
          : 'bg-white dark:bg-zinc-900 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40'
      }`}
    >
      <button
        type="button"
        onClick={() => onToggleStatus(task)}
        aria-label={
          isCompleted
            ? `Remettre « ${task.title} » en cours`
            : `Marquer « ${task.title} » comme terminée`
        }
        className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-500 shrink-0"
      >
        <span
          className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-all duration-150 ${
            isCompleted
              ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500'
              : 'border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-950 group-hover:border-blue-600 dark:group-hover:border-blue-400'
          }`}
        >
          {isCompleted && <Check className="w-4 h-4 stroke-[2.5]" />}
        </span>
      </button>

      <div className="flex-1 min-w-0 pt-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`text-[15px] font-semibold leading-snug break-words ${
              isCompleted
                ? 'line-through text-zinc-500 dark:text-zinc-500'
                : 'text-zinc-900 dark:text-zinc-100 dark:tracking-[0.01em]'
            }`}
          >
            {task.title}
          </h3>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">{task.subject}</span>
          <span aria-hidden="true">·</span>

          {isCompleted ? (
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
              {formatCompletedTimestamp(task.completedAt)}
            </span>
          ) : (
            <span
              className={
                dueInfo.isOverdue
                  ? 'text-rose-600 dark:text-rose-400 font-medium'
                  : dueInfo.isToday
                    ? 'text-blue-600 dark:text-blue-400 font-medium'
                    : ''
              }
            >
              {dueInfo.label}
            </span>
          )}

          <span aria-hidden="true">·</span>
          <span
            className={
              !isCompleted && task.priority === 'high'
                ? 'text-amber-700 dark:text-amber-400 font-medium'
                : ''
            }
          >
            {PRIORITY_TEXT[task.priority]}
          </span>

          <span aria-hidden="true">·</span>
          <span>{formatDurationMinutes(task.estimatedMinutes)}</span>
        </div>

        {task.notes && (
          <p
            className={`mt-2 text-sm leading-relaxed break-words ${
              isCompleted
                ? 'text-zinc-400 dark:text-zinc-500'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {task.notes}
          </p>
        )}
      </div>

      <div className="flex items-center shrink-0 -mr-1">
        {isCompleted ? (
          <button
            type="button"
            onClick={() => onToggleStatus(task)}
            title="Remettre en cours"
            aria-label={`Remettre « ${task.title} » en cours`}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-blue-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-blue-400 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onEdit(task)}
            title="Modifier le devoir"
            aria-label={`Modifier « ${task.title} »`}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onDelete(task.id)}
          title="Supprimer le devoir"
          aria-label={`Supprimer « ${task.title} »`}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-500 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
}
