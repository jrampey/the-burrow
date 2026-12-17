import { createHash } from 'node:crypto';
import type { GoogleEvent } from './google.ts';

/** Shape Home Assistant's calendar response for the mirror's existing row normalizer. */
export function homeAssistantCalendarEvent(entity: string, raw: unknown): GoogleEvent {
  if (!raw || typeof raw !== 'object') throw new Error('Home Assistant calendar returned an invalid event');
  const event = raw as Record<string, unknown>;
  const start = eventTime(event.start);
  const end = eventTime(event.end);
  const summary = string(event.summary);
  const location = string(event.location);
  const status = string(event.status)?.toLowerCase();
  // A recurrence shares its UID with other instances. Include the instance
  // start and an override's recurrence ID so one occurrence can't overwrite another.
  const uid = string(event.uid);
  const id = createHash('sha256').update(JSON.stringify([
    entity, uid ?? [summary, location, end], start, string(event.recurrence_id),
  ])).digest('hex');
  return {
    id: `hass-${id}`, start, end, summary, location,
    status: status === 'canceled' ? 'cancelled' : status,
  };
}

function string(value: unknown): string | undefined {
  return typeof value === 'string' ? value.toWellFormed() : undefined;
}

function eventTime(value: unknown): GoogleEvent['start'] {
  if (!value || typeof value !== 'object') return undefined;
  const time = value as Record<string, unknown>;
  if (typeof time.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(time.date)) {
    return { date: time.date };
  }
  const instant = typeof time.dateTime === 'string' ? Date.parse(time.dateTime) : NaN;
  return Number.isFinite(instant) ? { dateTime: new Date(instant).toISOString() } : undefined;
}
