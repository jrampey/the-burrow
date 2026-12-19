import {test,expect} from 'bun:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {NextEvent,nextToday} from '../client/src/NextEvent.tsx';
import {toWeather,weatherKind,zipLocation} from '../server/modules/map/web-weather.ts';
const date='2026-12-19';
const row={date,title:'Story time',time:'7 PM',detail:'',owner:'Sam, Lee',colors:['#112233','#445566'],startsAt:400};
test('only the next timed event today appears with every assigned color',()=>{
 const items=[{...row,startsAt:500},row,{...row,startsAt:200},{...row,startsAt:undefined},{...row,startsAt:300,date:'2026-12-20'}];
 expect(nextToday(items,date,200)).toBe(row);
 expect(nextToday(items,date,400)).toBe(items[0]);
 expect(nextToday(items,date,500)).toBeUndefined();
 const markup=renderToStaticMarkup(<NextEvent events={items} day={date} now={200}/>);
 for(const value of ['7 PM','Story time','Sam, Lee',...row.colors])expect(markup).toContain(value);
 expect(renderToStaticMarkup(<NextEvent events={items} day={date} now={500}/>)).toBe('');
});
test('web weather normalizes current conditions and local dates',async()=>{
 const time=Date.parse('2026-12-20T04:00:00Z')/1000;
 const view=toWeather({current:{temperature_2m:57,weather_code:0,time,is_day:0},
 daily:{time:[time],weather_code:[61],temperature_2m_max:[62],temperature_2m_min:[44]}},'America/New_York',time*1000);
 expect(view.now).toMatchObject({temperature:57,condition:'clear-night',stale:false});
 expect(view.forecast[0]).toEqual({day:date,condition:'rainy',high:62,low:44});
 expect(weatherKind(95)).toBe('lightning-rainy');
 await expect(zipLocation('invalid')).rejects.toThrow();
});