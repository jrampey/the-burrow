import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';

const localFloorplan = resolve(import.meta.dirname, 'client/src/map/house.local/floor.svg');
const localRooms = resolve(import.meta.dirname, 'client/src/map/house.local/plan.json');

function legacyWallFloorplan() {
  if (!existsSync(localFloorplan) || !existsSync(localRooms)) return;
  const drawing = readFileSync(localFloorplan, 'utf8');
  const plan = JSON.parse(readFileSync(localRooms, 'utf8')) as {
    rooms: { label: string; x: number; y: number }[];
  };
  const labels = plan.rooms.map(({ label, x, y }) => {
    const text = label.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return `<text x="${x}%" y="${y}%">${text}</text>`;
  }).join('');
  return drawing.replace('</svg>',
    `<g text-anchor="middle" font-family="Georgia, serif" font-size="20" font-weight="bold" fill="#1c2a29" stroke="#fff8dc" stroke-width="4" paint-order="stroke">${labels}</g></svg>`);
}

export default defineConfig({
  root: resolve(import.meta.dirname, 'client'),
  plugins: [react(), {
    name: 'legacy-wall-floorplan',
    generateBundle() {
      const source = legacyWallFloorplan();
      if (source) {
        this.emitFile({ type: 'asset', fileName: 'map/house-floorplan-legacy.svg', source });
      }
    },
  }],
  build: {
    outDir: resolve(import.meta.dirname, 'client', 'dist'),
    emptyOutDir: true,
    // Everything the family needs must be servable from the LAN box itself.
    // No CDN, no remote font, no external asset — the app has to work with the
    // internet unplugged.
    assetsInlineLimit: 4096,
  },
});
