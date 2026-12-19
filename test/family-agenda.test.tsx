import {test,expect} from 'bun:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {FamilyBoard} from '../client/src/FamilyBoard.tsx';
import {SkyRows} from '../client/src/Skylight.tsx';
import type {SkyData} from '../client/src/api.ts';

const date='2026-03-08',past='2026-03-07';
const row={person:'a',owner:'Jamie',title:'Library books',detail:'',date};
const data:SkyData={date,status:'Read only',rows:{
  Tasks:[{...row,title:'Finished yesterday',date:past,done:true},{...row,date:past}, {...row,title:'Lunch',done:true}],
  Calendar:[{...row,title:'Past week',date:past},{...row,title:'School break',date:past,end:date},row],
  Lists:[],Meals:[],Recipes:[],Rewards:[],
}};

test('both task views display unfinished late tasks and today’s completions',()=>{
  for(const lists of [true,false]){
    const html=renderToStaticMarkup(<FamilyBoard lists={lists} tab="Tasks" data={data}/>);
    expect(html).toContain('Library books');
    expect(html).toContain('Lunch');
    expect(html).not.toContain('Finished yesterday');
  }
});
test('portal agenda starts with the ongoing event and still includes today',()=>{
  const html=renderToStaticMarkup(<SkyRows tab="Calendar" data={data}/>);
  expect(html).not.toContain('Past week');
  expect(html).toContain('School break');
  expect(html).toContain('Library books');
});
