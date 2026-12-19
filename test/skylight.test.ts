import {test,expect} from 'bun:test';
import {collect} from '../server/skylight.ts';
const date='2026-12-18';
const item=(attributes:object)=>({id:'1',attributes,relationships:{category:{data:{id:'1'}},list:{data:{id:'1'}}}});
test('Skylight reads all five sections and keeps private links out of rows',async()=>{
 const paths:string[]=[];
 const data=await collect(date,'America/New_York',async path=>{
   paths.push(path);
   if(path==='meals/recipes') return {data:[item({summary:'Toast',description:'Slice bread'})]};
   if(path.startsWith('meals/sittings?')) return {data:[item({summary:'Breakfast',instances:[date]})]};
   if(path==='categories') return {data:[item({label:'Example',color:'#123456'})]};
   if(path.startsWith('calendar_events?')) return {data:[item({summary:'Dinner',starts_at:'2026-12-18T23:00:00Z',ends_at:'2026-12-18T23:45:00Z'})]};
   if(path.startsWith('chores?')) return {data:[item({summary:'Dishes',status:'complete',emoji_icon:'🍽️',start_time:'06:00',start:date})]};
   if(path==='lists') return {data:[item({label:'Shopping'})],included:[{...item({label:'Milk'}),type:'list_item'}]};
   if(path==='rewards') return {data:[item({name:'Movie',point_value:4})]};
   if(path==='reward_points') return [{category_id:1,current_point_balance:7}];
   if(path.endsWith('__START__')) return {data:[item({status:'downloaded',asset_type:'photo',asset_url:'https://example.cloudfront.net/image?private'}),{...item({status:'downloaded',asset_type:'video',asset_url:'https://example.cloudfront.net/video'}),id:'2'},{...item({status:'downloaded',destroyed_at:date,asset_url:'https://example.cloudfront.net/removed'}),id:'3'}],meta:{next_page_token:'more'}};
   if(path.endsWith('more')) return {data:[item({asset_url:'http://localhost:8080'})]};
   throw Error('unexpected');
 });
 expect(data.issues).toEqual([]);
 expect(data.images.size).toBe(1);
 expect(paths.length).toBe(10);
 expect(data.rows.Meals[0].date).toBe(date);
 expect(data.rows.Recipes[0].detail).toBe('Slice bread');
 expect(data.rows.Calendar[0].date).toBe(date);
 expect(data.rows.Calendar[0].endsAt).toBe(Date.parse('2026-12-18T23:45:00Z'));
 expect(data.rows.Calendar[0].people).toEqual(['1']);
 expect(data.rows.Calendar[0].colors).toEqual(['#123456']);
 expect(data.rows.Calendar[0].detail).toContain('6:00 PM');
 expect(data.rows.Tasks[0]).toMatchObject({title:'Dishes',done:true,owner:'Example',emoji:'🍽️',time:'06:00',colors:['#123456']});
 expect(data.rows.Rewards.map(r=>r.title)).toEqual(['Example','Movie']);
 expect(data.rows.Lists[0]).toMatchObject({title:'Milk',detail:'Shopping'});
 expect(JSON.stringify(data.rows)).not.toContain('private');
});
test('failures stay isolated and an empty source clears prior items', async()=>{
 const old=await collect(date,'UTC',async path=>path==='lists'?{data:[item({label:'Supplies'})]}:{data:[]});
 const result=await collect(date,'UTC',async path=>{
   if(path==='lists') throw Error('offline');
   return path==='reward_points'?[]:{data:[]};
 },old);
 expect(result.issues).toEqual(['Lists']);
 expect(result.rows.Lists[0].title).toBe('Supplies');
 expect(result.images.size).toBe(0);
 const empty=await collect(date,'UTC',async path=>path==='reward_points'?[]:{data:[]},result);
 expect(empty.rows.Lists).toEqual([]);
});
