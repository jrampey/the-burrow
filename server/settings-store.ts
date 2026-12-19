import {Database} from 'bun:sqlite';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {fields} from '../shared/settings.ts';

export function openSettings(dir:string){
  mkdirSync(dir,{recursive:true});
  const path=join(dir,'household.sqlite');
  const keyPath=join(dir,'.household-key');
  if(!existsSync(keyPath)&&!existsSync(path))writeFileSync(keyPath,randomBytes(32),{flag:'wx',mode:0o600});
  const key=readFileSync(keyPath);
  if(key.length!==32)throw Error('Invalid household key');
  const db=new Database(path,{create:true});
  db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY,value BLOB NOT NULL)');
  function get<T>(name:string):T|undefined{
    const row=db.query<{value:Uint8Array},[string]>('SELECT value FROM settings WHERE name=?').get(name);
    if(!row)return;
    const bytes=Buffer.from(row.value);
    const decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
    decipher.setAAD(Buffer.from(name));
    decipher.setAuthTag(bytes.subarray(12,28));
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString());
  }
  function put(name:string,data:unknown){
    const iv=randomBytes(12);
    const cipher=createCipheriv('aes-256-gcm',key,iv);
    cipher.setAAD(Buffer.from(name));
    const value=Buffer.concat([cipher.update(JSON.stringify(data)),cipher.final()]);
    db.query('INSERT OR REPLACE INTO settings VALUES (?,?)').run(name,Buffer.concat([iv,cipher.getAuthTag(),value]));
  }
  function migrate(env:NodeJS.ProcessEnv){
    if(get('initialized'))return;
    db.transaction(()=>{
      const config:Record<string,string>={};
      for(const k of fields)if(env[k])config[k]=env[k]!;
      if(env.WILDFERN_ALBUM)config.FAMILY_SHARED_ALBUM ||=env.WILDFERN_ALBUM;
      if(env.BURROW_WILDFERN==='1')config.NOTES_URL ||= 'http://wildfern-notes:8080';
      if(env.BURROW_HA_URL)config.BURROW_HASS_URL ||=env.BURROW_HA_URL;
      if(env.BURROW_HA_TOKEN)config.BURROW_HASS_TOKEN ||=env.BURROW_HA_TOKEN;
      for(const [k,f] of [['skylight','.skylight-session'],['spotify','spotify-display.json']]){
        const file=join(dir,f);
        if(existsSync(file))put(k,JSON.parse(readFileSync(file,'utf8')));
      }
      const family=join(dir,'family.local.json');
      if(existsSync(family)){
        const data=JSON.parse(readFileSync(family,'utf8'));
        for(const [k,label] of [['BURROW_HOUSE_NAME','houseName'],['BURROW_DAILY_TITLE','dailyTitle'],['BURROW_COIN_NAME','coinName']])if(data[label])config[k] ||=data[label];
      }
      put('config',config);
      put('enabled',env.SKYLIGHT_WALL!=='0');
      put('initialized',true);
    })();
  }
  return {get,put,migrate,close:()=>db.close()};
}
export type Store=ReturnType<typeof openSettings>;
let instance:Store|undefined;
export function settings(){
  if(!instance){
    const store=openSettings(dirname(process.env.BURROW_DB||join(import.meta.dir,'../var/burrow.sqlite')));
    store.migrate(process.env);
    instance=store;
  }
  return instance;
}
export function applySettings(){
  const store=settings();
  const values=store.get<Record<string,string>>('config')||{};
  for(const k of [...fields,'BURROW_HA_TOKEN','BURROW_HA_URL'])delete process.env[k];
  for(const k of fields)if(values[k])process.env[k]=values[k];
  process.env.SKYLIGHT_WALL=store.get('enabled')?'1':'0';
}
