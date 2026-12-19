import { useState } from 'react';
import type { ReactNode } from 'react';
import { WALL_DOCK, type WallDoor } from '../contract.ts';

const ICONS: Record<WallDoor, ReactNode> = {
  day: <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="10" width="34" height="31" rx="4" /><path d="M7 19h34M16 6v8M32 6v8M15 27h6M27 27h6M15 34h6" /></svg>,
  family: <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 40S7 30 7 18a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 12-17 22-17 22z" /><path d="M17 22l5 5 9-10" /></svg>,
  house: <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 23L24 8l18 15M11 20v20h26V20M20 40V29h8v11" /><path d="M33 12V8" /></svg>,
};

export function Dock({ onDoor, skylight, toolsOnly }: { toolsOnly?:boolean; skylight?:boolean; onDoor: (door: WallDoor) => void }) {
  const [dark, setDark] = useState(() => typeof document !== 'undefined' && document.documentElement.dataset.appearance === 'dark');
  function toggle() {
    const mode = dark ? 'light' : 'dark';
    document.documentElement.dataset.appearance = mode;
    try { localStorage.setItem('wall.appearance', mode); } catch { /* session only */ }
    setDark(!dark);
  }
  return (
    <nav className="wall-dock" data-wall-card="dock" aria-label={toolsOnly?"Display settings":"The wall doors"}>
      {!toolsOnly && WALL_DOCK.map((door) => (
          <div key={door.id} className="wall-door-slot">
            <button type="button" className="wall-door" data-wall-door={door.id} onClick={() => onDoor(door.id)}>
              {ICONS[door.id]}
              <span className="wall-door-words"><b>{door.label}</b><span>{skylight && door.id !== 'house' ? (door.id === 'day' ? 'calendar' : 'tasks · rewards · lists') : door.sub}</span></span>
            </button>
          </div>
        ))}
      <button type="button" className="wall-mode" aria-label="Dark mode" aria-pressed={dark} onClick={toggle}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/></svg>
      </button>
      <button type="button" id="wall-fullscreen" aria-label="Full screen" aria-pressed={typeof document !== 'undefined' && !!document.fullscreenElement}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/><path d="M3 9h6V3m6 0v6h6M9 21v-6H3m18 0h-6v6"/></svg>
      </button>
      <span role="status" id="wall-fullscreen-note" />
    </nav>
  );
}
