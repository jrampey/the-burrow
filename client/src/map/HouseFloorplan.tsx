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

export type HousePlan = { title: string; rooms: Room[]; drawing:string };
function roomTone(id:string) {
  if (['garage','entry','patio','porch'].includes(id)) return 'mint';
  if (['kids-1','kids-2','master','sitting'].includes(id)) return 'lilac';
  if (['butler-pantry','pantry','kitchen','dining','living'].includes(id)) return 'peach';
  return 'blue';
}

export function HouseFloorplan({
  plan,wall = false, alexa = [], devices, busy, onDevice, problem, titleId, children,
}: {
  plan?:HousePlan;
  wall?: boolean;
  alexa?: {room:string;name:string}[];
  devices: readonly MapDevice[];
  busy?: ReadonlySet<string>;
  onDevice: (device: MapDevice) => void;
  problem?: string;
  titleId?: string;
  children?: ReactNode;
}) {
  const [selected, setSelected] = useState<Room | null>(null);
  if (!plan?.drawing) return null;
  const assigned = alexa.filter(d=>d.room===selected?.id);
  const count = (id:string)=>alexa.filter(d=>d.room===id).length;
  const roomDevices = selected ? devices.filter((device) => device.room === selected.id) : [];

  return (
    <section className={`house-floorplan${wall ? ' house-floorplan-wall' : ''}`} aria-label="House map">
      <div className="house-plan-surface">
      <div className="house-plan-heading"><h1 id={titleId}>{plan.title}</h1><span>Floor plan</span></div>
      <div className="house-floorplan-sheet">
        <img src={plan.drawing} alt="" draggable={false} />
        {plan.rooms.map((room) => (
          <button
            key={room.id} data-room={room.id} data-tone={roomTone(room.id)}
            type="button"
            style={{ '--room-x': `${room.x}%`, '--room-y': `${room.y}%` } as CSSProperties}
            aria-pressed={selected?.id === room.id}
            onClick={() => setSelected(room)}
          >
            {room.label}
          </button>
        ))}
      </div>
      </div>
      <aside className="house-room-panel" aria-label="Rooms">
        <h2>Rooms <span>{plan.rooms.length}</span></h2>
        <div className="house-room-list">
          {plan.rooms.map(room=><button type="button" key={room.id} data-tone={roomTone(room.id)}
            aria-pressed={selected?.id===room.id} onClick={()=>setSelected(room)}>
            <i aria-hidden="true"/>{room.label}
            {!!count(room.id) && <span className="house-alexa-count" aria-label={count(room.id)+' Alexa devices'}>{count(room.id)}</span>}
          </button>)}
        </div>
      <div className="house-floorplan-details" key={selected?.id}>
        {problem && <p role="status">{problem}</p>}
        <p aria-live="polite">{(selected
          ? roomDevices.length || assigned.length ? selected.label : `${selected.label} · No devices connected`
          : 'Select a room to see its devices.')}</p>
        {!!assigned.length && <ul className="house-alexa-list" aria-label="Alexa devices">{assigned.map((device,i)=><li key={i}>{device.name}</li>)}</ul>}
        {roomDevices.map((device) => {
          const actionable = ['light', 'switch', 'media', 'camera'].includes(device.kind);
          const label = `${device.display_name} · ${device.state}`;
          return actionable
            ? <button type="button" key={device.entity_id} disabled={busy?.has(device.entity_id)} onClick={() => onDevice(device)}>{label}</button>
            : <span key={device.entity_id}>{label}</span>;
        })}
      </div>
      </aside>
      {children}
    </section>
  );
}
