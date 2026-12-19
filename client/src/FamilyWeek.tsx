import {useCallback,useEffect,useState,type CSSProperties} from 'react';
import {api,type Person,type SkyData,type PensieveSlide} from './api.ts';
import {Glyph,navigation} from './Glyph.tsx';
import {EventStripe} from './NextEvent.tsx';
import {todayPlan,todayProfiles,suggestedProfile} from './today-plan.ts';
import {PortalIdle} from './PortalIdle.tsx';
import {PhotoFrame} from './wall/memories/PhotoFrame.tsx';
import {currentWeather} from './wall/weather/sky.ts';
import {houseDay,setHouseTimeZone} from './wall/home/header.ts';
import './family-week.css';

type Tab=keyof typeof navigation;
type Panel=Awaited<ReturnType<typeof api.panel>>;
type Row=SkyData['rows']['Tasks'][number];
const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const colors=['blue','mint','lilac','peach','rose'];
const tone=(i:number)=>({'--t':'var(--fern-'+colors[Math.max(0,i)%5]+')'} as CSSProperties);
const shift=(day:string,n:number)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
const short=(day:string)=>new Date(day).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
function badge(p:Row){
  return p.avatar?<img alt="" src={p.avatar}/>:<i>{p.owner?.charAt(0)}</i>;
}

export function FamilyWeek({me,go,signOut}:{me:Person;go:(path:string)=>void;signOut:()=>void}){
  const [panel,update]=useState<Panel>();
  const [error,fail]=useState(false);
  const [now,tick]=useState(()=>new Date());
  const [tab,open]=useState<Tab>('Home');
  const [offset,week]=useState(0);
  const [selected,pick]=useState<number>();
  const [choice,choose]=useState<string>();
  const [photo,show]=useState<PensieveSlide>();
  const closePhoto=useCallback(()=>show(undefined),[]);
  const [detail,inspect]=useState<Row>();
  useEffect(()=>{
    let active=true,busy=false;
    async function read(){
      if(busy)return;
      busy=true;
      try{
        const p=await api.panel();
        if(active){setHouseTimeZone(p.tz);update(p);fail(false);}
      }catch{if(active)fail(true);}finally{busy=false;}
    }
    void read();
    const poll=setInterval(read,30000),clock=setInterval(()=>tick(new Date()),1000);
    return ()=>{active=false;clearInterval(poll);clearInterval(clock);};
  },[]);
  useEffect(()=>{
    const close=()=>show(undefined);
    document.addEventListener('displaywake',close);
    return ()=>document.removeEventListener('displaywake',close);
  },[]);
  const data=panel?.blocks.skylight;
  const today=data?.date||houseDay(now);
  const profiles=data?todayProfiles(data):[];
  const id=choice??(data&&me.role!=='admin'?suggestedProfile(data,me.name):undefined);
  const profile=profiles.find(p=>p.person===id);
  const plan=data&&todayPlan(data,profile?.person);
  const start=shift(today,offset*7-new Date(today).getUTCDay());
  const dateIndex=selected??new Date(today).getUTCDay();
  const slides=panel?.blocks.pensieve?.slides||[];
  const sky=currentWeather(panel?.blocks.map?.weather,now);
  const index=(id?:string)=>profiles.findIndex(p=>p.person===id)+1;
  const navigate=(t:Tab)=>{if(t==='Meals'&&offset>4)week(0);open(t);inspect(undefined);window.scrollTo(0,0);};
  const calendar=tab==='Calendar'||tab==='Home';
  const message=error?'Could not refresh the calendar':data?.status||'Loading…';
  const empty=(text:string)=>message.startsWith('Read only')?text:message;
  const flip=()=>{
    const value=document.documentElement.dataset.appearance==='dark'?'light':'dark';
    document.documentElement.dataset.appearance=value;
    try{localStorage.setItem('wall.appearance',value);}catch{}
  };
  const weekCard=<section>
    <h2><button onClick={()=>navigate('Calendar')}><Glyph name="Calendar"/>{short(start)} – {short(shift(start,6))}</button><small>Week</small></h2>
    <div className="week">{days.map((d,i)=><button key={d} aria-label={d+' '+short(shift(start,i))} aria-current={dateIndex===i} onClick={()=>pick(i)}>{d.slice(0,2)}<span>{+shift(start,i).slice(-2)}</span></button>)}</div>
    <div className="days">{days.map((d,i)=>{
      const date=shift(start,i);
      const events=data?.rows.Calendar.filter(e=>e.date&&e.date<=date&&(e.end||e.date)>=date&&(!profile||!e.people?.length||e.people.includes(profile.person!)))||[];
      return <div key={date} className={'day '+(today===date?'today ':'')+(dateIndex===i?'chosen':'')}>
        <h3>{d} <strong>{+date.slice(-2)}</strong></h3>
        {events.map((e,k)=><div className="event" key={k} data-past={(e.end||e.date!)<today||!!e.endsAt&&e.endsAt<=+now} style={tone(index(e.people?.[0]))}>
          <EventStripe colors={e.colors}/>{e.title}<small>{e.date===date?e.time:'Ongoing'} · {e.owner||'Family'}</small></div>)}
        {!events.length&&<small>{empty('No plans')}</small>}
        {events.length>2&&tab==='Home'&&<button className="more" onClick={()=>{pick(i);navigate('Calendar');}}>+{events.length-2} more</button>}
      </div>;
    })}{tab==='Home'&&<button className="next" disabled={offset>=8} onClick={()=>week(offset+1)}>Next week →<small>{short(shift(start,7))} – {short(shift(start,13))}</small></button>}</div>
  </section>;
  const tasks=<section><h2><button onClick={()=>navigate('Tasks')}><Glyph name="Tasks"/>{profile?'My tasks':'Today’s tasks'}</button><small>{plan?.done||0} of {plan?.tasks.length||0}</small></h2>
    {!!plan?.tasks.length&&<progress aria-label="Tasks completed" value={plan.done} max={plan.tasks.length}/>}
    <div className="scroll">{plan?.tasks.map((t,i)=><div key={i} className="row" style={tone(index(t.person))}><i>{t.emoji||<Glyph name="Tasks"/>}</i><div>{t.title}<small>{t.pool?'Up for grabs':t.owner||'Family'}{t.date&&t.date<today?' · Overdue':t.time?' · '+t.time:''}</small></div><b>{t.done?'✓ Done':'To do'}</b></div>)}
      {!plan?.tasks.length&&empty('No tasks today')}</div></section>;
  const prizes=<section><h2><button onClick={()=>navigate('Rewards')}><Glyph name="Rewards"/>Rewards</button></h2>
    <div className="scroll">{plan?.rewards.map(({profile:p,balance,next,remaining})=><div key={p.person} className="row" style={tone(index(p.person))}>{badge(p)}<div>{p.owner}<small>{next?.title}{remaining===0?' · Ready':remaining?' · '+remaining+' to go':''}</small></div>{balance!=null&&<b>★ {balance}</b>}</div>)}
      {tab==='Rewards'&&data?.rows.Rewards.filter(r=>r.balance==null&&(!profile||r.person===profile.person)).map((r,i)=><div className="row" key={i} style={tone(index(r.person))}>{r.emoji} {r.title}<small>{r.owner}</small><b>{r.done?'Redeemed':'★ '+(r.points??'–')}</b></div>)}
      {!plan?.rewards.length&&empty('No rewards yet')}</div></section>;
  const other=tab==='Meals'||tab==='Lists'||tab==='Recipes'?data?.rows[tab].filter(r=>tab!=='Meals'||(r.date&&r.date>=start&&r.date<=shift(start,6))):[];
  return <>
    <div className="fw"><nav aria-label="Family dashboard">
      {(Object.keys(navigation) as Tab[]).map(t=><button key={t} aria-current={tab===t} onClick={()=>navigate(t)}><Glyph name={t}/>{t}</button>)}
      {me.role==='admin'&&<button onClick={()=>location.assign('/admin#settings')}><Glyph name="settings"/>Settings</button>}
    </nav>
    <main><header><h1>{tab==='Home'?(profile?profile.owner+'’s week':'Family calendar'):tab}</h1>
      <div className="tools">{sky&&<span title={sky.word}>{sky.temperature}</span>}
        {(calendar||tab==='Meals')&&<>
          <button aria-label="Previous week" disabled={offset<=-4} onClick={()=>week(offset-1)}>‹</button>
          <button onClick={()=>{week(0);pick(undefined);}}>Today</button>
          <button aria-label="Next week" disabled={offset>=(tab==='Meals'?4:8)} onClick={()=>week(offset+1)}>›</button>
        </>}
        <button aria-label="Toggle dark mode" onClick={flip}>☾ / ☀</button>
      </div></header>
      <div className="profiles"><button style={tone(0)} aria-pressed={!profile} onClick={()=>choose('')}><Glyph name="Home"/>Family</button>
        {profiles.map((p,i)=><button key={p.person} style={tone(i+1)} aria-pressed={profile===p} onClick={()=>choose(p.person)}>{badge(p)} {p.owner}</button>)}
      </div>
      <div className={'layout'+(tab==='Home'?'':' full')}>
        {calendar&&weekCard}
        {tab==='Home'?<aside>{tasks}{prizes}</aside>:tab==='Tasks'?tasks:tab==='Rewards'?prizes:tab==='Photos'?<section className="gallery">
          {slides.map((s,i)=><button aria-label={'Photo '+(i+1)} key={s.src} onClick={()=>show(s)}><img loading="lazy" src={s.src} alt=""/></button>)}
          {!slides.length&&empty('No photos yet')}
        </section>:!calendar&&<section><h2>{tab==='Meals'?short(start)+' – '+short(shift(start,6)):tab}</h2><div className="scroll">
          {detail?<><button onClick={()=>inspect(undefined)}>← Recipes</button><h3>{detail.title}</h3><p style={{whiteSpace:'pre-wrap'}}>{detail.detail}</p></>:other?.map((r,i)=>tab==='Recipes'?<button className="row" key={i} style={tone(0)} onClick={()=>inspect(r)}>{r.title} →</button>:<div className="row" key={i} style={tone(0)}>{r.done?'✓ ':''}{r.title}<small>{r.detail}</small></div>)}
          {!other?.length&&empty('Nothing here yet')}
        </div></section>}
      </div>
      <footer><small>{message} · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Weather by Open-Meteo</a></small>
        <button onClick={()=>go('/today')}>More tools</button><button onClick={signOut}>Sign out</button></footer>
    </main></div>
    {photo?<PhotoFrame slides={slides} opened={photo} weather={panel?.blocks.map?.weather} events={data?.rows.Calendar} now={now} onClose={closePhoto}/>:<PortalIdle home={tab==='Home'} key={tab}/>}
  </>;
}