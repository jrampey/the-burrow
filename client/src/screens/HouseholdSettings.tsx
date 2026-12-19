import {useEffect,useState} from 'react';
import {groups,privateField,type SetupView} from '../../../shared/settings.ts';
import './settings.css';

const endpoint='/api/admin/household';
const redirect=()=>location.origin+'/admin';
function encoded(bytes:Uint8Array){
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
async function authorize(id:string){
  const state=crypto.randomUUID(),verifier=encoded(crypto.getRandomValues(new Uint8Array(48)));
  const challenge=encoded(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  sessionStorage.setItem('spotify-pkce',JSON.stringify({id,state,verifier}));
  location.assign('https://accounts.spotify.com/authorize?'+new URLSearchParams({
    client_id:id,response_type:'code',state,redirect_uri:redirect(),code_challenge_method:'S256',code_challenge:challenge,
    scope:'user-read-currently-playing user-read-recently-played user-read-playback-state'
  }));
}
export function HouseholdSettings(){
  const [data,show]=useState<SetupView>();
  const [busy,wait]=useState(false);
  const [message,say]=useState('');
  const [changes,edit]=useState<Record<string,string>>({});
  const [frame,pick]=useState('');
  const [plan,layout]=useState('');
  const [drawing,image]=useState('');
  async function send(input?:Record<string,unknown>){
    wait(true);say('');
    try{
      const response=await fetch(endpoint,{cache:'no-store',credentials:'same-origin',...(input?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:{})});
      if(!response.ok)throw Error();
      const state=await response.json() as SetupView;
      if(!data||input?.action==='floor'&&!state.error){layout(state.plan);image('');}
      show(state);
      if(!state.error&&input?.action==='save')edit({});
      if(state.frames)pick(state.frames[0]?.id||'');
      say(state.error||(state.frames?'Choose your Skylight and connect again.':input?'Saved.':''));
      return !state.error&&!state.frames;
    }catch{say('Use an administrator account over HTTPS or open http://127.0.0.1:7780/admin#settings on the Docker host.');}
    finally{wait(false);}
  }
  useEffect(()=>{
    const params=new URLSearchParams(location.search);
    if(params.has('state')){
      const pending=JSON.parse(sessionStorage.getItem('spotify-pkce')||'null');
      sessionStorage.removeItem('spotify-pkce');
      history.replaceState(null,'','/admin#settings');
      if(pending&&pending.state===params.get('state')&&params.get('code')){
        void send({...pending,action:'spotify',code:params.get('code'),redirect:redirect()});return;
      }
      void send().then(()=>say('Spotify sign-in was canceled or expired.'));return;
    }
    void send();
  },[]);
  function disconnect(service:string){
    if(confirm('Disconnect '+service+' from this dashboard?'))void send({action:'disconnect',service});
  }
  return <section className="house-settings">
    <h2>Settings</h2>
    <p>Manage family members and passwords under People. Connections are shared by this household.</p>
    <div role="status">{busy?'Working…':message} {data?.restart&&<strong>Restart the dashboard container to apply provider changes.</strong>}</div>
    {data&&<fieldset disabled={busy}>
      <details><summary>Sleep hours · {data.sleep.enabled?data.sleep.start+' – '+data.sleep.end:'Off'}</summary>
        <p>During these hours the screen goes black after five minutes without input. Touch anywhere to wake it. Times follow the household time zone.</p>
        <form onSubmit={async e=>{
          e.preventDefault();
          const form=new FormData(e.currentTarget);
          if(await send({action:'sleep',sleep:{enabled:form.has('enabled'),start:form.get('start'),end:form.get('end')}}))
            document.dispatchEvent(new Event('displaysettings'));
        }}>
          <label><input type="checkbox" name="enabled" defaultChecked={data.sleep.enabled}/> Enable sleep hours</label>
          <div className="setting-fields">
            <label>Start<input type="time" required name="start" defaultValue={data.sleep.start}/></label>
            <label>End<input type="time" required name="end" defaultValue={data.sleep.end}/></label>
          </div>
          <button>Save sleep hours</button>
        </form>
      </details>
      <details open><summary>Skylight · {data.skylight?'Connected':'Set up'}</summary>
        <p>Read-only calendar, photos, lists, tasks, rewards, recipes and meals. The password is used only to sign in.</p>
        <form onSubmit={async e=>{
          e.preventDefault();const form=e.currentTarget;
          const ok=await send({action:'skylight',...Object.fromEntries(new FormData(form)),frame});
          if(ok){form.reset();pick('');}
        }}>
          <label>Email<input required name="email" type="email" autoComplete="username"/></label>
          <label>Password<input required name="password" type="password" autoComplete="current-password"/></label>
          {data.frames&&<label>Calendar<select value={frame} onChange={e=>pick(e.target.value)}>{data.frames.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}
          <button>{data.skylight?'Reconnect':'Connect Skylight'}</button>
          {data.skylight&&<button type="button" onClick={()=>disconnect('skylight')}>Disconnect</button>}
        </form>
        <label><input type="checkbox" checked={data.enabled} onChange={e=>void send({action:'mode',enabled:e.target.checked})}/> Use the Skylight dashboard</label>
      </details>
      <details><summary>Spotify · {data.spotify?'Connected':'Set up'}</summary>
        <p>Register <code>{redirect()}</code> in your Spotify application. Use 127.0.0.1 for local sign-in.</p>
        <form onSubmit={e=>{e.preventDefault();void authorize(String(new FormData(e.currentTarget).get('id'))).catch(()=>say('Open Settings from a secure browser.'));}}>
          <label>Public client ID<input name="id" required pattern="[0-9a-fA-F]{32}" defaultValue={data.spotify}/></label>
          <button>Authorize Spotify</button>
          {data.spotify&&<button type="button" onClick={()=>disconnect('spotify')}>Disconnect</button>}
        </form>
      </details>
      <form onSubmit={e=>{e.preventDefault();void send({action:'save',changes});}}>
        {Object.entries(groups).map(([group,labels])=><details key={group}><summary>{group}</summary>
          <div className="setting-fields">{Object.entries(labels).map(([k,label])=><label key={k}>{label}
            {k==='WEATHER_ZIP'&&<small>Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · ZIP lookup by Zippopotam.us</small>}
            <input {...(k==='WEATHER_ZIP'?{inputMode:'numeric' as const,maxLength:5,pattern:'[0-9]{5}'}:{})} type={privateField(k)?'password':'text'} autoComplete="off" value={changes[k]??data.values[k]??''}
              placeholder={data.saved.includes(k)?'Saved · leave blank to keep':''} onChange={e=>edit({...changes,[k]:e.target.value})}/>
            {data.saved.includes(k)&&<button type="button" onClick={()=>edit({...changes,[k]:''})}>{changes[k]===''?'Will clear on save':'Clear stored value'}</button>}
          </label>)}</div>
        </details>)}
        <button disabled={!Object.keys(changes).length}>Save household settings</button>
      </form>
      <details><summary>Floor plan</summary>
        <p>Upload an SVG, PNG or JPEG under 200 KB. Room coordinates are percentages. Clear the layout to restore the default map.</p>
        <input aria-label="Floor image" type="file" accept="image/svg+xml,image/png,image/jpeg" onChange={e=>{
          const f=e.target.files?.[0];if(!f)return;
          if(f.size>200000){say('Choose a smaller image.');return;}
          const reader=new FileReader();reader.onload=()=>image(String(reader.result));reader.readAsDataURL(f);
        }}/>
        <label>Layout JSON<textarea rows={7} value={plan} placeholder='{"title":"Home","rooms":[{"id":"kitchen","label":"Kitchen","x":50,"y":50}]}' onChange={e=>layout(e.target.value)}/></label>
        <button onClick={()=>void send({action:'floor',plan,drawing})}>Save floor plan</button>
      </details>
      <a href="/panel">Return to dashboard</a>
    </fieldset>}
  </section>;
}
