export { cn } from "cn"

export function formatDate(date: Date | null | undefined): string {
  if (!date) return 'No date';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

export function formatTime(date: Date | null | undefined): string {
  if (!date) return 'No time';
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(date));
}

export function formatDistanceToNow(date: Date | null | undefined): string {
  if (!date) return 'Unknown';
  
  const now = new Date();
  const diff = now.getTime() - new Date(date).getTime();
  
  if (diff < 60000) return 'now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 2592000000) return `${Math.floor(diff / 86400000)}d ago`;
  
  return formatDate(date);
}
