export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateString(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDueDateLabel(dueDate: string): {
  label: string;
  isOverdue: boolean;
  isToday: boolean;
} {
  const today = getTodayDateString();
  const tomorrow = getOffsetDateString(1);
  const yesterday = getOffsetDateString(-1);

  if (dueDate === today) {
    return { label: "Pour aujourd'hui", isOverdue: false, isToday: true };
  }
  if (dueDate === tomorrow) {
    return { label: 'Pour demain', isOverdue: false, isToday: false };
  }
  if (dueDate === yesterday) {
    return { label: 'Échéance hier', isOverdue: true, isToday: false };
  }

  const parsed = new Date(`${dueDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { label: dueDate, isOverdue: false, isToday: false };
  }

  const formatted = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
  }).format(parsed);

  const isOverdue = dueDate < today;
  return {
    label: isOverdue ? `En retard · ${formatted}` : `Pour le ${formatted}`,
    isOverdue,
    isToday: false,
  };
}

export function formatCompletedTimestamp(iso: string | null): string {
  if (!iso) return 'Terminée';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Terminée';
  return `Terminée le ${new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)}`;
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}
