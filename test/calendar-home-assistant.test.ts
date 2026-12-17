import { expect, test } from 'bun:test';
import { openDb } from '../server/db.ts';
import { configureHomeAssistant, HomeAssistantClient } from '../server/ha.ts';
import { seedFeeds, wallConfig } from '../server/modules/calendar/feeds.ts';
import { dormantReason, syncFeed } from '../server/modules/calendar/sync.ts';
import { allMigrations } from '../server/modules/index.ts';

test('Home Assistant mirrors distinct calendar occurrences and keeps the last good window on failure', async () => {
  const db = openDb(':memory:', allMigrations());
  const old = process.env.BURROW_CAL_HASS_ENTITY;
  const entity = 'calendar.family';
  const at = Date.parse('2026-12-07T16:00:00Z');
  const occurrence = (date: string) => ({
    uid: 'same-recurring-series',
    summary: 'Family event',
    start: { date },
    end: { date: '2026-12-10' },
  });
  const timed = {
    uid: 'timed-event',
    summary: 'Appointment',
    start: { dateTime: '2026-12-07T10:00:00-05:00' },
    end: { dateTime: '2026-12-07T11:00:00-05:00' },
  };
  let failed = false;
  const calendar = new HomeAssistantClient('http://home.test', 'test-token', {
    fetch: (async (input, init) => {
      const url = new URL(input.toString());
      expect(url.pathname).toBe(`/api/calendars/${entity}`);
      expect(url.searchParams.has('start')).toBe(true);
      expect(url.searchParams.has('end')).toBe(true);
      expect(init?.method).toBe('GET');
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test-token');
      return failed ? new Response(null, { status: 503 }) : Response.json([
        occurrence('2026-12-07'), occurrence('2026-12-08'), timed,
        { ...timed, uid: 'removed', status: 'CANCELLED' },
      ]);
    }) as typeof fetch,
  });

  try {
    process.env.BURROW_CAL_HASS_ENTITY = entity;
    configureHomeAssistant(calendar);
    seedFeeds(db, at);
    expect(dormantReason()).toBeNull();
    expect(wallConfig().refreshToken).toBeNull();
    expect(await syncFeed(db, 'family', at)).toEqual({ feed: 'family', result: 'synced', events: 3 });
    const read = () => db.query(
      'SELECT id, start_date, end_date, start_at FROM calendar_events WHERE feed_id = ? ORDER BY id',
    ).all('family');
    const first = read();
    expect(first).toHaveLength(3);
    expect(first).toContainEqual(expect.objectContaining({ start_date: '2026-12-08', end_date: '2026-12-10' }));
    expect(first).toContainEqual(expect.objectContaining({ start_at: Date.parse('2026-12-07T15:00:00Z') }));
    failed = true;
    expect((await syncFeed(db, 'family', at + 1000)).result).toBe('retrying');
    expect(read()).toEqual(first);
  } finally {
    configureHomeAssistant(null);
    if (old === undefined) delete process.env.BURROW_CAL_HASS_ENTITY;
    else process.env.BURROW_CAL_HASS_ENTITY = old;
    db.close();
  }
});
