import {useEffect,useState,useCallback} from 'react';
import {api,type PensieveSlide,type SkyData,type MapWeather} from './api.ts';
import {PhotoFrame} from './wall/memories/PhotoFrame.tsx';

export const activity=['displaywake','pointerdown','pointermove','pointerup','wheel','keydown','input','touchstart','touchmove','visibilitychange'] as const;
export function photoDelay(home:boolean){
  return home ? 60_000 : 30*60_000;
}
export function sleeping(){return document.documentElement.hasAttribute('data-sleeping');}
export function PortalIdle({home=false}:{home?:boolean}){
  const [frame,setFrame]=useState<{slides:PensieveSlide[];opened:PensieveSlide;weather?:MapWeather;events?:SkyData["rows"]["Calendar"]}>();
  const [now,tick]=useState(()=>new Date());
  const close=useCallback(()=>setFrame(undefined),[]);
  useEffect(()=>{
    if(frame){
      let live=true;
      const timer=setInterval(()=>tick(new Date()),1000);
      const refresh=setInterval(()=>void api.panel().then(({blocks})=>{
        if(live)setFrame(old=>old&&{...old,events:blocks.skylight?.rows.Calendar,weather:blocks.map?.weather});
      }).catch(()=>{}),60000);
      document.addEventListener('displaywake',close);
      return ()=>{live=false;clearInterval(refresh);clearInterval(timer);document.removeEventListener('displaywake',close);};
    }
    let timer:number;
    let generation=0;
    const arm=()=>{
      clearTimeout(timer);
      const current=++generation;
      timer=window.setTimeout(async()=>{
        if(document.hidden||sleeping())return;
        try{
          const {blocks}=await api.panel();
          if(current!==generation||sleeping())return;
          const slides=blocks.pensieve?.slides.filter(s=>s.album)||[];
          if(slides.length){
            tick(new Date());
            setFrame({slides,opened:slides[Math.floor(Math.random()*slides.length)],weather:blocks.map?.weather,events:blocks.skylight?.rows.Calendar});
            return;
          }
        }catch{/* Retry on the next idle interval. */}
        if(current===generation)arm();
      },photoDelay(home));
    };
    arm();
    for(const name of activity)document.addEventListener(name,arm,{capture:true,passive:true});
    return ()=>{generation++; clearTimeout(timer);for(const name of activity)document.removeEventListener(name,arm,true);};
  },[!!frame,home,close]);
  return frame?<PhotoFrame {...frame} now={now} onClose={close}/>:null;
}
