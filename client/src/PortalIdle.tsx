import {useEffect,useState,useCallback} from 'react';
import {api,type PensieveSlide,type MapWeather} from './api.ts';
import {PhotoFrame} from './wall/memories/PhotoFrame.tsx';

export const activity=['pointerdown','pointermove','pointerup','wheel','keydown','input','touchstart','touchmove','visibilitychange'] as const;
export function PortalIdle(){
  const [frame,setFrame]=useState<{slides:PensieveSlide[];opened:PensieveSlide;weather?:MapWeather}>();
  const [now,tick]=useState(()=>new Date());
  const close=useCallback(()=>setFrame(undefined),[]);
  useEffect(()=>{
    if(frame){
      const timer=setInterval(()=>tick(new Date()),15000);
      return ()=>clearInterval(timer);
    }
    let timer:number;
    let generation=0;
    const arm=()=>{
      clearTimeout(timer);
      const current=++generation;
      timer=window.setTimeout(async()=>{
        if(document.hidden)return;
        try{
          const {blocks}=await api.panel();
          if(current!==generation)return;
          const slides=blocks.pensieve?.slides.filter(s=>s.album)||[];
          if(slides.length){
            tick(new Date());
            setFrame({slides,opened:slides[Math.floor(Math.random()*slides.length)],weather:blocks.map?.weather});
            return;
          }
        }catch{/* Retry on the next idle interval. */}
        if(current===generation)arm();
      },60000);
    };
    arm();
    for(const name of activity)document.addEventListener(name,arm,{capture:true,passive:true});
    return ()=>{generation++; clearTimeout(timer);for(const name of activity)document.removeEventListener(name,arm,true);};
  },[frame]);
  return frame?<PhotoFrame {...frame} now={now} onClose={close}/>:null;
}
