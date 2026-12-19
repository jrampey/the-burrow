import { useEffect, useRef, useState } from 'react';
import type { PensieveSlide } from './api.ts';
import { pensieveSrc } from './pensieve.ts';

declare global {
  interface Window {
    wallPortraitPartner?: (img:HTMLImageElement, urls:string[], found:(src:string)=>void)=>()=>void;
  }
}
export function PhotoPair({slides,at,onError}:{slides:PensieveSlide[];at:number;onError?:()=>void}) {
  const main=useRef<HTMLImageElement>(null);
  const [partner,setPartner]=useState('');
  const src=pensieveSrc(slides[at].src);
  useEffect(()=>{
    const img=main.current;
    if (!img) return;
    let cancel:(()=>void)|undefined;
    function pair(){
      const ordered=slides.slice(at+1).concat(slides.slice(0,at));
      cancel=window.wallPortraitPartner?.(img!,ordered.map(s=>pensieveSrc(s.src)||''),setPartner);
    }
    if(img.complete) pair();
    else img.addEventListener('load',pair);
    return ()=>{img.removeEventListener('load',pair);cancel?.();};
  },[slides,at]);
  return src ? <div className="photo-pair" data-paired={!!partner}>
    <img ref={main} src={src} alt={'Photo '+(at+1)} onError={onError}/>
    {partner && <img src={partner} alt="Companion portrait" onError={()=>setPartner('')}/>}
  </div> : null;
}
