import {env} from 'cloudflare:workers';
import {venueId,venueInput,venueNameKey} from '../../../../lib/reception-venues';
import {dossierVenueAccess,ensureVenues,linkedDossierVenue,venueAuth,venueError,venueForPlace,venueFromRow,venueHeaders,VenueHttpError,type VenueRow} from '../../../../lib/reception-venues-server';
const send=(data:unknown)=>Response.json(data,{headers:venueHeaders});
const failed=(error:unknown)=>error instanceof VenueHttpError?venueError(error.message,error.status):venueError('Répertoire des lieux temporairement indisponible.',503);
export async function GET(req:Request){
 try{
  const auth=await venueAuth(req);const {admin}=auth;
  await ensureVenues();
  const params=new URL(req.url).searchParams;
  const place=params.get('lieu'),id=params.get('id'),dossierId=params.get('dossier');
  if(dossierId!==null){
   const {dossier}=await dossierVenueAccess(dossierId,auth);
   const linked=await linkedDossierVenue(dossierId);
   const row=linked??(dossier.values.place?await venueForPlace(dossier.values.place):null);
   return send({venue:row?venueFromRow(row):null,linkedVenueId:linked?.id??null});
  }
  if(id!==null&&!venueId(id))return venueError('Lieu introuvable.',404);
  if(place!==null&&place.length>160)return send({venue:null,canEdit:admin});
  if(place!==null||id!==null){
   const row=id?await env.DB.prepare('SELECT id,name,revision,details FROM reception_venues WHERE id=?').bind(id).first<VenueRow>():await venueForPlace(place!);
   return send({venue:row?venueFromRow(row):null,canEdit:admin});
  }
  const {results}=await env.DB.prepare('SELECT id,name FROM reception_venues ORDER BY name_key').all<{id:string;name:string}>();
  return send({venues:results??[],canEdit:admin});
 }catch(error){return failed(error)}
}
export async function POST(req:Request){
 try{
  await venueAuth(req,true);
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return venueError('Format invalide.',415);
  if(!req.body)return venueError('Une fiche est requise.',400);
  const reader=req.body.getReader(),decoder=new TextDecoder();let length=0,raw='';
  try{
   for(;;){
    const {value,done}=await reader.read();if(done)break;
    length+=value.byteLength;if(length>40_000){void reader.cancel().catch(()=>{});return venueError('Fiche trop longue.',413);}
    raw+=decoder.decode(value,{stream:true});
   }
   raw+=decoder.decode();
  }finally{reader.releaseLock()}
  let value,clean;
  try{value=JSON.parse(raw);clean=venueInput(value)}catch(e){return venueError(e instanceof SyntaxError?'Requête invalide.':(e as Error).message,400)}
  const {name,...details}=clean,revision=value.revision;
  await ensureVenues();
  if(value.id===undefined){
   const id=crypto.randomUUID();
   const result=await env.DB.prepare('INSERT OR IGNORE INTO reception_venues(id,name_key,name,revision,details) VALUES(?,?,?,?,?)')
    .bind(id,venueNameKey(name),name,1,JSON.stringify(details)).run();
   if(!result.meta.changes)return venueError('Ce nom est déjà dans le répertoire.',409);
   return send({venue:{id,name,revision:1,...details}});
  }
  if(!venueId(value.id)||!Number.isSafeInteger(revision)||revision<1)return venueError('Identifiant ou version invalide.',400);
  const previous=await env.DB.prepare('SELECT id,name,revision,details FROM reception_venues WHERE id=?').bind(value.id).first<VenueRow>();
  if(!previous)return venueError('Lieu introuvable.',404);
  if(previous.name!==name)return venueError('Le nom de référence est conservé pour les dossiers existants.',409);
  const [result]=await env.DB.batch([
   env.DB.prepare('UPDATE reception_venues SET details=?,revision=revision+1 WHERE id=? AND revision=?')
    .bind(JSON.stringify(details),value.id,revision),
   env.DB.prepare(`DELETE FROM reception_venue_photos WHERE venue_id=? AND EXISTS(
    SELECT 1 FROM reception_venues v WHERE v.id=? AND NOT EXISTS(SELECT 1 FROM json_each(v.details,'$.zones') z WHERE json_extract(z.value,'$.id')=reception_venue_photos.zone_id))`)
    .bind(value.id,value.id),
  ]);
  if(!result.meta.changes)return venueError('La fiche a été modifiée ailleurs. Rouvre-la avant de réessayer.',409);
  return send({venue:{id:value.id,name,revision:revision+1,...details}});
 }catch(error){return failed(error)}
}

// Linking is internal and must not rewrite planning, signature, roadbook text or approvals.
export async function PATCH(req:Request){
 try{
  const auth=await venueAuth(req);
  if(req.headers.get('origin')!==new URL(req.url).origin)return venueError('Origine invalide.',403);
  const p=new URL(req.url).searchParams,id=p.get('dossier'),next=p.get('lieu'),expected=p.get('lien');
  if(!id||!venueId(next)||(expected!==null&&!venueId(expected)))return venueError('Dossier ou lieu invalide.',400);
  const {revision}=await dossierVenueAccess(id,auth,true);
  await ensureVenues();
  const destination=await env.DB.prepare('SELECT id FROM reception_venues WHERE id=?').bind(next).first<{id:string}>();
  if(!destination)return venueError('Lieu introuvable.',404);
  const current=await linkedDossierVenue(id);
  if((current?.id??null)!==expected)return venueError('Le lieu associé a changé. Rouvre le dossier et réessaie.',409);
  if(current?.id===next)return send({venue:venueFromRow(current),linkedVenueId:current.id});
  const result=expected===null?
   await env.DB.prepare('INSERT OR IGNORE INTO reception_venue_dossiers(dossier_id,venue_id) SELECT ?,? WHERE EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)')
    .bind(id,next,revision).run():
   await env.DB.prepare('UPDATE reception_venue_dossiers SET venue_id=? WHERE dossier_id=? AND venue_id=? AND EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)')
    .bind(next,id,expected,revision).run();
  if(!result.meta.changes)return venueError('Le dossier a changé. Rouvre-le et réessaie.',409);
  const row=await linkedDossierVenue(id);
  return send({venue:row?venueFromRow(row):null,linkedVenueId:row?.id??null});
 }catch(error){return failed(error)}
}
