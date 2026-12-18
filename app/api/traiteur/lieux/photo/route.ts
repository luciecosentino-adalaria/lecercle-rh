import {env} from 'cloudflare:workers';
import {DOSSIER_PHOTO_EMPTY,DossierPhotoError,isDossierPhotoType,photoVersion,readDossierPhoto} from '../../../../../lib/dossier-photo';
import {venueId} from '../../../../../lib/reception-venues';
import {ensureVenues,VenueHttpError,venueAuth,venueError,venueHeaders} from '../../../../../lib/reception-venues-server';

const headers={...venueHeaders,'Content-Security-Policy':"default-src 'none'; sandbox"};
const zoneExists=`EXISTS(SELECT 1 FROM reception_venues v,json_each(v.details,'$.zones') z WHERE v.id=? AND json_extract(z.value,'$.id')=?)`;
async function access(req:Request,write:boolean){
 await venueAuth(req,write);
 const p=new URL(req.url).searchParams,id=p.get('lieu'),zone=p.get('zone');
 if(!venueId(id)||!venueId(zone))throw new VenueHttpError('Zone introuvable.',404);
 await ensureVenues();
 return {id,zone};
}
const failed=(error:unknown)=>error instanceof VenueHttpError||error instanceof DossierPhotoError?venueError(error.message,error.status):venueError('Photo du lieu temporairement indisponible.',503);
export async function GET(req:Request){
 try{
  const {id,zone}=await access(req,false);
  const row=await env.DB.prepare(`SELECT p.version,p.mime,p.bytes FROM reception_venues v
   LEFT JOIN reception_venue_photos p ON p.venue_id=v.id AND p.zone_id=?
   WHERE v.id=? AND EXISTS(SELECT 1 FROM json_each(v.details,'$.zones') z WHERE json_extract(z.value,'$.id')=?)`)
   .bind(zone,id,zone).first<{version:string|null;mime:string|null;bytes:ArrayBuffer|number[]|null}>();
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
  const {id,zone}=await access(req,true);
  const expected=photoVersion(req.headers.get('if-match'));
  if(!expected)return venueError('Recharge la photo avant de la modifier.',428);
  if(remove&&expected==='absent')return venueError('Aucune photo à retirer.',412);
  const photo=remove?null:await readDossierPhoto(req);
  const version=crypto.randomUUID();
  const result=expected==='absent'
   ?await env.DB.prepare(`INSERT OR IGNORE INTO reception_venue_photos(venue_id,zone_id,version,mime,bytes) SELECT ?,?,?,?,? WHERE ${zoneExists}`)
    .bind(id,zone,version,photo?.mime??null,photo?.bytes??null,id,zone).run()
   :await env.DB.prepare(`UPDATE reception_venue_photos SET version=?,mime=?,bytes=? WHERE venue_id=? AND zone_id=? AND version=? AND ${zoneExists}`)
    .bind(version,photo?.mime??null,photo?.bytes??null,id,zone,expected,id,zone).run();
  if(!result.meta.changes)return venueError('La zone ou sa photo a changé. Recharge avant de réessayer.',412);
  return new Response(null,{status:204,headers:{...headers,ETag:'"'+version+'"'}});
 }catch(error){return failed(error)}
}
export async function PUT(req:Request){return mutate(req,false)}
export async function DELETE(req:Request){return mutate(req,true)}
