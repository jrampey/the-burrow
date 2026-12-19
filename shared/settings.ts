export const groups:Record<string,Record<string,string>>={
  Household:{WEATHER_ZIP:'Weather ZIP code (US)',BURROW_HOUSE_NAME:'Household name',BURROW_DAILY_TITLE:'Daily title',BURROW_COIN_NAME:'Reward currency',BURROW_TZ:'Time zone',RECAP_NAMES:'Bible reading audience',BURROW_DEMO_MODE:'Demo providers (on or off)'},
  'Home Assistant':{BURROW_HASS_URL:'Server URL',BURROW_HASS_TOKEN:'Access token',BURROW_WEATHER_ENTITY:'Weather entity (only when ZIP is blank)',BURROW_CAL_HASS_ENTITY:'Calendar entity',WALL_ALEXA_ROOMS:'Alexa area to room ID mapping (JSON)',BURROW_ZONE_MODE_LOCK:'Zone mode lock',BURROW_ZONE_MODE_SCRIPT:'Zone mode script',BURROW_DINNER_SCRIPT:'Dinner script',BURROW_OWL_SOUND_SCRIPT:'Notification script'},
  Music:{BURROW_MUSIC_ASSISTANT_URL:'Music Assistant URL',BURROW_MUSIC_ASSISTANT_TOKEN:'Access token',BURROW_MUSIC_ASSISTANT_ENTRY:'Entry',BURROW_MUSIC_ASSISTANT_PROVIDER:'Provider',BURROW_MUSIC_SPEAKERS:'Speakers'},
  Photos:{FAMILY_SHARED_ALBUM:'Mounted album name',BURROW_PENSIEVE_POLL_MS:'Photo sync interval (ms)',BURROW_PENSIEVE_CACHE_MB:'Cache size (MB)',BURROW_IMMICH_URL:'Immich URL',BURROW_IMMICH_KEY:'Immich API key'},
  'Google Calendar':{BURROW_CAL_POLL_MS:'Poll interval (ms)',BURROW_CAL_CLIENT_ID:'Shared client ID',BURROW_CAL_CLIENT_SECRET:'Shared client secret',...Object.fromEntries(['FAMILY','WORK','WALL'].flatMap(feed=>['CLIENT_ID','CLIENT_SECRET','REFRESH_TOKEN'].map(k=>['BURROW_CAL_'+feed+'_'+k,feed+' '+k.toLowerCase().replaceAll('_',' ')]))),BURROW_CAL_FAMILY_CALENDAR_ID:'Family calendar ID',BURROW_CAL_WORK_CALENDAR_ID:'Work calendar ID',BURROW_CAL_WORK_PERSON:'Work username',BURROW_CAL_WORK_LABEL:'Work label',BURROW_CAL_WALL_ACCOUNT:'Wall account'},
  'Reading and AI':{BURROW_OPENAI_KEY:'OpenAI API key',BURROW_GEMINI_KEY:'Gemini API key',NOTES_URL:'Local notes search URL',BURROW_ANTHROPIC_KEY:'Anthropic API key',RECAP_AI:'Recap generation URL',RECAP_VOICE:'Recap voice URL',BURROW_MAX_REVIEWS:'Daily review limit',BURROW_NEW_PER_DAY:'New items per day',BURROW_NEW_VERSES:'New verses'},
};
export const fields=Object.values(groups).flatMap(g=>Object.keys(g));
export const privateField=(k:string)=>/_(KEY|TOKEN|SECRET)$/.test(k);
export type SleepHours={enabled:boolean;start:string;end:string};
export const defaultHours:SleepHours={enabled:true,start:'22:00',end:'07:00'};
export function sleepHours(value:unknown):SleepHours {
  const v=value as SleepHours;
  const valid=(time:unknown)=>typeof time==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  if(!v||typeof v.enabled!=='boolean'||!valid(v.start)||!valid(v.end)||v.start===v.end)
    throw Error('Choose different start and end times.');
  return {enabled:v.enabled,start:v.start,end:v.end};
}
export type SetupView={sleep:SleepHours;values:Record<string,string>;saved:string[];skylight:string;spotify:string;enabled:boolean;restart:boolean;plan:string;drawing:boolean;frames?:{id:string;name:string}[];error?:string};
