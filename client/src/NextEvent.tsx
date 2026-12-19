import type {SkyData} from './api.ts';

type EventRow=SkyData['rows']['Calendar'][number];
export function nextToday(events:EventRow[]|undefined,day:string,now:number){
  let next:EventRow|undefined;
  for(const event of events||[]){
    if(event.date!==day||event.startsAt==null||!(event.startsAt>now))continue;
    if(!next||event.startsAt<next.startsAt!)next=event;
  }
  return next;
}
export function EventStripe({colors}:{colors?:string[]}){
  return <span className="sky-stripes" aria-hidden="true">
    {(colors?.length?colors:['var(--accent)']).map((color,index)=><i key={index} style={{backgroundColor:color}}/>)}
  </span>;
}
export function NextEvent({events,day,now}:{events?:EventRow[];day:string;now:number}){
  const next=nextToday(events,day,now);
  if(!next)return null;
  return <div className="frame-next">
    <EventStripe colors={next.colors}/>
    <small>Up next · {next.time}{next.owner?' · '+next.owner:''}</small>
    <strong>{next.title}</strong>
  </div>;
}