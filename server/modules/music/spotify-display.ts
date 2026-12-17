import { readFileSync, renameSync, writeFileSync } from 'node:fs';

type Credentials = { client_id: string; refresh_token: string; deviceAccess?: boolean };
type Track = { name?: string; artists?: { name?: string }[]; type?: string };
type Playback = { title: string; artist: string; playing: boolean; device?: string };
const file = '/app/var/spotify-display.json';
const player = 'https://api.spotify.com/v1/me/player/';

function track(item: Track | undefined, playing: boolean): Playback | undefined {
  if (item?.type !== 'track' || !item.name?.trim()) return;
  return { title: item.name.trim().slice(0, 200), artist: item.artists?.map(a => a.name).filter(Boolean).join(', ').slice(0, 200) ?? '', playing };
}

// Share the account poll across displays. Speaker controls never depend on Spotify.
export function makeSpotifyDisplay(load: () => Credentials | undefined, save: (c: Credentials) => void,
  request: (url: string, init: RequestInit) => Promise<Response> = fetch, now = Date.now) {
  let token = '', expires = 0, next = 0, historyAt = 0;
  let current: Playback | undefined;
  let pending: Promise<void> | undefined;
  let previous: Credentials | undefined;
  async function read(url: string, body?: URLSearchParams) {
    const response = await request(url, { signal: AbortSignal.timeout(5000), redirect: 'error',
      ...(body ? { method: 'POST', body } : { headers: { Authorization: 'Bearer ' + token } }) });
    if (response.status === 401) expires = 0;
    if (response.status === 429) next = now() + Math.max(30, Number(response.headers.get('retry-after')) || 60) * 1000;
    if (!response.ok) throw Error('Playback unavailable');
    return response.status === 204 ? null : await response.json();
  }
  async function update() {
    const credentials = load();
    if (!credentials) { current = undefined; previous = undefined; return; }
    if (previous?.refresh_token !== credentials.refresh_token || previous?.client_id !== credentials.client_id) {
      current = undefined; expires = historyAt = 0; previous = credentials;
    }
    if (now() >= expires) {
      const auth = await read('https://accounts.spotify.com/api/token', new URLSearchParams({ client_id: credentials.client_id, refresh_token: credentials.refresh_token, grant_type: 'refresh_token' }));
      if (!auth?.access_token) throw Error('Spotify authorization required');
      if (auth.refresh_token && auth.refresh_token !== credentials.refresh_token) {
        if (load()?.refresh_token !== credentials.refresh_token) return;
        previous = { ...credentials, refresh_token: auth.refresh_token };
        save(previous);
      }
      token = auth.access_token;
      expires = now() + (auth.expires_in - 60) * 1000;
    }
    const live = credentials.deviceAccess
      ? await read(player.slice(0, -1)).catch(() => read(player + 'currently-playing'))
      : await read(player + 'currently-playing');
    const song = live?.is_playing && track(live.item, true);
    if (song) {
      const name = live.device?.name;
      if (live.device?.is_active && typeof name === 'string' && name.trim()) song.device = name.trim().slice(0, 120);
      current = song; historyAt = 0; return; }
    if (current?.playing) current = { title: current.title, artist: current.artist, playing: false };
    if (now() >= historyAt) {
      const history = await read(player + 'recently-played?limit=1');
      current = track(history?.items?.[0]?.track, false) ?? current;
      historyAt = now() + 60000;
    }
  }
  return async () => {
    if (!pending && now() >= next) {
      next = now() + 8000;
      pending = update().catch(() => {
        next = Math.max(next, now() + 30000);
        if (current) current = { title: current.title, artist: current.artist, playing: false };
      }).finally(() => { pending = undefined; });
    }
    if (pending) await Promise.race([pending, Bun.sleep(900)]);
    return current ? { spotify: current } : {};
  };
}

export const spotifyDisplay = makeSpotifyDisplay(() => {
  if (process.env.NODE_ENV !== 'production') return;
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    if (data.client_id && data.refresh_token) return { client_id: String(data.client_id), refresh_token: String(data.refresh_token), deviceAccess: data.deviceAccess === true };
  } catch { /* Not connected yet. */ }
}, credentials => {
  writeFileSync(file + '.new', JSON.stringify(credentials), { mode: 0o600 });
  renameSync(file + '.new', file);
});
