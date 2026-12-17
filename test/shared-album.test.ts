import { test, expect } from 'bun:test';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { sharedAlbum } from '../server/modules/pensieve/album.ts';

test('album only exposes images by opaque ID and keeps a stable shuffle between reads', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hub-album-'));
  try {
    for (const name of ['private.jpg', 'picture.PNG', 'notes.txt', 'movie.mov']) writeFileSync(join(dir, name), 'image');
    symlinkSync(join(dir, 'notes.txt'), join(dir, 'link.jpg'));
    const album = sharedAlbum(dir, 'Selected');
    const slides = album.slides(true);
    expect(slides.length).toBe(2);
    expect(album.slides(true)).toEqual(slides);
    expect(new Set(slides.map(s => s.src)).size).toBe(2);
    expect(slides[0].src).toMatch(/^\/api\/panel\/m\/pensieve\/album\/[a-f0-9]{32}$/);
    expect(await (await album.photo(slides[0].src.split('/').pop()!)).text()).toBe('image');
    expect(album.photo('../private.jpg')).rejects.toThrow();
    expect(sharedAlbum(dir, '').slides(true)).toEqual([]);
  } finally { rmSync(dir, { recursive: true }); }
});
