import {test,expect} from 'bun:test';
import {sleepHours} from '../shared/settings.ts';
import {photoDelay} from '../client/src/PortalIdle.tsx';
import {createWallAutoView,WALL_IDLE_MS} from '../client/src/wall/views/auto-view.ts';

test('Home gets one minute and all other tabs get thirty',()=>{
  expect(photoDelay(true)).toBe(60000);
  expect(photoDelay(false)).toBe(1800000);
});
test('sleep schedule accepts overnight and daytime hours and rejects invalid settings',()=>{
  for(const [start,end] of [['23:30','06:45'],['12:00','13:30']]){
    const config={start,end,enabled:true};
    expect(sleepHours(config)).toEqual(config);
    expect(sleepHours({...config,enabled:false}).enabled).toBe(false);
  }
  for(const start of ['12:00','24:00','00:61','noon','']){
    expect(()=>sleepHours({start,end:'12:00',enabled:true})).toThrow();
  }
});
test('the old return-home timeout cannot cut short another tab',()=>{
  const timers:number[]=[];
  const view=createWallAutoView({keepView:true,now:Date.now,
    schedule:(_,ms)=>timers.push(ms),cancel:()=>{},go:()=>{},
    loadZone:async()=>{throw Error('offline');}});
  view.update({view:'house',patActive:false});
  view.touch();
  expect(timers).not.toContain(WALL_IDLE_MS);
  view.stop();
});