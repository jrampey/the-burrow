export type AlexaRoomDevice = { room:string; name:string };
type Device = { identifiers?:unknown[]; area_id?:string; name?:string; name_by_user?:string; disabled_by?:string; model?:string };
type Area = { area_id:string; name:string };
export function alexaRooms(devices:Device[],areas:Area[],mapping:Record<string,string>):AlexaRoomDevice[] {
  const normalize=(s:string)=>s.toLowerCase().replace(/[’']/g,'').trim().replace(/\s+/g,' ');
  const rooms=new Map(Object.entries(mapping).map(([label,id])=>[normalize(label),id]));
  const assigned=new Map(areas.map(a=>[a.area_id,rooms.get(normalize(a.name))]));
  const output:AlexaRoomDevice[]=[];
  for(const d of devices){
    if(!d.area_id || d.disabled_by || !d.model || d.model==='Speaker Group' || !d.identifiers?.some(p=>Array.isArray(p)&&p[0]==='alexa_devices')) continue;
    const room=assigned.get(d.area_id);
    const name=(d.name_by_user||d.name||d.model).trim();
    if(room && name && !name.includes('@')) output.push({room,name});
  }
  return output;
}
