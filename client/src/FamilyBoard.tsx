import {tasksForDay} from './today-plan.ts';
import {Glyph} from './Glyph.tsx';
import {useRef,useState,type CSSProperties} from 'react';
import type {SkyData} from './api.ts';

type Row=SkyData['rows']['Tasks'][number];
function period(row:Row) {
  if(!row.time) return 'Anytime';
  const hour=Number(row.time.split(':')[0]);
  return hour<12?'Morning':hour<17?'Afternoon':'Evening';
}
const periods=['Morning','Afternoon','Evening','Anytime'];
function shortDate(day:string){
  return new Date(day+'T12:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
}
function Avatar({row,name}:{row:Row;name:string}){
  const [failed,setFailed]=useState(false);
  return <span className="fb-avatar" aria-hidden="true">{row.avatar&&!failed?
    <img src={row.avatar} alt="" onError={()=>setFailed(true)}/>:name==='Up for Grabs'?'☼':name.charAt(0)}</span>;
}
function Tile({row,reward,balance}:{row:Row;reward:boolean;balance?:number}){
  const cost=row.points||0;
  const ready=balance!=null && balance>=cost;
  return <div className="fb-tile" data-complete={!!row.done}>
    <div className="fb-icon" aria-hidden="true">{row.emoji || <Glyph name={reward?"Rewards":"Lists"}/>}</div>
    <div className="fb-title"><span>{row.title}</span>
      {!reward&&<span className="fb-check" aria-label={row.done?'Complete':'Pending'}>{row.done?'✓':''}</span>}
    </div>
    {reward&&<div className="fb-meter" data-ready={ready&&!row.done}>
      {!ready&&!row.done&&<i style={{width:Math.max(0,Math.min(100,100*(balance||0)/(cost||1)))+'%'}}/>}
      <b>{row.done?'Redeemed':ready?'Ready · ★ '+cost:balance==null?'★ '+cost:'☆ '+balance+'/'+cost}</b>
    </div>}
  </div>;
}
function TaskLists({rows}:{rows:Row[]}){
  return <div className="task-lists">
    {[false,true].map(done=>{
      const items=rows.filter(r=>!!r.done===done);
      const heading=done?'Completed':'To-Do List';
      return <section key={heading} aria-label={heading}>
        <h2>{heading}<span>{items.length}</span></h2>
        <div className="task-scroll">
          {!items.length&&<p>{done?'No completed tasks':'No pending tasks'}</p>}
          {items.map((r,i)=><article key={i}>
            <span aria-hidden="true">{r.emoji||<Glyph name={done?"Tasks":"Lists"}/>}</span>
            <div>{r.title}<small>{[r.pool||!r.person?'Up for Grabs':r.owner,r.date&&shortDate(r.date),r.time,r.points?r.points+' ★':''].filter(Boolean).join(' · ')}</small></div>
          </article>)}
        </div>
      </section>;
    })}
  </div>;
}

export function FamilyBoard({data,tab,lists=false}:{lists?:boolean;data:SkyData;tab:'Tasks'|'Rewards'}){
  const [byPerson,setByPerson]=useState(false);
  const split=lists&&!byPerson;
  const reward=tab==='Rewards';
  const [week,setWeek]=useState(false);
  const [offset,setOffset]=useState(0);
  const [hide,setHide]=useState(false);
  const scroller=useRef<HTMLDivElement>(null);
  const date=new Date(data.date+'T12:00Z');
  date.setUTCDate(date.getUTCDate()+offset);
  const day=date.toISOString().slice(0,10);
  const balances=new Map(data.rows.Rewards.filter(r=>r.balance!=null).map(r=>[r.person,r.balance]));
  const groups=new Map<string,Row[]>();
  const pool='Up for Grabs';
  const available=data.rows[tab].filter(r=>r.balance==null && (reward||!r.done||!r.date||r.date>=data.date!));
  const visible=(all:Row[])=>reward?(hide?all.filter(r=>!r.done):all):week?all:tasksForDay(all,day,data.date!);
  if(!reward)groups.set(pool,[]);
  for(const row of available){
    const key=(!reward && (row.pool||!row.person))?pool:row.person||'Family';
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(row);
  }
  const scroll=(dir:number)=>{
    const el=scroller.current;
    if(el)el.scrollBy({left:dir*((el.firstElementChild?.clientWidth||240)+12),behavior:'smooth'});
  };
  return <div className="fb">
    <div className="fb-tools">
      {reward?<button type="button" aria-pressed={hide} onClick={()=>setHide(!hide)}>{hide?'Show redeemed':'Hide redeemed'}</button>:<>
        <button type="button" aria-pressed={!week} onClick={()=>setWeek(false)}>Day</button>
        <button type="button" aria-pressed={week} onClick={()=>setWeek(true)}>Week</button>
        {!week&&<><button type="button" aria-label="Previous day" disabled={!offset} onClick={()=>setOffset(offset-1)}><Glyph name="left"/></button>
        <button type="button" onClick={()=>setOffset(0)}>{offset?shortDate(day):'Today'}</button>
        <button type="button" aria-label="Next day" disabled={offset===6} onClick={()=>setOffset(offset+1)}><Glyph name="right"/></button></>}
      </>}
      {lists&&<button type="button" onClick={()=>setByPerson(!byPerson)}>{split?"By person":"List view"}</button>}
      {!split&&<div className="fb-arrows">
        <button type="button" aria-label="Previous person" onClick={()=>scroll(-1)}><Glyph name="left"/></button>
        <button type="button" aria-label="Next person" onClick={()=>scroll(1)}><Glyph name="right"/></button>
      </div>}
    </div>
    {split?<TaskLists key={week?"week":day} rows={visible(available)}/>:<div className="fb-track" ref={scroller} key={week?'week':day}>
      {[...groups].map(([key,all])=>{
        const first=key===pool?{} as Row:all[0];
        const name=first.owner||key===pool&&pool||'Family';
        const balance=balances.get(first.person);
        const rows=visible(all);
        const dates=[...new Set(rows.map(r=>r.date||data.date!))].sort();
        const tile=(r:Row,i:number)=><Tile key={i} row={r} reward={reward} balance={balance}/>;
        return <section key={key} className="fb-person" style={{'--person':first.colors?.[0]||'var(--accent-2)'} as CSSProperties}>
          <div className="fb-person-head">
            <Avatar row={first} name={name}/>
            <div><strong title={name}>{name}</strong>
              <div className="fb-counts">
                {!reward&&<span>✓ {rows.filter(r=>r.done).length}/{rows.length}</span>}
                {balance!=null&&(reward||balance>0)&&<span>⭐ {balance}</span>}
              </div>
            </div>
          </div>
          <div className="fb-stack">
            {!rows.length?<div className="fb-empty"><span>🙂</span>{key===pool?'Chores anyone can tackle':reward?'No rewards to show':'No tasks today'}</div>:
              reward?rows.map(tile):dates.map(d=><div key={d}>
                {(week||d<day)&&<b className="fb-date">{d<data.date!?'Overdue · ':''}{shortDate(d)}</b>}
                {periods.map(p=>{
                  const items=rows.filter(r=>(r.date||data.date)===d&&period(r)===p);
                  return items.length?<div key={p}><div className="fb-period">{p}</div>{items.map(tile)}</div>:null;
                })}
              </div>)}
          </div>
        </section>;
      })}
    </div>}
  </div>;
}
