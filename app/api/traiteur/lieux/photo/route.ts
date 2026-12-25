import {env} from 'cloudflare:workers';
import {DOSSIER_PHOTO_EMPTY,DossierPhotoError,isDossierPhotoType,photoVersion,readDossierPhoto} from '../../../../../lib/dossier-photo';
import {generalPhotoGroup,photoSlots,venueId,venuePhotoKey} from '../../../../../lib/reception-venues';
import {ensureVenues,VenueHttpError,venueAuth,venueError,venueHeaders} from '../../../../../lib/reception-venues-server';

const headers={...venueHeaders,'Content-Security-Policy':"default-src 'none'; sandbox"};
const validGroup=`(?='general' OR EXISTS(SELECT 1 FROM json_each(v.details,'$.zones') z WHERE json_extract(z.value,'$.id')=?))`;
const groupExists=`EXISTS(SELECT 1 FROM reception_venues v WHERE v.id=? AND ${validGroup})`;
async function access(req:Request,write:boolean){
 await venueAuth(req,write);
 const p=new URL(req.url).searchParams,id=p.get('lieu'),zone=p.get('zone');
 const slot=Number(p.get('slot')??'1'),gallery=p.get('gallery')==='1';
 if(!venueId(id)||!(venueId(zone)||zone===generalPhotoGroup)||!photoSlots.some(x=>x===slot)||(write&&gallery))throw new VenueHttpError('Zone introuvable.',404);
 await ensureVenues();
 return {id,zone,key:venuePhotoKey(zone,slot),gallery};
}
const failed=(error:unknown)=>error instanceof VenueHttpError||error instanceof DossierPhotoError?venueError(error.message,error.status):venueError('Photo du lieu temporairement indisponible.',503);
export async function GET(req:Request){
 try{
  const {id,zone,key,gallery}=await access(req,false);
  if(gallery){
   const {results}=await env.DB.prepare(`SELECT p.zone_id FROM reception_venues v
    LEFT JOIN reception_venue_photos p ON p.venue_id=v.id AND p.mime IS NOT NULL AND (p.zone_id=? OR p.zone_id LIKE ?)
    WHERE v.id=? AND ${validGroup}`)
    .bind(zone,zone+':%',id,zone,zone).all<{zone_id:string|null}>();
   if(!results.length)return venueError('Zone introuvable.',404);
   const keys=new Set(results.map(x=>x.zone_id));
   return Response.json({slots:photoSlots.filter(slot=>keys.has(venuePhotoKey(zone,slot)))},{headers});
  }
  const row=await env.DB.prepare(`SELECT p.version,p.mime,p.bytes FROM reception_venues v
   LEFT JOIN reception_venue_photos p ON p.venue_id=v.id AND p.zone_id=?
   WHERE v.id=? AND ${validGroup}`)
   .bind(key,id,zone,zone).first<{version:string|null;mime:string|null;bytes:ArrayBuffer|number[]|null}>();
  if(!row)return venueError('Zone introuvable.',404);
  const h={...headers,ETag:row.version?'"'+row.version+'"':DOSSIER_PHOTO_EMPTY};
  if(!row.mime||!row.bytes)return new Response(null,{status:204,headers:h});
  if(!isDossierPhotoType(row.mime))return venueError('Photo indisponible.',503);
  const data=row.bytes instanceof ArrayBuffer?row.bytes:Uint8Array.from(row.bytes).buffer;
  return new Response(data,{headers:{...h,'Content-Type':row.mime}});
 }catch(error){return failed(error)}
}
async function mutate(req:Request,remove:boolean){
 try{
  const {id,zone,key}=await access(req,true);
  const expected=photoVersion(req.headers.get('if-match'));
  if(!expected)return venueError('Recharge la photo avant de la modifier.',428);
  if(remove&&expected==='absent')return venueError('Aucune photo à retirer.',412);
  const photo=remove?null:await readDossierPhoto(req);
  const version=crypto.randomUUID();
  const result=expected==='absent'
   ?await env.DB.prepare(`INSERT OR IGNORE INTO reception_venue_photos(venue_id,zone_id,version,mime,bytes) SELECT ?,?,?,?,? WHERE ${groupExists}`)
    .bind(id,key,version,photo?.mime??null,photo?.bytes??null,id,zone,zone).run()
   :await env.DB.prepare(`UPDATE reception_venue_photos SET version=?,mime=?,bytes=? WHERE venue_id=? AND zone_id=? AND version=? AND ${groupExists}`)
    .bind(version,photo?.mime??null,photo?.bytes??null,id,key,expected,id,zone,zone).run();
  if(!result.meta.changes)return venueError('La zone ou sa photo a changé. Recharge avant de réessayer.',412);
  return new Response(null,{status:204,headers:{...headers,ETag:'"'+version+'"'}});
 }catch(error){return failed(error)}
}
export async function PUT(req:Request){return mutate(req,false)}
export async function DELETE(req:Request){return mutate(req,true)}
