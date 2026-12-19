import {NextEvent,nextToday} from '../../NextEvent.tsx';
import {Glyph} from '../../Glyph.tsx';
import { PhotoPair } from '../../PhotoPair.tsx';
import { useEffect, useRef, useState } from 'react';
import type { SkyData, MapWeather, PensieveSlide } from '../../api.ts';
import { pensieveSrc } from '../../pensieve.ts';
import { houseClock,houseDay } from '../home/header.ts';
import { currentWeather } from '../weather/sky.ts';

export function PhotoFrame({ slides, opened, now, weather, events, onClose }: {
  events?:SkyData['rows']['Calendar']; slides: PensieveSlide[]; opened: PensieveSlide; now: Date; weather?: MapWeather; onClose: () => void;
}) {
  const [deck] = useState(() => {
    const rest = slides.filter(s => s.album === opened.album && s.src !== opened.src);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return [opened, ...rest];
  });
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<{x:number; y:number} | null>(null);
  const move = (step: number) => {
    setFailed(false);
    setIndex(i => (i + step + deck.length) % deck.length);
  };
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const observer = new MutationObserver(() => {
      if (document.querySelector('[data-timers="done"]')) onClose();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => { observer.disconnect(); el.close(); };
  }, [onClose]);
  useEffect(() => {
    if (paused || deck.length < 2) return;
    const timer = window.setTimeout(() => move(1), failed ? 3000 : 30000);
    return () => window.clearTimeout(timer);
  }, [paused, index, failed]);
  const clock = houseClock(now);
  const sky = currentWeather(weather, now);
  const src = pensieveSrc(deck[index].src);
  return <dialog className="photo-frame" data-upcoming={!!nextToday(events,houseDay(now),+now)} ref={dialog} aria-label="Photo slideshow"
    onCancel={e => { e.preventDefault(); onClose(); }}
    onKeyDown={e => {
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
    }}
    onPointerDown={e => {
      if (!e.isPrimary || (e.target as Element).closest('button')) return;
      start.current = { x: e.clientX, y: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerCancel={() => { start.current = null; }}
    onPointerUp={e => {
      if (!start.current || !e.isPrimary) return;
      const dx = e.clientX - start.current.x;
      const dy = e.clientY - start.current.y;
      start.current = null;
      if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.3)) move(dx < 0 ? 1 : -1);
    }}>
    {src && !failed ? <>
      <img className="frame-fill" src={src} alt="" />
      <PhotoPair key={src} at={index} slides={deck} onError={()=>setFailed(true)} />
    </> : <span>Photo unavailable</span>}
    <img hidden src={pensieveSrc(deck[(index + 1) % deck.length].src) || undefined} alt="" />
    <div className="frame-caption">
      <div>{clock.time} <small>{clock.half}</small></div>
      <span>{clock.date}</span>
      <span>{sky ? [sky.temperature, sky.word, sky.kind === 'old' && sky.age].filter(Boolean).join('  ') : 'Weather unavailable'}</span>
    </div>
    <NextEvent events={events} day={houseDay(now)} now={+now}/>
    <button type="button" aria-label="Close slideshow" onClick={onClose}><Glyph name="close"/></button>
    <nav aria-label="Slideshow controls">
      <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><Glyph name="left"/></button>
      <button type="button" aria-label={paused ? 'Resume' : 'Pause'} onClick={() => setPaused(!paused)}><Glyph name={paused?"play":"pause"}/></button>
      <button type="button" aria-label="Next photo" onClick={() => move(1)}><Glyph name="right"/></button>
    </nav>
  </dialog>;
}
