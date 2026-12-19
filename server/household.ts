import {zipLocation,webWeather} from './modules/map/web-weather.ts';
import {sleepHours,defaultHours,type SleepHours} from '../shared/settings.ts';
import {fields,privateField,type SetupView} from '../shared/settings.ts';
import {settings} from './settings-store.ts';
import {connect,load} from './skylight-auth.ts';

export function displaySchedule(){
  return process.env.NODE_ENV==='test'?defaultHours:settings().get<SleepHours>('sleep')??defaultHours;
}
export function floorPlan(){
  if(process.env.NODE_ENV!=='production')return;
  const store=settings();
  const plan=store.get<string>('plan'),drawing=store.get<string>('drawing');
  if(plan&&drawing)return {...JSON.parse(plan),drawing};
}
function validate(key:string,v:string){
  if(v.length>10000||v.includes('\0'))throw Error();
  if(!v)return;
  if(key==='BURROW_TZ')new Intl.DateTimeFormat('en',{timeZone:v});
  if(key==='BURROW_DEMO_MODE'&&!['on','off','1','0','true','false'].includes(v))throw Error();
  if(key.endsWith('_URL')||key==='RECAP_AI'||key==='RECAP_VOICE'){
    const url=new URL(v);
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error();
  }
  if(key==='WALL_ALEXA_ROOMS'||key==='BURROW_MUSIC_SPEAKERS'){
    const data=JSON.parse(v);
    if(!data||typeof data!=='object'||Array.isArray(data)||!Object.values(data).every(x=>typeof x==='string'))throw Error();
  }
}
export async function household(input:Record<string,unknown>={}):Promise<SetupView>{
  const db=settings();
  const config=db.get<Record<string,string>>('config')||{};
  let error:string|undefined,frames:SetupView['frames'];
  try{
    switch(input.action){
      case 'sleep':db.put('sleep',sleepHours(input.sleep));break;
      case 'save': {
        const edits:Record<string,string>={};
        for(const [k,v] of Object.entries(input.changes as object)){
          if(!fields.includes(k)||typeof v!=='string')throw Error();
          try{validate(k,v);}catch{throw Error('Invalid '+k);}
          edits[k]=v;
        }
        for(const [url,token] of [['BURROW_HASS_URL','BURROW_HASS_TOKEN'],['BURROW_IMMICH_URL','BURROW_IMMICH_KEY'],['BURROW_MUSIC_ASSISTANT_URL','BURROW_MUSIC_ASSISTANT_TOKEN']]){
          if(url in edits&&edits[url]!==config[url]&&config[token]&&!(token in edits))throw Error('Re-enter or clear the access token when changing servers.');
        }
        if(edits.WEATHER_ZIP){
          try{await zipLocation(edits.WEATHER_ZIP);}catch{throw Error('Check your five-digit US ZIP code or try again later.');}
        }
        Object.assign(config,edits);
        db.put('config',config);
        if('WEATHER_ZIP' in edits){
          if(edits.WEATHER_ZIP){
            process.env.WEATHER_ZIP=edits.WEATHER_ZIP;
            webWeather(edits.WEATHER_ZIP,Date.now());
          }else delete process.env.WEATHER_ZIP;
        }
        break;
      }
      case 'mode': db.put('enabled',input.enabled===true);break;
      case 'floor':{
        const plan=String(input.plan||'').trim();
        if(plan){
          const p=JSON.parse(plan);
          if(plan.length>32000||typeof p.title!=='string'||!Array.isArray(p.rooms)||!p.rooms.every((r:any)=>typeof r.id==='string'&&typeof r.label==='string'&&[r.x,r.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100)))throw Error();
          if(input.drawing){
            const drawing=String(input.drawing);
            if(!/^data:image\/(svg\+xml|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(drawing)||drawing.length>300000)throw Error();
            db.put('drawing',drawing);
          }else if(!db.get('drawing'))throw Error();
        }else db.put('drawing','');
        db.put('plan',plan);
        break;
      }
      case 'skylight':{
        if(typeof input.email!=='string'||typeof input.password!=='string'||!input.email||!input.password)throw Error();
        frames=await connect(input.email,input.password,String(input.frame||''));
        if(!frames)db.put('enabled',true);
        break;
      }
      case 'spotify':{
        const client_id=String(input.id);
        if(!/^[a-f0-9]{32}$/i.test(client_id))throw Error();
        const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),body:new URLSearchParams({client_id,grant_type:'authorization_code',code:String(input.code),code_verifier:String(input.verifier),redirect_uri:String(input.redirect)})});
        if(!r.ok)throw Error();
        const token=await r.json() as {refresh_token:string};
        if(!token.refresh_token)throw Error();
        db.put('spotify',{client_id,refresh_token:token.refresh_token,deviceAccess:true});
        break;
      }
      case 'disconnect':if(input.service==='skylight'||input.service==='spotify')db.put(input.service,null);else throw Error();break;
      case undefined:break;
      default:throw Error();
    }
  }catch(e){
    error=e instanceof Error&&/^(Check your five-digit|Choose different start|Invalid BURROW_|Invalid WALL_|Re-enter or clear)/.test(e.message)?e.message:'Could not save. Check the supplied values or account authorization.';
  }
  const enabled=!!db.get('enabled');
  return {sleep:displaySchedule(),error,frames,enabled,skylight:load()?.frame||'',spotify:db.get<{client_id:string}>('spotify')?.client_id||'',
    plan:db.get<string>('plan')||'',drawing:!!db.get('drawing'),
    values:Object.fromEntries(fields.filter(k=>!privateField(k)).map(k=>[k,config[k]||''])),
    saved:fields.filter(k=>privateField(k)&&!!config[k]),
    restart:fields.some(k=>(config[k]||'')!==(process.env[k]||''))||enabled!==(process.env.SKYLIGHT_WALL==='1')};
}
