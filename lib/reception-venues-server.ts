import {env} from 'cloudflare:workers';
import {currentUser,hasRole} from './auth';
import {accountCanAdminCatering,accountIsLeaderHome} from './account-roles';
import {managesDossier,type PortalState} from './portal';
import {venueNameKey,type ReceptionVenue} from './reception-venues';
export const venueHeaders={
 'Cache-Control':'private, no-store, max-age=0',
 'X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer',
 'Cross-Origin-Resource-Policy':'same-origin',
 'Vary':'Cookie',
};
export class VenueHttpError extends Error{constructor(message:string,readonly status:number){super(message)}}
export function venueError(message:string,status:number){
 return Response.json({error:message},{status,headers:venueHeaders});
}
export async function venueAuth(req:Request,write=false){
 const url=new URL(req.url);
 if(req.headers.has('authorization')||req.headers.get('sec-fetch-site')==='cross-site'||(write&&req.headers.get('origin')!==url.origin))
  throw new VenueHttpError('Accès réservé à l’équipe Traiteur.',403);
 const user=await currentUser(req);
 if(!user)throw new VenueHttpError('Connexion requise.',401);
 const admin=accountCanAdminCatering(user.username,user.roles);
 const canEdit=admin||accountIsLeaderHome(user.roles);
 if(!canEdit&&(write||!hasRole(user,'Leader expérience')))throw new VenueHttpError('Accès réservé à l’équipe Traiteur autorisée.',403);
 return {admin,user,canEdit};
}
export async function ensureVenues(){
 await env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS reception_venues (id TEXT PRIMARY KEY NOT NULL, name_key TEXT NOT NULL UNIQUE, name TEXT NOT NULL, revision INTEGER NOT NULL, details TEXT NOT NULL CHECK (json_valid(details)))'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS reception_venue_dossiers (dossier_id TEXT PRIMARY KEY NOT NULL, venue_id TEXT NOT NULL REFERENCES reception_venues(id) ON DELETE CASCADE)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS reception_event_codes (dossier_id TEXT NOT NULL, venue_id TEXT NOT NULL REFERENCES reception_venues(id) ON DELETE CASCADE, version TEXT NOT NULL, code TEXT, PRIMARY KEY (dossier_id,venue_id))'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS reception_venue_photos (venue_id TEXT NOT NULL REFERENCES reception_venues(id) ON DELETE CASCADE, zone_id TEXT NOT NULL, version TEXT NOT NULL, mime TEXT, bytes BLOB, PRIMARY KEY (venue_id,zone_id))'),
 ]);
}
export type VenueRow={id:string;name:string;revision:number;details:string};
export function venueFromRow(row:VenueRow):ReceptionVenue{
 const {details,...summary}=row;
 return {...JSON.parse(details),...summary};
}
export async function venueForPlace(place:string){
 return env.DB.prepare('SELECT id,name,revision,details FROM reception_venues WHERE name_key=?')
  .bind(venueNameKey(place)).first<VenueRow>();
}

export async function dossierVenueAccess(id:string,auth:Awaited<ReturnType<typeof venueAuth>>,mustManage=false){
 if(accountIsLeaderHome(auth.user.roles))throw new VenueHttpError('Ce dossier est hors du périmètre Leader Home.',403);
 if(!/^[a-zA-Z0-9._:-]{1,128}$/.test(id))throw new VenueHttpError('Dossier introuvable.',404);
 const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number;payload:string}>();
 const dossier=row&&(JSON.parse(row.payload) as PortalState).catering?.find(d=>d.id===id&&d.status!=='archived');
 if(!row||!dossier)throw new VenueHttpError('Dossier introuvable.',404);
 const {user,admin}=auth;
 const manager=managesDossier({staff:true,admin:hasRole(user,'Responsable'),siteAdmin:admin,leader:hasRole(user,'Leader expérience'),label:user.displayName,key:user.id},dossier);
 if(mustManage&&!manager)throw new VenueHttpError('Seul le responsable du dossier peut y associer un lieu.',403);
 return {dossier,revision:row.revision,manager};
}
export function linkedDossierVenue(id:string){
 return env.DB.prepare('SELECT v.id,v.name,v.revision,v.details FROM reception_venue_dossiers a JOIN reception_venues v ON v.id=a.venue_id WHERE a.dossier_id=?')
  .bind(id).first<VenueRow>();
}

export async function activeDossierVenue(id:string,place:string){
 const linked=await linkedDossierVenue(id);
 return {linked,row:linked??(place?await venueForPlace(place):null)};
}
export async function eventVenueCode(id:string,venue:string){
 return env.DB.prepare('SELECT version,code FROM reception_event_codes WHERE dossier_id=? AND venue_id=?')
  .bind(id,venue).first<{version:string;code:string|null}>();
}
