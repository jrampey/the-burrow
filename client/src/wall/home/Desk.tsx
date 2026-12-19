import {Glyph} from '../../Glyph.tsx';
import {FamilyBoard} from '../../FamilyBoard.tsx';
import {Meals} from './Meals.tsx';
import {Month,finished} from './Month.tsx';
import {useEffect,useState,type ComponentProps} from 'react';
import type {SkyData} from '../../api.ts';
import type {WallPanel,WallDoor} from '../contract.ts';
import {SkyRows} from '../../Skylight.tsx';
import {WallNote} from '../note/WallNote.tsx';
import {MusicCard} from './MusicCard.tsx';
import {Dock} from './Dock.tsx';
import {WallHeader} from './WallHeader.tsx';
import {FamilyRecap} from '../../FamilyRecap.tsx';
import {houseDay} from './header.ts';
import {planDay} from '../../../../shared/bible-recap.ts';

import {navigation as paths} from '../../Glyph.tsx';
type Page=keyof typeof paths;
const tabs=Object.keys(paths) as Page[];
function dateAt(day:string,n:number){
  const d=new Date(day+'T12:00Z'); d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);
}
function pretty(d:string,weekday=false){
  const date=new Date(d+'T12:00Z');
  if(weekday) return date.toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short'})+' '+date.getUTCDate();
  return date.toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
}
function Week({data,day,expand,now}:{now:Date;data:SkyData;day:string;expand?:()=>void}){
  const [offset,setOffset]=useState(0);
  const [selected,select]=useState<SkyData['rows']['Calendar'][number]>();
  const start=dateAt(day,offset*7-new Date(day).getUTCDay());
  const next=dateAt(start,7);
  const last=dateAt(day,29);
  const more=next<=last;
  const turn=(n:number)=>{setOffset(n);select(undefined);};
  return <section className="fd-week">
    <div className="fd-tools">
      <strong>{expand?'Calendar':pretty(start)+' – '+pretty(dateAt(start,6))}</strong>
      {expand&&<button type="button" onClick={expand}>Full week <Glyph name="expand"/></button>}
      <button type="button" aria-label="Previous week" disabled={!offset} onClick={()=>turn(offset-1)}><Glyph name="left"/></button>
      <button type="button" onClick={()=>turn(0)}>Today</button>
      <button type="button" aria-label="Next week" disabled={!more} onClick={()=>turn(offset+1)}><Glyph name="right"/></button>
    </div>
    <div className="fd-days" key={start}>
    {Array.from({length:7},(_,i)=>{
      const d=dateAt(start,i);
      const events=data.rows.Calendar.filter(r=>r.date && r.date<=d && (r.end||r.date)>=d);
      return <section key={d} data-current={d===day}>
        <h3>{pretty(d,true)}</h3>
        <small>{d>last?'Outside sync range':events.length+' event'+(events.length===1?'':'s')}</small>
        <div>{events.map((r,j)=><button key={j} type="button" className="fd-event" data-past={finished(r,day,now.getTime())} onClick={()=>select(r)}
          style={{'--event':r.colors?.[0]||'var(--accent)'} as React.CSSProperties}>
          <b>{r.title}</b><span>{r.time}<em>{r.colors?.map((c,k)=><i key={k} style={{background:c}}/>)}</em></span>
        </button>)}</div>
      </section>;
    })}
    {expand&&<button className="fd-next" type="button" onClick={()=>turn(more?offset+1:0)}>
      {more?<>Next week <Glyph name="right"/></>:'This week'}<small>{more?pretty(next)+' – '+pretty(dateAt(next,6)):pretty(day)}</small>
    </button>}
    </div>
    {selected&&<div className="fd-pop" role="dialog" aria-label="Event">
      <button type="button" onClick={()=>select(undefined)}>Close</button>
      <h2>{selected.title}</h2><p>{selected.date&&pretty(selected.date)} · {selected.time}</p><p>{selected.owner}</p>
    </div>}
  </section>;
}
type Props=ComponentProps<typeof WallHeader>&{
  panel:WallPanel;data:SkyData;music:ComponentProps<typeof MusicCard>;onDoor:(d:WallDoor)=>void;
  note:()=>void;open?:(s:string)=>void;under:boolean;
};
function PhotoTile({sources,open,paused}:{sources:string[];open?:(src:string)=>void;paused:boolean}){
  const [current,setCurrent]=useState('');
  const [deck]=useState(()=>{
    const urls=sources.slice();
    for(let i=urls.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [urls[i],urls[j]]=[urls[j],urls[i]];
    }
    return urls;
  });
  useEffect(()=>{
    if(!deck.length||paused)return;
    let index=(deck.indexOf(current)+1)%deck.length;
    let timer:number;
    let image:HTMLImageElement;
    function next(){
      if(document.hidden){timer=window.setTimeout(next,15000);return;}
      const src=deck[index];
      index=(index+1)%deck.length;
      image=new Image();
      image.onload=()=>{
        setCurrent(src);
        if(deck.length>1)timer=window.setTimeout(next,15000);
      };
      image.onerror=()=>{timer=window.setTimeout(next,deck.length>1?2000:15000);};
      image.src=src;
    }
    if(current)timer=window.setTimeout(next,15000);
    else next();
    return ()=>{window.clearTimeout(timer);if(image)image.onload=image.onerror=null;};
  },[deck,paused]);
  return <button className="fd-short fd-preview" type="button" aria-label="Open full-screen photo slideshow"
    disabled={!current} onClick={()=>open?.(current)}>
    {current?<img src={current} alt="" draggable={false}/>:<small>{deck.length?'Loading photos…':'No photos yet'}</small>}
    <b>Photos <span aria-hidden="true"><Glyph name="expand"/></span></b>
  </button>;
}
export function Desk({panel,data,music,onDoor,note,open,under,...header}:Props){
  const [monthly,setMonthly]=useState(true);
  const [page,set]=useState<Page>('Home');
  const [query,search]=useState('');
  const [limit,show]=useState(40);
  const [recipe,choose]=useState<SkyData['rows']['Recipes'][number]>();
  const day=houseDay(header.now);
  const slides=panel.blocks.pensieve?.slides||[];
  const sources=slides.map(s=>s.src);
  const recipes=data.rows.Recipes||[];
  return <div className="wall-home fd" data-desk-tab={page} inert={under}>
    <nav className="fd-rail" aria-label="Dashboard">
      {tabs.map(t=><button key={t} type="button" aria-current={page===t?'page':undefined} onClick={()=>{set(t);choose(undefined);}}>
        <Glyph name={t}/>{t}
      </button>)}
      <button type="button" onClick={()=>location.assign('/admin#settings')}><Glyph name="settings"/>Settings</button>
    </nav>
    <WallHeader {...header} name={panel.branding?.houseName}/>
    <Dock toolsOnly onDoor={onDoor}/>
    {page==='Home'?<>
      <Week data={data} day={day} now={header.now} expand={()=>set('Calendar')}/>
      <WallNote compact panel={panel} reload={async()=>{}} onHome={note}/>
      <MusicCard {...music}/>
      <FamilyRecap audience={panel.recapNames} wall key={day} day={planDay(day)} reading={panel.reading} history={panel.recapHistory}/>
      <button type="button" className="fd-short fd-house" data-wall-door="house" onClick={()=>onDoor('house')}>
        <Glyph name="house"/>
        <b>The House</b><small>Rooms & devices <Glyph name="expand"/></small>
      </button>
      <PhotoTile key={sources.join("|")} sources={sources} open={open} paused={under}/>
    </>:page==='Meals'?<Meals day={day} data={data}/>:<main className="fd-page" key={page}>
      <div className="fd-tools"><strong>{page}</strong>{page==='Calendar'&&!monthly&&<button type="button" onClick={()=>setMonthly(true)}>Month view</button>}
        {page==='Recipes'&&<input aria-label="Search recipes" placeholder="Search recipes" value={query} onChange={e=>search(e.target.value)}/>}
        {page==='Photos'&&slides.length>0&&<button type="button" onClick={()=>open?.(slides[Math.floor(Math.random()*slides.length)].src)}>Shuffle slideshow</button>}
        <small>{data.status}</small></div>
      {page==='Calendar'?monthly?<Month data={data} day={day} now={header.now} weather={header.weather} week={()=>setMonthly(false)}/>:<Week data={data} day={day} now={header.now}/>:
        page==='Photos'?<div className="fd-photos">
          {slides.slice(0,limit).map((s,i)=><button type="button" key={s.src} onClick={()=>open?.(s.src)}><img loading="lazy" src={s.src} alt={'Photo '+(i+1)}/></button>)}
          {limit<slides.length&&<button type="button" onClick={()=>show(n=>n+40)}>More photos</button>}
          {!slides.length&&<p>No photos available</p>}
        </div>:page==='Recipes'?<div className="fd-recipes">
          {recipes.filter(r=>r.title.toLowerCase().includes(query.toLowerCase())).map((r,i)=><button key={i} type="button" onClick={()=>choose(r)}>{r.title}<span><Glyph name="right"/></span></button>)}
          {!recipes.some(r=>r.title.toLowerCase().includes(query.toLowerCase()))&&<p>No recipes found</p>}
          {recipe&&<article className="fd-pop" role="dialog" aria-label="Recipe"><button type="button" onClick={()=>choose(undefined)}>Close</button><h2>{recipe.title}</h2><p>{recipe.detail||'No instructions saved in Skylight.'}</p></article>}
        </div>:
        page==="Tasks"?<FamilyBoard lists data={{...data,date:day}} tab="Tasks"/>:<SkyRows data={data} tab={page}/>}
    </main>}
  </div>;
}
