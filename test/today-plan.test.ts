import {expect,test} from 'bun:test';
import type {SkyData} from '../client/src/api.ts';
import {agendaRows,tasksForDay,suggestedProfile,todayPlan} from '../client/src/today-plan.ts';

const date='2026-12-18', before='2026-12-17', after='2026-12-19';
const a={owner:'Sam',person:'1',title:'Pack lunch',detail:'',date};
const b={...a,owner:'Lee',person:'2'};
const family:SkyData={date,status:'Read only',rows:{
  Calendar:[{title:'Shared',detail:'',date:before,end:after},
    {title:'Club',detail:'',date,people:['1','2']},
    {title:'Later',detail:'',date:after},{title:'Other',detail:'',date,people:['2']}],
  Tasks:[{...a,done:true},{...a,date:before,done:true},{...a,person:'',pool:true},
    {...a,date:after},{...a,date:before,title:'Late'},b],
  Rewards:[{...a,balance:10},{...a,points:12},{...a,points:2,done:true},{...b,points:8}],
  Lists:[],Meals:[],Recipes:[]
}};

test('child view includes shared events and unfinished overdue work only',()=>{
  const day=todayPlan(family,'1')!;
  expect(day.events.map(e=>e.title)).toEqual(['Shared','Club']);
  expect(day.tasks.map(t=>t.title)).toEqual(['Late','Pack lunch']);
  expect(day.done).toBe(1);
  expect(day.rewards.map(r=>r.remaining)).toEqual([2]);
  expect(family.rows.Tasks[0].done).toBe(true);
});
test('family view keeps open chores, separates balances and respects unknown points',()=>{
  const day=todayPlan(family)!;
  expect(day.tasks.length).toBe(4);
  expect(day.rewards.map(r=>r.balance)).toEqual([10,undefined]);
  expect(day.rewards[1].remaining).toBeUndefined();
  const ready=todayPlan({...family,rows:{...family.rows,Rewards:[{...a,balance:10},{...a,points:10}]}})!;
  expect(ready.rewards[0].remaining).toBe(0);
});
test('only unique profile names preselect, removed selections never show other tasks',()=>{
  expect(suggestedProfile(family,'  SAM ')).toBe('1');
  expect(suggestedProfile({...family,rows:{...family.rows,Tasks:[a,{...b,owner:'Sam'}]}},'Sam')).toBeUndefined();
  expect(todayPlan(family,'missing')).toBeUndefined();
  expect(todayPlan({...family,date:undefined})).toBeUndefined();
});

test('agenda includes ongoing events through day 30 and preserves month history',()=>{
  const data={...family,rows:{...family.rows,Calendar:[
    {...a,date:before,title:'Past'}, {...a,date:before,end:date,title:'Continuing'},
    {...a,date:'2027-01-16',title:'Day 30'}, {...a,date:'2027-01-17',title:'Day 31'}
  ]}};
  expect(agendaRows(data).map(e=>e.title)).toEqual(['Continuing','Day 30']);
  expect(data.rows.Calendar).toHaveLength(4);
});

test('only today carries unfinished older tasks and undated chores',()=>{
  const rows=[...family.rows.Tasks,{...a,date:undefined,title:'Whenever'}];
  expect(tasksForDay(rows,after,date)).toEqual([{...a,date:after}]);
  const today=tasksForDay(rows,date,date);
  expect(today[0].title).toBe('Late');
  expect(today.some(t=>t.title==='Whenever')).toBe(true);
  expect(today.filter(t=>t.done)).toEqual([{...a,done:true}]);
});
