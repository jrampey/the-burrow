import {Glyph} from './Glyph.tsx';
import { useLayoutEffect, useRef, useState } from 'react';
import { planUrl, recapDate, recapLookback, type RecapEntry, type FamilyReading } from '../../shared/bible-recap.ts';

function RecapVoice({day}:{day:number}) {
  const audio=useRef<HTMLAudioElement>(null);
  const [status,set]=useState<'Play'|'Loading'|'Pause'|'Resume'|'Retry'>('Play');
  useLayoutEffect(()=>{
    const player=audio.current!;
    const dialog=player.closest('dialog');
    const reset=()=>{player.pause();player.removeAttribute('src');player.load();set('Play');};
    dialog?.addEventListener('close',reset);
    return ()=>{dialog?.removeEventListener('close',reset);player.pause();player.removeAttribute('src');player.load();};
  },[]);
  function toggle(){
    const player=audio.current!;
    if(status==='Loading'||status==='Pause'){player.pause();set('Resume');return;}
    if(!player.hasAttribute('src')||player.error)player.src='/api/panel/reading/'+day;
    set('Loading');
    void player.play().catch(err=>{if(err.name!=='AbortError')set('Retry');});
  }
  return <div className="recap-voice">
    <audio ref={audio} preload="none" onPlaying={()=>set('Pause')} onEnded={()=>set('Play')}
      onPause={e=>{if(!e.currentTarget.ended && e.currentTarget.hasAttribute('src'))set('Resume');}}
      onError={()=>set('Retry')}/>
    <button type="button" onClick={toggle} aria-live="polite">
      {status==='Loading'?'Preparing…':status==='Pause'?<><Glyph name="pause"/> Pause</>:status==='Retry'?'Retry audio':<><Glyph name="play"/> {status} recap</>}
    </button>
  </div>;
}

export function FamilyRecap({ audience='the family', reading, day, history = [], wall = false }: { audience?:string; history?: RecapEntry[]; reading?: FamilyReading | null; day: number; wall?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const today = reading?.day === day ? reading : null;
  const [offset, setOffset] = useState(0);
  const dates = useRef<HTMLDivElement>(null);
  const limit = Math.min(history.length, recapLookback);
  const days = history.slice(0, limit).map(item => item.date).reverse();
  if (limit) days.push(recapDate(history[0]!.date, 1));
  const selected = Math.min(limit, offset);
  const entry = selected ? history[selected - 1] : undefined;
  const shownDay = entry?.day ?? day;
  const current = entry ? entry.reading : today;
  const label = (date: string) => new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  useLayoutEffect(() => { setOffset(0); }, [day]);
  useLayoutEffect(() => {
    if (!dialog.current?.open) return;
    dialog.current.scrollTop = 0;
    const row = dates.current;
    if (row) row.scrollLeft = selected === 0 ? row.scrollWidth : Math.max(0, limit - selected - 1) * (row.clientWidth + 6) / 3;
  }, [selected]);
  return <>
    <button type="button" className={wall ? 'wall-card wall-verse fern-recap' : 'fern-recap fern-home-reading'}
      data-wall-card={wall ? 'verse' : undefined} aria-haspopup="dialog"
      onClick={() => { setOffset(0); dialog.current?.showModal(); if (dates.current) dates.current.scrollLeft = dates.current.scrollWidth; if (dialog.current) dialog.current.scrollTop = 0; }}>
      <span className="wall-label">Bible <span className="wall-bible-recap">Bible Recap · Day {day}</span></span>
      <strong>{today?.reference ?? 'Today’s Scripture'}</strong>
      <span className="fern-idea">{today?.idea ?? 'The family reading is being prepared. Open today’s plan on Bible.com.'}</span>
      <span className="fern-read">{today ? 'Read with '+audience+' · 90 sec' : 'View today’s plan'} <span aria-hidden="true"><Glyph name="right"/></span></span>
    </button>
    <dialog ref={dialog} className="fern-reader" aria-labelledby="fern-reading-title" onClick={e => {
      if (e.target === e.currentTarget) dialog.current?.close();
    }}>
      <article>
        <header><span>{entry ? label(entry.date) : 'Today'} · Bible Recap · Day {shownDay}</span>{current && <RecapVoice key={shownDay} day={shownDay}/>}{selected > 0 && <button type="button" onClick={() => setOffset(0)}>Today</button>}<button type="button" onClick={() => dialog.current?.close()}>Close ×</button></header>
        {limit > 0 && <nav className="recap-nav" aria-label="Bible Recap dates">
          <button type="button" aria-label="Previous day" disabled={selected === limit} onClick={() => setOffset(selected + 1)}><Glyph name="left"/></button>
          <div ref={dates}>
            {days.map((date, i) => (
              <button key={date} type="button" aria-current={selected === limit - i ? 'date' : undefined}
                onClick={() => setOffset(limit - i)}>{label(date)}{i === limit ? ' (Today)' : ''}</button>
            ))}
          </div>
          <button type="button" aria-label="Next day" disabled={!selected} onClick={() => setOffset(selected - 1)}><Glyph name="right"/></button>
        </nav>}
        <div className="soap-title">
          <h2 id="fern-reading-title">{current?.reference ?? (entry ? 'Scripture' : 'Today’s Scripture')}</h2>
          {current && <a className="soap-video" href={current.video} target="_blank" rel="noopener noreferrer"><Glyph name="play"/> Watch TBR Kids · Day {shownDay}</a>}
        </div>
        {current ? <>
          <div className="soap-grid">
            <div>
              <section className="soap-passage">
                <h3>Scripture</h3>
                <p>{current.scripture.startsWith('“') ? current.scripture : '“' + current.scripture + '”'}</p>
                <a href={current.verseUrl} target="_blank" rel="noopener noreferrer">{current.verse} · ESV <Glyph name="expand"/></a>
              </section>
              <section><h3>Observation</h3>
                {current.observation.split(/\n+/).map((part, i) => <p key={i}>{part}</p>)}
              </section>
            </div>
            <div>
              <section><h3>Application</h3><p>{current.application}</p></section>
              <section><h3>Prayer</h3><p>{current.prayer}</p></section>
              <aside><strong>Ask {audience}</strong>{current.question}</aside>
            </div>
          </div>
        </> : <p>The read-aloud is still being prepared. You can read the Scripture directly below.</p>}
        <footer>{current && <span>AI devotional · Scripture from the ESV® Bible © 2001 by Crossway</span>}
          <a href={planUrl(shownDay)} target="_blank" rel="noopener noreferrer">Bible Recap plan <Glyph name="expand"/></a>
        </footer>
      </article>
    </dialog>
  </>;
}
