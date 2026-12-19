import {Glyph} from '../../Glyph.tsx';
import {useState} from 'react';
import type {SkyData,MapWeather} from '../../api.ts';

type EventRow=SkyData['rows']['Calendar'][number];
const shift=(day:string,n:number)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
const short=(d:string)=>new Date(d).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
const startDay=(r:EventRow)=>r.date||'';
const endDay=(r:EventRow)=>r.end||startDay(r);
export const finished=(row:EventRow,day:string,now:number)=>endDay(row)<day||!!row.endsAt&&row.endsAt<=now;
const touches=(r:EventRow,d:string)=>startDay(r)<=d&&endDay(r)>=d;
const names=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function pack(events:EventRow[],week:string){
  const end=shift(week,6);
  const spans=events.filter(e=>startDay(e)<=end&&endDay(e)>=week).map(e=>({
    e,start:Math.max(0,(Date.parse(startDay(e))-Date.parse(week))/86400000),
    last:Math.min(6,(Date.parse(endDay(e))-Date.parse(week))/86400000)
  })).sort((a,b)=>(b.last-b.start)-(a.last-a.start)||a.start-b.start);
  const used=[0,0];
  const extra=Array<number>(7).fill(0);
  const visible=spans.flatMap(({e,start,last})=>{
    const mask=((1<<(last-start+1))-1)<<start;
    const lane=used.findIndex(n=>!(n&mask));
    if(lane<0){for(let d=start;d<=last;d++)extra[d]++;return [];}
    used[lane]|=mask;
    return [{e,start,last,lane}];
  });
  return {visible,extra};
}

export function Month({data,day,now,weather,week}:{data:SkyData;day:string;now:Date;weather?:MapWeather;week:()=>void}){
  const [offset,setOffset]=useState(0);
  const [filter,setFilter]=useState('');
  const [detail,setDetail]=useState<string>();
  const begin=shift(day,offset*7-new Date(day).getUTCDay());
  const profiles=data.rows.Rewards.filter(r=>r.balance!=null&&r.person);
  const today=data.rows.Tasks.filter(t=>t.date===day);
  const ranked=profiles.filter(p=>p.avatar||today.some(t=>t.person===p.person)).sort((a,b)=>Number(!!b.avatar)-Number(!!a.avatar)).slice(0,4);
  const other=(id?:string)=>!ranked.some(r=>r.person===id);
  const events=data.rows.Calendar.filter(e=>e.date&&(!filter||(filter==='other'?(!e.people?.length||e.people.some(other)):e.people?.includes(filter))));
  function change(n:number){setOffset(n);setDetail(undefined);}
  return <section className="month-board">
    <div className="fd-tools"><strong>{short(begin)} – {short(shift(begin,34))}</strong>
      <button type="button" onClick={week}>Week view</button>
      <button type="button" onClick={()=>setFilter('')} disabled={!filter}>All profiles</button>
      <button type="button" aria-label="Previous four weeks" disabled={offset===-4} onClick={()=>change(offset-4)}><Glyph name="left"/></button>
      <button type="button" onClick={()=>change(0)}>Today</button>
      <button type="button" aria-label="Next four weeks" disabled={offset===4} onClick={()=>change(offset+4)}><Glyph name="right"/></button>
    </div>
    <div className="month-profiles">
      {[...ranked,{person:'other',owner:'Others'} as EventRow].map(p=>{
        const assigned=today.filter(t=>p.person==='other'?other(t.person):t.person===p.person);
        return <button key={p.person} type="button" aria-pressed={filter===p.person} onClick={()=>{setDetail(undefined);setFilter(filter===p.person?'':p.person!);}}
          style={{'--tint':p.colors?.[0]||'var(--accent)'} as React.CSSProperties}>
          {p.avatar?<img alt="" src={p.avatar}/>:<i>{p.owner?.charAt(0)}</i>}
          <b>{p.owner}</b><span title="Tasks completed today">{assigned.filter(t=>t.done).length}/{assigned.length}</span>
        </button>;
      })}
    </div>
    <div className="month-grid">
      <div className="month-names">{names.map(n=><span key={n}>{n}</span>)}</div>
      {[0,1,2,3,4].map(i=>{
        const first=shift(begin,7*i);
        const {visible,extra}=pack(events,first);
        return <div key={first} className="month-line">
          {names.map((n,j)=>{
            const date=shift(first,j);
            const forecast=weather?.forecast.find(f=>f.day===date);
            const condition=date===day?weather?.now?.condition:forecast?.condition;
            return <button type="button" className="month-day" key={n} style={{gridColumn:j+1}} onClick={()=>setDetail(date)} aria-label={short(date)} aria-current={date===day?'date':undefined}>
              <span>{condition&&<small title={condition}>{/rain|pour|storm/.test(condition)?'🌧':/snow/.test(condition)?'❄':/cloud|fog/.test(condition)?'☁':'☀'}</small>}
              <b>{date.endsWith('-01')?short(date):Number(date.slice(-2))}</b></span>
              {extra[j]>0&&<em>+{extra[j]} more</em>}
            </button>;
          })}
          {visible.map(({e,start,last,lane},k)=><button key={k} type="button" className="month-chip"
            data-past={finished(e,day,now.getTime())} title={e.title}
            style={{gridColumn:(start+1)+' / '+(last+2),gridRow:lane+2,'--tint':e.colors?.[0]||'var(--accent)'} as React.CSSProperties}
            onClick={()=>setDetail(shift(first,start))}>
            {e.time!=='All day'&&<small>{e.time} </small>}{e.title}
          </button>)}
        </div>;
      })}
    </div>
    {detail&&<div className="fd-pop month-detail" role="dialog" aria-label="Day schedule">
      <button type="button" onClick={()=>setDetail(undefined)}>Close</button><h2>{short(detail)}</h2>
      {!events.some(e=>touches(e,detail))&&<p>No events</p>}
      {events.filter(e=>touches(e,detail)).map((e,k)=><p key={k} data-past={finished(e,day,now.getTime())} style={{borderLeftColor:e.colors?.[0]||'var(--accent)'}}>
        <b>{e.title}</b> · {e.time}{e.owner?' · '+e.owner:''}</p>)}
    </div>}
  </section>;
}
