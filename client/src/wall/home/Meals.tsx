import {Glyph} from '../../Glyph.tsx';
import {useState} from 'react';
import type {SkyData} from '../../api.ts';

const types=['Breakfast','Lunch','Dinner','Snack'];
const icons=['cup','lunch','Meals','snack'] as const;
function category(value?:string){
  const name=value?.trim().toLowerCase();
  if(name==='snacks') return 3;
  if(name==='supper') return 2;
  return types.findIndex(t=>t.toLowerCase()===name);
}

export function Meals({day,data}:{day:string;data:SkyData}){
  const [week,setWeek]=useState(0);
  const [filter,setFilter]=useState(false);
  const [hidden,setHidden]=useState<number[]>([]);
  const start=new Date(day+'T12:00:00Z');
  start.setUTCDate(start.getUTCDate()-start.getUTCDay()+7*week);
  const days=Array.from({length:7},(_,i)=>new Date(+start+i*86400000).toISOString().slice(0,10));
  const meals=(data.rows.Meals||[]).filter(m=>m.date && days.includes(m.date));
  const rows=types.map((_,i)=>i).filter(i=>!hidden.includes(i));
  if(meals.some(m=>category(m.category)<0)) rows.push(-1);
  const label=(d:string)=>new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  return <main className="fd-page meal-page" aria-label="Weekly meals">
    <div className="fd-tools">
      <strong>{label(days[0])} – {label(days[6])}</strong>
      <small>{data.status}</small>
      <button type="button" aria-expanded={filter} onClick={()=>setFilter(!filter)}>Filter{hidden.length?' · '+(4-hidden.length):''} <Glyph name="down"/></button>
      <button type="button" disabled={week<=-4} aria-label="Previous week" onClick={()=>setWeek(week-1)}><Glyph name="left"/></button>
      <button type="button" onClick={()=>setWeek(0)}>Today</button>
      <button type="button" disabled={week>=4} aria-label="Next week" onClick={()=>setWeek(week+1)}><Glyph name="right"/></button>
    </div>
    {filter&&<div className="fd-tools meal-filter">{types.map((name,i)=>
      <button type="button" key={name} aria-pressed={!hidden.includes(i)} disabled={hidden.length===3&&!hidden.includes(i)}
        onClick={()=>setHidden(hidden.includes(i)?hidden.filter(n=>n!==i):[...hidden,i])}>
        {hidden.includes(i)?'○':'✓'} {name}
      </button>)}</div>}
    <div className="meal-grid">
      <div className="meal-line"><span/>{days.map((d,i)=>
        <div key={d} aria-current={day===d?'date':undefined}>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][i]} <b>{Number(d.slice(-2))}</b></div>
      )}</div>
      {rows.map(i=><section key={i} className={'meal-line meal-row-'+i}>
        <h2><span>{types[i]||'Other'}</span><i aria-hidden="true"><Glyph name={icons[i]||'Meals'}/></i></h2>
        {days.map(d=><div className="meal-slot" key={d}>
          {meals.filter(m=>m.date===d&&category(m.category)===i).map((m,j)=>
            <div key={j}>{i<0&&m.category?m.category+' · ':''}{m.title}</div>)}
        </div>)}
      </section>)}
    </div>
  </main>;
}
