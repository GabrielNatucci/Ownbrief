export function relativeTime(iso: string, now = Date.now()): string {
  const value = new Date(iso).getTime();

  if (Number.isNaN(value)) {
    return '';
  }

  const minutes = Math.max(0, Math.floor((now - value) / 60_000));

  if (minutes < 1) {
    return 'agora';
  }
  if (minutes < 60) {
    return `há ${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `há ${hours}h`;
  }

  const days = Math.floor(hours / 24);
  return `há ${days}d`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function plainText(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
