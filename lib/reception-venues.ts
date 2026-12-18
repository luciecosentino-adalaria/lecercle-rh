export const venueFields=[
 ['address','Adresse'],
 ['manager','Propriétaire ou gestionnaire'],
 ['technical','Spécificités techniques'],
 ['truck','Accès, stationnement et stockage camion'],
 ['power','Électricité'],
 ['waste','Déchets'],
 ['accessCode','Clés / code d’accès']
] as const;
export type VenueZone={id:string;name:string};
export type ReceptionVenue={id:string;name:string;revision:number;zones:VenueZone[]}&Record<typeof venueFields[number][0],string>;
export const venueNameKey=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
export const venueId=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
export function venueInput(value:unknown){
 if(!value||typeof value!=='object')throw Error('Fiche de lieu invalide.');
 const v=value as Record<string,unknown>;
 const clean=(x:unknown,max:number)=>{
  if(typeof x!=='string'||x.length>max||x.includes('\0'))throw Error('Un champ est manquant ou trop long.');
  return x.trim();
 };
 const name=clean(v.name,160).replace(/\s+/gu,' ');
 if(!name)throw Error('Indique le nom du lieu de réception.');
 if(!Array.isArray(v.zones)||v.zones.length>15)throw Error('La fiche peut contenir 15 zones au maximum.');
 const zones=v.zones.map(z=>{
  if(!z||!venueId(z.id))throw Error('Zone invalide.');
  const name=clean(z.name,90).replace(/\s+/gu,' ');
  if(!name)throw Error('Donne un nom à chaque zone.');
  return {id:z.id as string,name};
 });
 if(new Set(zones.map(z=>z.id)).size!==zones.length||new Set(zones.map(z=>venueNameKey(z.name))).size!==zones.length)throw Error('Chaque zone doit être distincte.');
 const fields=Object.fromEntries(venueFields.map(([key])=>[key,clean(v[key]??'',key==='accessCode'?160:900)]));
 return {name,zones,...fields} as Omit<ReceptionVenue,'id'|'revision'>;
}
