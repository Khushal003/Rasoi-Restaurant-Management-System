// Range helpers that respect the configured business time zone (default Asia/Kolkata).
import { env } from '../config/env.js';

const DAY = 86400000;

function parts(date, tz) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  return Object.fromEntries(f.formatToParts(date).map((p) => [p.type, p.value]));
}

function offsetMs(date, tz) {
  const p = parts(date, tz);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

export function startOfDay(date = new Date(), tz = env.timezone) {
  const p = parts(date, tz);
  const guess = new Date(Date.UTC(+p.year, +p.month - 1, +p.day));
  return new Date(guess.getTime() - offsetMs(guess, tz));
}

export function startOfWeek(date = new Date(), tz = env.timezone) {
  const p = parts(date, tz);
  const dow = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay(); // 0 = Sunday
  return startOfDay(new Date(startOfDay(date, tz).getTime() - ((dow + 6) % 7) * DAY + 3600000), tz);
}

export function startOfMonth(date = new Date(), tz = env.timezone) {
  const p = parts(date, tz);
  const guess = new Date(Date.UTC(+p.year, +p.month - 1, 1));
  return new Date(guess.getTime() - offsetMs(guess, tz));
}

export const RANGES = ['today', 'week', 'month'];

export function rangeStart(range, now = new Date()) {
  if (range === 'week') return startOfWeek(now);
  if (range === 'month') return startOfMonth(now);
  return startOfDay(now);
}

// Calendar months, oldest first, for growth charts. Keys look like "2026-07".
export function lastMonths(count, now = new Date()) {
  const p = parts(now, env.timezone);
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(+p.year, +p.month - 1 - i, 1));
    out.push({
      key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
      start: new Date(d.getTime() - offsetMs(d, env.timezone)),
    });
  }
  return out;
}

export { parts as tzParts };
