export function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Not specified';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function toDateTimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function getDeadlineUrgency(deadlineStr: string): {
  label: string;
  isUrgent: boolean;
  isPassed: boolean;
} {
  const deadline = new Date(deadlineStr);
  if (Number.isNaN(deadline.getTime())) {
    return { label: deadlineStr, isUrgent: false, isPassed: false };
  }
  const diffMs = deadline.getTime() - Date.now();
  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours <= 0) {
    return { label: 'Window elapsed', isUrgent: true, isPassed: true };
  }
  if (diffHours < 1) {
    const mins = Math.max(1, Math.round(diffMs / 60000));
    return { label: `${mins}m left`, isUrgent: true, isPassed: false };
  }
  if (diffHours < 4) {
    return { label: `${Math.round(diffHours)}h left`, isUrgent: true, isPassed: false };
  }
  if (diffHours < 48) {
    return { label: `${Math.round(diffHours)}h left`, isUrgent: false, isPassed: false };
  }
  const days = Math.round(diffHours / 24);
  return { label: `${days}d left`, isUrgent: false, isPassed: false };
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

export function formatRoleLabel(role: string): string {
  switch (role) {
    case 'donor':
      return 'Food Donor';
    case 'ngo':
      return 'NGO Partner';
    case 'volunteer':
      return 'Volunteer';
    default:
      return 'Member';
  }
}

export function isValidDatetimeLocal(value: string): boolean {
  if (!value) return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}
