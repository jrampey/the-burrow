import { createServer } from 'node:http';
import { randomBytes, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const redirect_uri = 'http://127.0.0.1:7781/callback';
const scope = 'user-read-currently-playing user-read-recently-played user-read-playback-state';
let client_id, state, code_verifier;
let busy = false;
const server = createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  const url = new URL(req.url, redirect_uri);
  if (req.headers.host !== '127.0.0.1:7781' || req.method !== 'GET') return res.writeHead(400).end();
  if (url.pathname === '/connect' && !busy) {
    const id = url.searchParams.get('client_id')?.trim();
    if (!/^[a-f0-9]{32}$/i.test(id ?? '')) {
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.setHeader('X-Frame-Options','DENY');
      return res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Family Hub · Connect Spotify</title>
        <style>body{font:17px/1.5 system-ui;color:#21314a;background:#f5f7fa;margin:8vh auto;padding:20px;max-width:520px}
        main{background:white;padding:32px;border-radius:22px}h1{font-size:26px}input,button{box-sizing:border-box;width:100%;padding:14px;border:1px solid #cbd7e6;border-radius:12px;font:inherit;margin:8px 0}
        button{background:#3064c5;color:white;cursor:pointer}code{overflow-wrap:anywhere}</style>
        <main><strong>Family Hub</strong><h1>Connect Spotify</h1>
        <p>Your current or most recent song and artist will appear on the household dashboard and Music page.</p>
        <p>In your <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">Spotify app settings</a>, add this redirect URI and save it.</p>
        <p><code>http://127.0.0.1:7781/callback</code></p>
        <form><label>Public client ID<input autofocus name="client_id" required pattern="[a-fA-F0-9]{32}" maxlength="32" autocomplete="off"></label>
        <button>Continue to Spotify</button></form><small>Read-only access. No client secret required.</small></main>`);
    }
    client_id = id;
    state = randomBytes(32).toString('base64url');
    code_verifier = randomBytes(48).toString('base64url');
    const params = new URLSearchParams({client_id, redirect_uri, state, scope, response_type:'code',
      code_challenge_method:'S256', code_challenge:createHash('sha256').update(code_verifier).digest('base64url')});
    return res.writeHead(302,{Location:'https://accounts.spotify.com/authorize?'+params}).end();
  }
  if (busy || !state || url.pathname !== '/callback' || url.searchParams.get('state') !== state) return res.writeHead(403).end();
  state = undefined;
  const code = url.searchParams.get('code');
  if (!code) return res.end('Spotify access declined. You may close this window.');
  busy = true;
  try {
    const response = await fetch('https://accounts.spotify.com/api/token',{method:'POST', signal:AbortSignal.timeout(12000),
      body:new URLSearchParams({client_id, redirect_uri, code_verifier, code, grant_type:'authorization_code'})});
    const token = await response.json();
    if (!response.ok || !token.refresh_token || !scope.split(' ').every(s=>token.scope?.split(' ').includes(s))) throw Error();
    const save = spawnSync('docker',['compose','exec','-T','burrow','bun','-e',
      'import { writeFileSync, renameSync } from "node:fs"; const p="/app/var/spotify-display.json";writeFileSync(p+".tmp",await Bun.stdin.text(),{mode:0o600});renameSync(p+".tmp",p)'],
      {input:JSON.stringify({client_id,refresh_token:token.refresh_token,deviceAccess:true}),timeout:15000});
    if (save.status !== 0) throw Error();
    res.end('Spotify connected to Family Hub. You can close this window.');
    console.log('Spotify connected.');
    server.close();
  } catch {
    busy = false;
    res.end('Connection failed. Check the app settings and reopen /connect.');
  }
});
server.listen(7781,'127.0.0.1',()=>console.log('Open http://127.0.0.1:7781/connect on this computer.'));
setTimeout(()=>server.close(), 60*60*1000).unref();
