import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { KOTLIN_FILES } from '../data/kotlinReference';

export function KotlinView() {
  const [selectedId, setSelectedId] = useState(KOTLIN_FILES[0].id);
  const [copied, setCopied] = useState(false);

  const activeFile = KOTLIN_FILES.find((f) => f.id === selectedId) ?? KOTLIN_FILES[0];

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Équivalent Android Kotlin (Room + Jetpack Compose)
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Architecture locale miroir en Kotlin avec base SQLite Room et thème clair/sombre Material 3.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-100 transition-colors inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copié' : 'Copier le fichier'}
          </button>
        </div>

        <div className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-1">
          {KOTLIN_FILES.map((file) => {
            const active = file.id === activeFile.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => {
                  setSelectedId(file.id);
                  setCopied(false);
                }}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-mono font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                {file.filename}
              </button>
            );
          })}
        </div>

        <div className="mt-4 pt-4 border-t border-zinc-200/80 dark:border-zinc-800/80">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-3">
            <span className="font-mono">{activeFile.packagePath}</span>
            <span aria-hidden="true">·</span>
            <span>{activeFile.summary}</span>
          </div>

          <pre className="p-4 rounded-xl bg-zinc-950 text-zinc-100 text-xs leading-relaxed font-mono overflow-x-auto border border-zinc-800">
            <code>{activeFile.code}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
