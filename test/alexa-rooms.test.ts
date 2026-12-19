import {test,expect} from 'bun:test';
import {alexaRooms} from '../server/alexa-rooms.ts';
test('only assigned Alexa devices in known rooms are shown',()=>{
 const d={area_id:'room',name:'Speaker',model:'Echo',identifiers:[['alexa_devices','private']]};
 const rooms=[{area_id:'room',name:"Kid's Room"}];
 expect(alexaRooms([d,{...d,area_id:null as never},{...d,area_id:'other'},{...d,disabled_by:'user'},{...d,identifiers:[['other']]},{...d,name:'account@example.com'}],rooms,{'Kid’s Room':'kids'})).toEqual([{room:'kids',name:'Speaker'}]);
});
