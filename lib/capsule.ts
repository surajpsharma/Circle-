/** "2d 4h", "3h 20m" or "5m" until the capsule opens. */
export function timeLeft(iso: string, now = Date.now()) {
  const minutes = Math.max(1, Math.ceil((new Date(iso).getTime() - now) / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes % 60}m`;
  return `${minutes}m`;
}

export const isLocked = (opensAt: string | null, now = Date.now()) => !!opensAt && new Date(opensAt).getTime() > now;

export const openDate = (iso: string) =>
  new Date(iso).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Value for a datetime-local input, in the phone's own time zone. */
export const localInput = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
