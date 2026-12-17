/// <reference types="vite/client" />

import { useState, type CSSProperties, type ReactNode } from 'react';
import type { MapDevice } from '../api.ts';
import './house-floorplan.css';

type Room = {
  id: string;
  label: string;
  x: number;
  y: number;
};

type HousePlan = { title: string; rooms: Room[] };

const plans = import.meta.env?.MODE ? import.meta.glob<HousePlan>('./house.local/plan.json', {
  eager: true, import: 'default',
}) : {};
const drawings = import.meta.env?.MODE ? import.meta.glob<string>('./house.local/floor.svg', {
  eager: true, query: '?url', import: 'default',
}) : {};

const plan = plans['./house.local/plan.json'];
const drawing = drawings['./house.local/floor.svg'];
export const hasHouseFloorplan = Boolean(plan && drawing);

export function HouseFloorplan({
  wall = false, devices, busy, onDevice, problem, titleId, children,
}: {
  wall?: boolean;
  devices: readonly MapDevice[];
  busy?: ReadonlySet<string>;
  onDevice: (device: MapDevice) => void;
  problem?: string;
  titleId?: string;
  children?: ReactNode;
}) {
  const [selected, setSelected] = useState<Room | null>(null);
  if (!plan || !drawing) return null;
  const roomDevices = selected ? devices.filter((device) => device.room === selected.id) : [];

  return (
    <section className={`house-floorplan${wall ? ' house-floorplan-wall' : ''}`} aria-label="House map">
      <h1 id={titleId}>{plan.title}</h1>
      <div className="house-floorplan-sheet">
        <img src={drawing} alt="" draggable={false} />
        {plan.rooms.map((room) => (
          <button
            key={room.id}
            type="button"
            style={{ '--room-x': `${room.x}%`, '--room-y': `${room.y}%` } as CSSProperties}
            aria-pressed={selected?.id === room.id}
            onClick={() => setSelected(room)}
          >
            {room.label}
          </button>
        ))}
      </div>
      <div className="house-floorplan-details">
        <p aria-live="polite">{problem || (selected
          ? roomDevices.length ? selected.label : `${selected.label} · No devices connected`
          : 'Select a room.')}</p>
        {roomDevices.map((device) => {
          const actionable = ['light', 'switch', 'media', 'camera'].includes(device.kind);
          const label = `${device.display_name} · ${device.state}`;
          return actionable
            ? <button type="button" key={device.entity_id} disabled={busy?.has(device.entity_id)} onClick={() => onDevice(device)}>{label}</button>
            : <span key={device.entity_id}>{label}</span>;
        })}
      </div>
      {children}
    </section>
  );
}
