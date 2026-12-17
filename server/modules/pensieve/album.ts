import { readdirSync } from 'node:fs';
import { createHash, randomInt } from 'node:crypto';
import { join } from 'node:path';
import { notFound } from '../../lib/http.ts';

// Docker mounts only the selected shared album, read-only. Never accept a path from the browser.
export function sharedAlbum(root: string, label: string) {
  let checked = -Infinity;
  let files = new Map<string, string>();
  function refresh() {
    if (!label || Date.now() - checked < 60000) return;
    checked = Date.now();
    try {
      const next = new Map<string, string>();
      for (const entry of readdirSync(root, { withFileTypes: true })) {
        if (!entry.isFile() || !/\.(jpe?g|png|webp)$/i.test(entry.name)) continue;
        const id = createHash('sha256').update(label + '/' + entry.name).digest('hex').slice(0, 32);
        next.set(id, entry.name);
      }
      if (next.size === files.size && [...next.keys()].every(id => files.has(id))) return;
      const rows = [...next];
      for (let i = rows.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [rows[i], rows[j]] = [rows[j], rows[i]];
      }
      files = new Map(rows);
    } catch { files.clear(); }
  }
  return {
    slides(wall: boolean) {
      refresh();
      const base = wall ? '/api/panel/m/pensieve/album/' : '/api/m/pensieve/album/';
      return [...files.keys()].map(id => ({ album: label, year: 0, ago: 'Shared album', place: null, people: [] as string[], src: base + id }));
    },
    async photo(id: string) {
      refresh();
      const name = files.get(id);
      if (!name) throw notFound('No such photo');
      const image = Bun.file(join(root, name));
      if (!await image.exists()) throw notFound('No such photo');
      return new Response(image, { headers: { 'Content-Type': image.type, 'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff' } });
    },
  };
}
export const album = sharedAlbum('/photos/shared', process.env.FAMILY_SHARED_ALBUM ?? '');
