import { test, expect } from 'bun:test';
import { makeSpotifyDisplay } from '../server/modules/music/spotify-display.ts';

test('Spotify shares polls, rotates refresh tokens, and falls back to history on idle', async () => {
  let clock = 1000, calls = 0;
  let config = { client_id: 'client', refresh_token: 'first' };
  const item = { type: 'track', name: 'Song', artists: [{ name: 'Artist' }] };
  const display = makeSpotifyDisplay(() => config, value => { config = value; }, async (url, init) => {
    calls++;
    if (url.endsWith('/token')) {
      expect(String(init.body)).toContain('grant_type=refresh_token');
      return Response.json({ access_token: 'private', refresh_token: 'second', expires_in: 3600 });
    }
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer private');
    if (url.endsWith('currently-playing')) return clock === 1000 ? Response.json({ is_playing: true, item }) : new Response(null, { status: 204 });
    return Response.json({ items: [{ track: { ...item, name: 'Last song' } }] });
  }, () => clock);
  const results = await Promise.all([display(), display()]);
  expect(results[0]).toEqual({ spotify: { title: 'Song', artist: 'Artist', playing: true } });
  expect(calls).toBe(2);
  expect(config.refresh_token).toBe('second');
  clock += 9000;
  expect(await display()).toEqual({ spotify: { title: 'Last song', artist: 'Artist', playing: false } });
  expect(calls).toBe(4);
});
test('missing authorization or failed refresh leaves speaker data alone', async () => {
  expect(await makeSpotifyDisplay(() => undefined, () => {})()).toEqual({});
  const display = makeSpotifyDisplay(() => ({ client_id: 'id', refresh_token: 'old' }), () => {}, async () => new Response(null, { status: 401 }));
  expect(await display()).toEqual({});
});

test('only a currently playing Spotify device is displayed', async () => {
  let clock = 10000;
  const display = makeSpotifyDisplay(() => ({ client_id: 'id', refresh_token: 'secret', deviceAccess: true }), () => {}, async url => {
    if (url.endsWith('/token')) return Response.json({ access_token: 'hidden', expires_in: 3600 });
    if (url.endsWith('/me/player')) return Response.json({ is_playing: clock === 10000, device: { is_active: true, name: 'Kitchen', id: 'private' }, item: { type: 'track', name: 'Song' } });
    return Response.json({ items: [] });
  }, () => clock);
  expect(await display()).toEqual({ spotify: { playing: true, title: 'Song', artist: '', device: 'Kitchen' } });
  clock += 9000;
  expect(await display()).toEqual({ spotify: { playing: false, title: 'Song', artist: '' } });
});
