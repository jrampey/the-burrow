import type {WeatherView} from './weather.ts';
import {dayOf,houseTimeZone} from '../calendar/time.ts';

export function weatherKind(code:number,day=true){
  if(code===0)return day?'sunny':'clear-night';
  if(code<=2)return 'partlycloudy';
  if(code===3)return 'cloudy';
  if(code<=48)return 'fog';
  if([56,57,66,67].includes(code))return 'snowy-rainy';
  if((code>=71&&code<=77)||code===85||code===86)return 'snowy';
  if(code>=95)return 'lightning-rainy';
  return code===65||code===82?'pouring':'rainy';
}

async function json(url:string) {
  const response=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!response.ok)throw Error('Weather service unavailable');
  return response.json() as Promise<any>;
}
let location:{zip:string;latitude:string;longitude:string}|undefined;
export async function zipLocation(zip:string){
  if(!/^\d{5}$/.test(zip))throw Error('Invalid ZIP');
  if(location?.zip===zip)return location;
  const point=(await json('https://api.zippopotam.us/us/'+zip)).places?.[0];
  if(!point||!Number.isFinite(Number(point.latitude))||!Number.isFinite(Number(point.longitude)))throw Error('ZIP unavailable');
  return location={zip,latitude:String(point.latitude),longitude:String(point.longitude)};
}
export function toWeather(data:any,zone:string,at:number):WeatherView{
  const c=data.current,d=data.daily;
  if(!Number.isFinite(c?.temperature_2m)||!Number.isFinite(c?.weather_code)||!Number.isFinite(c?.time))throw Error('Missing current conditions');
  return {
    now:{temperature:c.temperature_2m,condition:weatherKind(c.weather_code,!!c.is_day),unit:'°F',
      observed_at:new Date(c.time*1000).toISOString(),stale:at-c.time*1000>7200000},
    forecast:d.time.map((time:number,i:number)=>({day:dayOf(time*1000,zone),condition:weatherKind(d.weather_code[i]),
      high:d.temperature_2m_max[i],low:d.temperature_2m_min[i]})),
    forecast_at:new Date(at).toISOString()
  };
}
async function forecast(zip:string,zone:string){
  const {latitude,longitude}=await zipLocation(zip);
  const query=new URLSearchParams({latitude,longitude,timezone:zone,timeformat:'unixtime',
    current:'temperature_2m,weather_code,is_day',temperature_unit:'fahrenheit',
    daily:'temperature_2m_max,temperature_2m_min,weather_code',forecast_days:'10'});
  return toWeather(await json('https://api.open-meteo.com/v1/forecast?'+query),zone,Date.now());
}
let cache:{key:string;value?:WeatherView;next:number;pending?:Promise<void>}|undefined;
export function webWeather(zip:string,now:number){
  const zone=houseTimeZone(),key=zip+'-'+zone;
  if(cache?.key!==key)cache={key,next:0};
  const entry=cache;
  if(!entry.pending&&entry.next<=now){
    entry.pending=forecast(zip,zone).then(value=>{
      entry.value=value;entry.next=Date.now()+900000;
    }).catch(()=>{entry.next=Date.now()+60000;}).finally(()=>{entry.pending=undefined;});
  }
  const value=entry.value;
  if(!value?.now||now-Date.parse(value.forecast_at!)>86400000)return;
  if(now-Date.parse(value.now.observed_at!)>7200000)return {...value,now:{...value.now,stale:true},forecast:[],forecast_at:null};
  return value;
}