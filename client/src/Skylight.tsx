import {agendaRows} from './today-plan.ts';
import { useState, useEffect, useRef } from 'react';
import { api, type SkyData } from './api.ts';
import { FamilyBoard } from './FamilyBoard.tsx';
import { AlbumViewer } from './screens/SharedAlbum.tsx';

export const skyMode = () => typeof document !== 'undefined' && document.documentElement.dataset.skylight === '1';
type Tab = keyof SkyData['rows'];
const tabs:Tab[]=['Calendar','Tasks','Rewards','Lists'];
export function SkyRows({data,tab}:{data:SkyData;tab:Tab}) {
  if ((tab==='Tasks' || tab==='Rewards') && data.date && data.rows[tab].length) return <FamilyBoard key={tab} data={data} tab={tab}/>;
  const rows=tab==='Calendar'?agendaRows(data):data.rows[tab];
  return <div className="sky-rows" key={tab}>
    {!rows.length && <p>{data.status.startsWith('Read only') ? (tab==='Calendar'?'No events in the next 30 days': 'No '+tab.toLowerCase()) : data.status}</p>}
    {rows.map((row,i)=><div key={i} className="sky-row" data-past={tab==='Calendar' && (row.endsAt?row.endsAt<=Date.now():(row.end||row.date||'')<(data.date||''))} data-done={row.done} data-assigned={!!row.colors?.length}>
      {!!row.colors?.length && <span className="sky-stripes" aria-hidden="true">{row.colors.map((color,j)=><i key={j} style={{backgroundColor:color}}/>)}</span>}
      <strong>{row.done?'✓ ':''}{row.title}</strong>
      {row.detail && <small>{row.detail}</small>}
    </div>)}
  </div>;
}
function Tabs({tab,select,calendar=false}:{tab:Tab;select:(t:Tab)=>void;calendar?:boolean}) {
  return <div className="sky-tabs">{tabs.slice(calendar?0:1).map(t=><button type="button" key={t} aria-pressed={tab===t} onClick={()=>select(t)}>{t}</button>)}</div>;
}
export function SkyCards({data,onDoor,children}:{data:SkyData;onDoor:(d:'day'|'family'|'house')=>void;children:(open:typeof onDoor)=>React.ReactNode}) {
  const [tab,setTab]=useState<Tab>('Tasks');
  const [detail,setDetail]=useState<Tab>('Calendar');
  const modal=useRef<HTMLDialogElement>(null);
  const open=(door:'day'|'family'|'house')=>{
    if(door==='house') return onDoor(door);
    setDetail(door==='day'?'Calendar':tab);
    modal.current?.showModal();
  };
  return <>
    <section className="wall-card wall-today sky-card">
      <button type="button" className="sky-heading" onClick={()=>open('day')}>Calendar <span>Next 30 days ↗</span></button>
      <SkyRows data={data} tab="Calendar"/>
    </section>
    <section className="wall-card wall-tasks sky-card">
      <Tabs tab={tab} select={setTab}/>
      <SkyRows data={data} tab={tab}/>
      <button className="fb-expand" type="button" onClick={()=>open('family')}>Open {tab} ↗</button>
    </section>
    {children(open)}
    <dialog className="sky-detail" data-board={detail==='Tasks'||detail==='Rewards'} ref={modal}>
      <header><strong>Skylight</strong><button type="button" onClick={()=>modal.current?.close()}>Close</button></header>
      <Tabs calendar tab={detail} select={setDetail}/>
      <SkyRows data={data} tab={detail}/>
      <small>{data.status}</small>
    </dialog>
  </>;
}
export function SkyPage({path}:{path:string}) {
  const [tab,setTab]=useState<Tab>(path.startsWith('/grocery')?'Lists':path.includes('tasks')?'Tasks':'Calendar');
  const [blocks,setBlocks]=useState<Awaited<ReturnType<typeof api.panel>>['blocks']>();
  const [error,setError]=useState(false);
  useEffect(()=>{
    let live=true;
    const refresh=()=>void api.panel().then(p=>{if(live){setBlocks(p.blocks);setError(false);}}).catch(()=>{if(live)setError(true);});
    refresh();
    const timer=setInterval(refresh,30000);
    return ()=>{live=false;clearInterval(timer);};
  },[]);
  const data=blocks?.skylight;
  const slides=blocks?.pensieve?.slides || [];
  return <section className="card sky-page">
    <strong>Skylight</strong>
    <small>{error?'Unable to refresh':data?.status || 'Loading…'}</small>
    {data && (path==='/pensieve' ? (slides.length?<AlbumViewer slides={slides}/>:<p>No Skylight photos available</p>) :
      <><Tabs calendar tab={tab} select={setTab}/><SkyRows data={data} tab={tab}/></>)}
  </section>;
}
