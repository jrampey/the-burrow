// For upgrades with a private floor plan. Pipe the files over stdin, outside the build context.
import {household} from './household.ts';
import {settings} from './settings-store.ts';
const input=JSON.parse((await Bun.stdin.text()).replace(/^\uFEFF/,''));
const db=settings();
if(input.plan&&!db.get('plan')){
  const result=await household({action:'floor',plan:input.plan,drawing:input.drawing});
  if(result.error)throw Error('Invalid plan or drawing');
}
if(input.audience){
  const config=db.get<Record<string,string>>('config')||{};
  if(!config.RECAP_NAMES)db.put('config',{...config,RECAP_NAMES:String(input.audience).slice(0,100)});
}
console.log('Household import verified',{skylight:!!db.get('skylight'),spotify:!!db.get('spotify'),plan:!!db.get('plan')});
