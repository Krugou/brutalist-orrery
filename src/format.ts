const pad = (n: number, width = 2) => String(n).padStart(width, '0');
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** Formats an instant shifted by an offset in minutes, e.g. 2026-12-24 THU 21:03:11. */
export function dateTime(ms: number, offsetMinutes = 0): string {
  const d = new Date(ms + offsetMinutes * 60_000);
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${WEEKDAYS[d.getUTCDay()]} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  );
}

export function utcOffset(minutes: number): string {
  const abs = Math.abs(minutes);
  const rest = abs % 60 ? `:${pad(abs % 60)}` : '';
  return `UTC${minutes < 0 ? '-' : '+'}${Math.floor(abs / 60)}${rest}`;
}

export function countdown(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  return `T-${pad(Math.floor(minutes / 1440), 3)}D ${pad(Math.floor(minutes / 60) % 24)}H ${pad(minutes % 60)}M`;
}

export function hoursMinutes(hours: number): string {
  const minutes = Math.round(hours * 60);
  return `${pad(Math.floor(minutes / 60))}H ${pad(minutes % 60)}M`;
}

export const signed = (n: number, digits: number) => `${n < 0 ? '-' : '+'}${Math.abs(n).toFixed(digits)}`;
