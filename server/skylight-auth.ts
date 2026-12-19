import {settings} from './settings-store.ts';
import { randomBytes, createHash } from 'node:crypto';

const origin = 'https://app.ourskylight.com';

export type Session = { frame: string; device: string; access: string; refresh: string; expires: number };
export function save(session: Session) {
  settings().put('skylight',session);
}
export function load(): Session | null {
  return settings().get<Session>('skylight')||null;
}
async function token(device: string, params: Record<string,string>) {
  const response = await fetch(origin + '/oauth/token', { method:'POST', redirect:'error', signal:AbortSignal.timeout(15000),
    body:new URLSearchParams({ client_id:'skylight-mobile', skylight_api_client_device_fingerprint:device, ...params }) });
  if (!response.ok) throw Error('Authorization failed');
  const data = await response.json() as {access_token:string; refresh_token:string; expires_in:number};
  if (!data.access_token || !data.refresh_token) throw Error('Incomplete session');
  return { access:data.access_token, refresh:data.refresh_token, expires:Date.now() + (data.expires_in || 3600)*1000 };
}
export async function renew(s:Session) {
  const next = { ...s, ...await token(s.device, {grant_type:'refresh_token', refresh_token:s.refresh}) };
  if (load()?.device !== s.device) throw Error('Account changed');
  save(next);
  return next;
}
export async function read(access:string, path:string) {
  const response = await fetch(origin + '/api/frames' + path, {
    method:'GET', redirect:'error', signal:AbortSignal.timeout(15000),
    headers:{ Authorization:'Bearer ' + access, 'skylight-api-version':'2026-10-15', Accept:'application/json' }
  });
  if (!response.ok) throw Error(String(response.status));
  return response.json() as Promise<any>;
}

export async function connect(email:string,password:string,frame:string){
  const cookies = new Map<string,string>();
  async function browser(path:string, body?:URLSearchParams) {
    const r = await fetch(origin + path, { redirect:'manual', signal:AbortSignal.timeout(20000),
      method:body?'POST':'GET', body, headers:{ Cookie:[...cookies.values()].join('; '), Origin:origin,
        Referer:origin + '/auth/session/new', Accept:'text/html' } });
    for (const c of r.headers.getSetCookie()) cookies.set(c.split('=')[0], c.split(';')[0]);
    return r;
  }
  const html = await (await browser('/auth/session/new')).text();
  const csrf = html.match(/<input[^>]*name="authenticity_token"[^>]*>/i)?.[0].match(/value="([^"]+)"/)?.[1];
  if (!csrf) throw Error('Sign-in page unavailable');
  const login = await browser('/auth/session', new URLSearchParams({email,password,authenticity_token:csrf}));
  if (![302,200].includes(login.status)) throw Error('Sign-in failed');
  const device = crypto.randomUUID();
  const verifier = randomBytes(48).toString('base64url');
  const redirect_uri = 'https://ourskylight.com/welcome';
  const scope = 'everything';
  const state = crypto.randomUUID();
  const auth = await browser('/oauth/authorize?' + new URLSearchParams({ client_id:'skylight-mobile',
    response_type:'code', scope, redirect_uri, state, skylight_api_client_device_fingerprint:device,
    code_challenge_method:'S256', code_challenge:createHash('sha256').update(verifier).digest('base64url') }));
  const url = new URL(auth.headers.get('location') || '/', origin);
  const code = url.searchParams.get('code');
  if (!code || url.origin + url.pathname !== redirect_uri || url.searchParams.get('state') !== state) throw Error('Authorization incomplete');
  const result = await token(device,{grant_type:'authorization_code',code,redirect_uri,scope,code_verifier:verifier});
  const frames = (await read(result.access,'')).data as {id:string;attributes:{name:string}}[];
  const selected = frame ? frames.find(f=>String(f.id)===frame) : frames.length===1 ? frames[0] : null;
  if (!selected) {
    if(!frames.length)throw Error('No available calendar');
    return frames.map(f=>({id:String(f.id),name:f.attributes.name}));
  }
  save({device,frame:String(selected.id),...result});
}
