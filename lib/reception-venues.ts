import {standardVenueZones,venueSections,zoneFields,type FieldSpec,type VenueValues} from './reception-venue-fields';

export const venueFields=[
 ['address','Adresse'],
 ['manager','Ancienne saisie · propriétaire ou gestionnaire'],
 ['technical','Spécificités techniques'],
 ['truck','Ancienne saisie · accès et stationnement camion'],
 ['power','Ancienne saisie · électricité'],
 ['waste','Déchets'],
 ['accessCode','Clés / code d’accès']
] as const;
export type VenueZone={id:string;name:string;info?:VenueValues};
export type ReceptionVenue={id:string;name:string;revision:number;zones:VenueZone[];info?:VenueValues}&Record<typeof venueFields[number][0],string>;
export const venueNameKey=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
export const venueId=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
export const generalPhotoGroup='general';
export const photoSlots=[1,2,3,4,5,6] as const;
export const venuePhotoKey=(group:string,slot:number)=>group!==generalPhotoGroup&&slot===1?group:group+':'+slot;

const fields=venueSections.flatMap(s=>s.fields).filter(f=>f.key!=='address');
function record(value:unknown){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Fiche de lieu invalide.');
 return value as Record<string,unknown>;
}
function clean(x:unknown,max:number){
 if(typeof x!=='string'||x.length>max||x.includes('\0'))throw Error('Un champ est manquant ou trop long.');
 return x.trim();
}
function normalizeInfo(value:unknown,specs:FieldSpec[]):VenueValues{
 const input=value===undefined?{}:record(value);
 const out:VenueValues={};
 for(const {key,label,kind,options,min=0,max=99999} of specs){
  const v=clean(input[key]??'',kind==='link'?2048:kind==='note'?900:230);
  if(!v)continue;
  if(kind==='choice'&&!options?.includes(v))throw Error(label+' : choix invalide.');
  if(kind==='check'){
   const parts=v.split('\n');
   if(parts.some(x=>!options?.includes(x)))throw Error(label+' : choix invalide.');
   out[key]=options!.filter(x=>parts.includes(x)).join('\n');continue;
  }
  if(kind==='number'&&(!/^\d{1,5}$/.test(v)||Number(v)<min||Number(v)>max))throw Error(label+' : nombre invalide.');
  if(kind==='time'&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error(label+' : horaire invalide.');
  if(kind==='link'&&!venueHttpsLink(v))throw Error(label+' : indique un lien HTTPS valide.');
  out[key]=v;
 }
 return out;
}
export function venueHttpsLink(raw:string){
 try{
  const url=new URL(raw);
  return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';
 }catch{return ''}
}
export function venueMapLinks(venue:Pick<ReceptionVenue,'address'|'info'>){
 const addr=venue.address.trim(), q=encodeURIComponent(addr);
 return {
  maps:venueHttpsLink(venue.info?.maps??'')||(addr?'https://www.google.com/maps/search/?api=1&query='+q:''),
  waze:venueHttpsLink(venue.info?.waze??'')||(addr?'https://www.waze.com/ul?q='+q:''),
 };
}
export function withStandardVenueZones(zones:VenueZone[],uuid:()=>string=()=>crypto.randomUUID()){
 const used=new Set<string>();
 const standard=standardVenueZones.map(([name,aliases])=>{
  const found=zones.find(z=>!used.has(z.id)&&(venueNameKey(name)===venueNameKey(z.name)||(aliases as readonly string[]).includes(venueNameKey(z.name))));
  if(found)used.add(found.id);
  return found??{id:uuid(),name};
 });
 return [...standard,...zones.filter(z=>!used.has(z.id))];
}
export function newVenue(name=''):ReceptionVenue{
 return {id:'',name,revision:0,address:'',manager:'',technical:'',truck:'',power:'',waste:'',accessCode:'',zones:withStandardVenueZones([])};
}
export function venueInput(value:unknown){
 const v=record(value);
 const name=clean(v.name,160).replace(/\s+/gu,' ');
 if(!name)throw Error('Indique le nom du lieu de réception.');
 if(!Array.isArray(v.zones)||v.zones.length>23)throw Error('La fiche peut contenir 23 zones au maximum.');
 const zones=v.zones.map(raw=>{
  const z=record(raw);
  if(!venueId(z.id))throw Error('Zone invalide.');
  const name=clean(z.name,90).replace(/\s+/gu,' ');
  if(!name)throw Error('Donne un nom à chaque zone.');
  return {id:z.id,name,info:normalizeInfo(z.info,zoneFields)};
 });
 if(new Set(zones.map(z=>z.id)).size!==zones.length||new Set(zones.map(z=>venueNameKey(z.name))).size!==zones.length)throw Error('Chaque zone doit être distincte.');
 const legacy=Object.fromEntries(venueFields.map(([key])=>[key,clean(v[key]??'',key==='accessCode'?160:900)]));
 return {name,zones,...legacy,info:normalizeInfo(v.info,fields)} as Omit<ReceptionVenue,'id'|'revision'>;
}
export const cleanEventVenueCode=(x:unknown)=>clean(x,160);
export const effectiveVenueCode=(fixed:string,specific:string|null)=>specific===null?fixed:specific;
