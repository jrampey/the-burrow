import { createHash } from 'node:crypto';
import { load, read, renew, type Session } from './skylight-auth.ts';
import { dayOf, houseTimeZone, shiftDay } from './modules/calendar/time.ts';

export const skyEnabled = () => process.env.SKYLIGHT_WALL === '1';
export const skySource = (id:string) => skyEnabled() && ['calendar','grocery','tasks','pensieve'].includes(id);
type Row = { category?:string; people?:string[]; startsAt?:number; endsAt?:number; end?:string; person?:string; owner?:string; emoji?:string; points?:number; balance?:number; date?:string; time?:string; pool?:boolean; colors?:string[]; title:string; detail:string; done?:boolean };
type Entry = { id:string; type?:string; attributes:Record<string,any>; relationships?:Record<string,{data:any}> };
type Book = { data:Entry[]; included?:Entry[]; meta?:{next_page_token?:string} };
const sections = ['Calendar','Tasks','Rewards','Lists','Meals','Recipes'] as const;
type Section = typeof sections[number];
type Snapshot = { avatars:Map<string,string>; rows:Record<Section,Row[]>; images:Map<string,string>; updated:number; issues:string[]; date:string };
function blank(date:string):Snapshot {
  return { avatars:new Map(), rows:{ Calendar:[], Tasks:[], Rewards:[], Lists:[], Meals:[], Recipes:[] }, images:new Map(), updated:0, issues:[], date };
}
function media(value:string) {
  try {
    const u = new URL(value);
    if (u.protocol==='https:' && !u.port && !u.username && !u.password &&
        /(^|\.)(ourskylight\.com|skylightframe\.com|cloudfront\.net|amazonaws\.com|storage\.googleapis\.com|cloudinary\.com)$/.test(u.hostname)) return u.href;
  } catch { /* no usable image */ }
}
export async function collect(date:string, tz:string, get:(path:string)=>Promise<any>, previous?:Snapshot) {
  const result = blank(date);
  const colors = new Map<string,string>();
  const names = new Map<string,string>();
  const sunday = shiftDay(date,-new Date(date).getUTCDay());
  async function section(name:string, work:()=>Promise<void>) {
    try { await work(); } catch {
      result.issues.push(name);
      if (name==='Photos') result.images=previous?.images ?? new Map();
      else if (sections.includes(name as Section)) result.rows[name as Section]=previous?.date===date ? previous.rows[name as Section] : [];
    }
  }
  await section('Profiles',async()=>{
    for (const p of (await get('categories') as Book).data) {
      names.set(String(p.id),p.attributes.label);
      const avatar=media(p.attributes.profile_picture_urls?.medium);
      if (avatar) result.avatars.set(createHash('sha256').update('avatar/'+p.id).digest('hex'), avatar);
      if (/^#[0-9a-f]{6}$/i.test(p.attributes.color)) colors.set(String(p.id),p.attributes.color);
    }
  });
  function profile(id:unknown) {
    const person=String(id ?? '');
    const key=createHash('sha256').update('avatar/'+person).digest('hex');
    return {person,owner:names.get(person),colors:colors.has(person)?[colors.get(person)!]:[],
      avatar:result.avatars.has(key)?'/api/panel/m/pensieve/album/'+key:undefined};
  }
  const who = (e:Entry) => names.get(String(e.relationships?.category?.data?.id)) || '';
  const join = (...values:unknown[])=>values.filter(Boolean).join(' · ');
  const time = new Intl.DateTimeFormat('en-US',{ timeZone:tz,hour:'numeric',minute:'2-digit' });
  const label = (day:string) => day===date?'Today':new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'});
  await Promise.all([
    section('Calendar', async()=>{
      const events:Book = await get('calendar_events?'+new URLSearchParams({date_min:shiftDay(date,-new Date(date).getUTCDay()-28),date_max:shiftDay(date,64),timezone:tz,include:'categories,calendar_account,event_notification_setting'}));
      for(const e of events.data.sort((a,b)=>Date.parse(a.attributes.starts_at)-Date.parse(b.attributes.starts_at))) {
        const a=e.attributes;
        if (!a.starts_at || /cancelled|canceled|deleted/.test(a.status)) continue;
        const day=a.all_day?String(a.starts_at).slice(0,10):dayOf(Date.parse(a.starts_at),tz);
        const ids:string[]=(e.relationships?.categories?.data || []).map((p:Entry)=>String(p.id));
        if (!ids.length && e.relationships?.category?.data) ids.push(String(e.relationships.category.data.id));
        const people=ids.map(id=>names.get(id)).filter(Boolean).join(', ');
        const stripes=ids.flatMap(id=>colors.get(id) || []);
        const clock=a.all_day?'All day':time.format(Date.parse(a.starts_at));
        const finish=a.ends_at ? (a.all_day?shiftDay(String(a.ends_at).slice(0,10),-1):dayOf(Date.parse(a.ends_at)-1,tz)) : day;
        result.rows.Calendar.push({people:ids,startsAt:a.all_day?undefined:Date.parse(a.starts_at),endsAt:!a.all_day && a.ends_at?Date.parse(a.ends_at):undefined,date:day,end:finish<day?day:finish,time:clock,owner:people||who(e),colors:stripes,title:a.summary || 'Event',detail:join(day<date?'Ongoing':label(day),a.all_day?'All day':time.format(Date.parse(a.starts_at)),people || who(e))});
      }
    }),
    section('Tasks',async()=>{
      const chores:Book=await get('chores?after='+date+'&before='+shiftDay(date,6)+'&include_late=true&include_up_for_grabs=true');
      for(const e of chores.data) {
        const a=e.attributes;
        const day=String(a.start || '').slice(0,10);
        result.rows.Tasks.push({...profile(e.relationships?.category?.data?.id),pool:!!a.up_for_grabs,emoji:a.emoji_icon,points:a.reward_points,date:day,time:a.start_time,title:a.summary,detail:join(who(e),day && label(day),a.start_time,a.reward_points && a.reward_points+' ★'),done:['complete','completed','done'].includes(a.status)});
      }
    }),
    section('Rewards',async()=>{
      const rewards:Book=await get('rewards');
      await section('Balances',async()=>{
        for(const p of await get('reward_points')) result.rows.Rewards.push({...profile(p.category_id),balance:p.current_point_balance,title:names.get(String(p.category_id)) || 'Balance',detail:p.current_point_balance+' ★ available'});
      });
      for(const e of rewards.data) {
        const a=e.attributes;
        result.rows.Rewards.push({...profile(e.relationships?.category?.data?.id),emoji:a.emoji_icon,points:a.point_value,title:a.name,detail:join(who(e),a.point_value+' ★',a.redeemed_at && 'Redeemed'),done:!!a.redeemed_at});
      }
    }),
    section('Lists',async()=>{
      const lists:Book=await get('lists');
      for(const l of lists.data) {
        if (l.attributes.hide_on_device) continue;
        const items=(lists.included || []).filter(i=>i.type==='list_item' && String(i.relationships?.list?.data?.id)===String(l.id));
        if (!items.length) result.rows.Lists.push({title:l.attributes.label,detail:'Empty'});
        for(const item of items) result.rows.Lists.push({title:item.attributes.label,detail:join(l.attributes.label,item.attributes.section),done:item.attributes.status==='completed'});
      }
    }),
    section('Meals',async()=>{
      const meals:Book=await get('meals/sittings?'+new URLSearchParams({date_min:shiftDay(sunday,-28),date_max:shiftDay(sunday,35),include:'meal_category,meal_recipe,profiles'}));
      const related=(e:Entry,rel:string)=>meals.included?.find(i=>i.type===rel && i.id===e.relationships?.[rel]?.data?.id)?.attributes;
      for(const e of meals.data) {
        const a=e.attributes;
        if (['cancelled','deleted'].includes(a.status)) continue;
        for(const instance of a.instances || []) {
          const d=instance.slice(0,10);
          result.rows.Meals.push({date:d,category:related(e,'meal_category')?.label,title:a.summary||related(e,'meal_recipe')?.summary||'Meal',detail:join(label(d),related(e,'meal_category')?.label)});
        }
      }
      result.rows.Meals.sort((a,b)=>a.date!.localeCompare(b.date!));
    }),
    section('Recipes',async()=>{
      const recipes:Book=await get('meals/recipes');
      for(const e of recipes.data) {
        const a=e.attributes;
        if (!a.draft && a.summary) result.rows.Recipes.push({title:a.summary,detail:typeof a.description==='string'?a.description:''});
      }
      result.rows.Recipes.sort((a,b)=>a.title.localeCompare(b.title));
    }),
    section('Photos',async()=>{
      let page='__START__';
      const seen=new Set<string>();
      while(page && !seen.has(page) && seen.size<100) {
        seen.add(page);
        const photos:Book=await get('messages?page_token='+encodeURIComponent(page));
        for(const photo of photos.data) {
          const a=photo.attributes;
          if (a.destroyed_at || /video/i.test(a.asset_type) || (a.status && !['active','approved','ready','downloaded'].includes(a.status))) continue;
          const url=media(a.asset_url) || media(a.thumbnail_url);
          if (url) result.images.set(createHash('sha256').update(String(photo.id)).digest('hex'),url);
        }
        page=photos.data.length && photos.meta?.next_page_token || '';
      }
    })
  ]);
  result.updated=Date.now();
  return result;
}

let cache:Snapshot|undefined;
let device='';
let pending:Promise<void>|undefined;
let next=0;
let failed=false;
async function update(s:Session,date:string,tz:string) {
  let session=s.expires<Date.now()+90000 ? await renew(s) : s;
  let refreshing:Promise<Session>|undefined;
  const get=async(path:string)=>{
    const suffix='/'+encodeURIComponent(s.frame)+'/'+path;
    try { return await read(session.access,suffix); } catch (err) {
      if (!(err instanceof Error) || err.message!=='401' || session!==s) throw err;
      session=await (refreshing ??= renew(s));
      return read(session.access,suffix);
    }
  };
  const fresh=await collect(date,tz,get,cache);
  if(device===s.device) { cache=fresh; failed=false; }
}
export function skyBlocks() {
  const tz=houseTimeZone(), date=dayOf(Date.now(),tz), session=load();
  if(device!==(session?.device || '')) { device=session?.device || ''; cache=undefined; next=0; failed=false; }
  if(session && !pending && Date.now()>=next) {
    pending=update(session,date,tz).catch(()=>{failed=true;}).finally(()=>{pending=undefined;next=Date.now()+120000;});
  }
  const data=cache || blank(date);
  if(data.date!==date){ data.rows.Calendar=[]; data.rows.Tasks=[]; next=0; }
  const status=!session?'Connect Skylight in Settings':failed?'Sync unavailable · check Skylight sign-in':!cache || data.date!==date?'Syncing Skylight…':
    data.issues.length?'Sync issue · '+data.issues.join(', '):'Read only · updated '+new Date(data.updated).toLocaleTimeString('en-US',{timeZone:tz,hour:'numeric',minute:'2-digit'});
  const slides=[...data.images.keys()].map(id=>({album:'Skylight',src:'/api/panel/m/pensieve/album/'+id,year:0,ago:'Shared album',people:[],place:null}));
  return {skylight:{date,status,rows:data.rows},pensieve:{slides,status:'ok',asOf:data.updated?new Date(data.updated).toISOString():null}};
}
export async function skyImage(id:string) {
  const url=cache?.images.get(id) ?? cache?.avatars.get(id);
  if (!url || load()?.device!==device) return new Response(null,{status:404});
  try {
    const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
    const type=r.headers.get('content-type')?.split(';')[0] || '';
    if(r.ok && /^image\/(jpeg|jpg|png|webp|avif|gif)$/i.test(type)) return new Response(r.body,{headers:{'content-type':type,'cache-control':'private, max-age=120','x-content-type-options':'nosniff'}});
  } catch { /* never return or log signed URLs */ }
  return new Response(null,{status:502});
}
