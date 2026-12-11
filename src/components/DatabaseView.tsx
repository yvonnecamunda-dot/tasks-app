import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Database, Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import type { DatabaseStats, HomeworkTask } from '../types/task';

interface DatabaseViewProps {
  tasks: HomeworkTask[];
  stats: DatabaseStats;
  onImportTasks: (tasks: HomeworkTask[]) => Promise<void>;
  onResetSamples: () => Promise<void>;
  onClearCompleted: () => Promise<void>;
}

export function DatabaseView({
  tasks,
  stats,
  onImportTasks,
  onResetSamples,
  onClearCompleted,
}: DatabaseViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      database: stats.dbName,
      version: stats.version,
      tasks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cahier-devoirs-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'ok', text: 'Sauvegarde JSON téléchargée sur cet appareil.' });
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.tasks;
      if (!Array.isArray(list)) {
        throw new Error('Format invalide');
      }
      const valid = list.filter(
        (item): item is HomeworkTask =>
          typeof item?.id === 'string' &&
          typeof item?.title === 'string' &&
          typeof item?.dueDate === 'string' &&
          (item?.status === 'in_progress' || item?.status === 'completed')
      );
      await onImportTasks(valid);
      setFeedback({
        type: 'ok',
        text: `${valid.length} devoir${valid.length > 1 ? 's' : ''} importé${valid.length > 1 ? 's' : ''} dans la base locale.`,
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Impossible de lire ce fichier JSON. Vérifiez le format d’export.',
      });
    } finally {
      e.target.value = '';
    }
  }

  async function handleConfirmReset() {
    await onResetSamples();
    setConfirmReset(false);
    setFeedback({ type: 'ok', text: 'Exemples étudiants restaurés dans la base locale.' });
  }

  return (
    <section className="space-y-6">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Base de données locale
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Vos devoirs sont enregistrés hors-ligne directement dans le navigateur via {stats.engine}.
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 shrink-0">
            <Database className="w-5 h-5" />
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-zinc-200/80 dark:border-zinc-800/80 tabular-nums">
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">Moteur local</dt>
            <dd className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {stats.engine}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">Total enregistré</dt>
            <dd className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {stats.totalCount} tâches
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">Table / Store</dt>
            <dd className="mt-1 text-sm font-mono font-medium text-zinc-900 dark:text-zinc-100">
              {stats.storeName} (v{stats.version})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">Taille estimée</dt>
            <dd className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {(stats.estimatedBytes / 1024).toFixed(1)} Ko
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Exporter en JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Importer un JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="sr-only"
          />

          {stats.completedCount > 0 && (
            <button
              type="button"
              onClick={onClearCompleted}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              Vider les terminées ({stats.completedCount})
            </button>
          )}

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Réinitialiser les exemples
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmReset}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
              >
                Confirmer la réinitialisation
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
              >
                Annuler
              </button>
            </div>
          )}
        </div>

        {feedback && (
          <p
            role="status"
            className={`mt-4 text-sm font-medium ${
              feedback.type === 'ok'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Aperçu brut des enregistrements ({tasks.length})
          </h3>
          <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
            {stats.dbName}.{stats.storeName}
          </span>
        </div>
        {tasks.length === 0 ? (
          <p className="p-6 text-sm text-zinc-500 dark:text-zinc-400">
            Aucun enregistrement dans la base locale pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 bg-zinc-50/70 dark:bg-zinc-950/40">
                  <th className="py-2.5 px-4 font-medium">Devoir</th>
                  <th className="py-2.5 px-4 font-medium">Matière</th>
                  <th className="py-2.5 px-4 font-medium">Échéance</th>
                  <th className="py-2.5 px-4 font-medium">État</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {tasks.map((task) => (
                  <tr key={task.id} className="text-zinc-800 dark:text-zinc-200">
                    <td className="py-2.5 px-4 font-medium max-w-[240px] truncate">{task.title}</td>
                    <td className="py-2.5 px-4 text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                      {task.subject}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                      {task.dueDate}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span
                        className={
                          task.status === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : 'text-blue-600 dark:text-blue-400 font-medium'
                        }
                      >
                        {task.status === 'completed' ? 'Terminée' : 'En cours'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
