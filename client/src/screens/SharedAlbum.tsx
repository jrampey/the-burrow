import { PhotoPair } from '../PhotoPair.tsx';
import { useEffect, useState } from 'react';
import { api, type PensieveSlide } from '../api.ts';
import { pensieveSrc } from '../pensieve.ts';

export function SharedAlbum() {
  const [slides, setSlides] = useState<PensieveSlide[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const read = () => void api.pensieveAlbum(controller.signal).then(result => {
      if (!controller.signal.aborted) setSlides(result.slides);
    }).catch(() => {});
    read();
    const timer = window.setInterval(read, 60000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, []);
  return slides.length ? <AlbumViewer slides={slides} /> : null;
}

export function AlbumViewer({ slides, opened, onClose }: {
  slides: PensieveSlide[]; opened?: PensieveSlide; onClose?: () => void;
}) {
  const [index, setIndex] = useState(() => Math.max(0, slides.findIndex(s => s.src === opened?.src)));
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const at = index % count;
  const current = slides[at];
  useEffect(() => {
    if (paused || count < 2) return;
    const timer = window.setTimeout(() => setIndex(i => (i + 1) % count), 30000);
    return () => window.clearTimeout(timer);
  }, [paused, count, index]);
  const src = pensieveSrc(current?.src);
  if (!src || !current) return null;
  return <section className="fern-album" role={onClose ? 'dialog' : 'region'} aria-label={current.album}>
    <header><strong>{current.album}</strong><span>{at + 1} of {count}</span>
      {onClose && <button onClick={onClose}>Close</button>}</header>
    <PhotoPair key={src} at={at} slides={slides} />
    <footer>
      <button onClick={() => setIndex((at + count - 1) % count)}>Previous</button>
      <button onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
      <button onClick={() => setIndex((at + 1) % count)}>Next</button>
    </footer>
  </section>;
}
