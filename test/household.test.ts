import {test,expect} from 'bun:test';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openSettings} from '../server/settings-store.ts';
import {fields,privateField} from '../shared/settings.ts';

test('household import is encrypted, independent and one time',()=>{
  const dir=mkdtempSync(join(tmpdir(),'settings-'));
  try{
    writeFileSync(join(dir,'.skylight-session'),JSON.stringify({frame:'demo',refresh:'sample-session'}));
    writeFileSync(join(dir,'spotify-display.json'),JSON.stringify({refresh_token:'sample-spotify'}));
    const initial=openSettings(dir);
    initial.migrate({BURROW_HASS_TOKEN:'sample-integration',BURROW_TZ:'UTC',OTHER:'ignore'});
    expect(initial.get<Record<string,string>>('config')).toEqual({BURROW_HASS_TOKEN:'sample-integration',BURROW_TZ:'UTC'});
    expect(initial.get<Record<string,string>>('skylight')).toEqual({frame:'demo',refresh:'sample-session'});
    expect(initial.get<Record<string,string>>('spotify')).toEqual({refresh_token:'sample-spotify'});
    initial.put('skylight',null);
    initial.close();
    const reopened=openSettings(dir);
    reopened.migrate({BURROW_TZ:'Europe/London'});
    expect(reopened.get<Record<string,string>>('skylight')).toBeNull();
    expect(reopened.get<Record<string,string>>('config')).toEqual({BURROW_HASS_TOKEN:'sample-integration',BURROW_TZ:'UTC'});
    reopened.close();
    expect(readFileSync(join(dir,'household.sqlite')).includes('sample-')).toBe(false);
    expect(fields.filter(k=>/SECRET|TOKEN|KEY/.test(k)&&!privateField(k))).toEqual([]);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
