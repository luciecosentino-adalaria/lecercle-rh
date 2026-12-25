import {env} from 'cloudflare:workers';
import {cleanEventVenueCode,venueId,venueInput,venueNameKey} from '../../../../lib/reception-venues';
import {activeDossierVenue,dossierVenueAccess,ensureVenues,eventVenueCode,linkedDossierVenue,venueAuth,venueError,venueForPlace,venueFromRow,venueHeaders,VenueHttpError,type VenueRow} from '../../../../lib/reception-venues-server';
const send=(data:unknown)=>Response.json(data,{headers:venueHeaders});
const failed=(error:unknown)=>error instanceof VenueHttpError?venueError(error.message,error.status):venueError('Répertoire des lieux temporairement indisponible.',503);
export async function GET(req:Request){
 try{
  const auth=await venueAuth(req);const {admin}=auth;
  await ensureVenues();
  const params=new URL(req.url).searchParams;
  const place=params.get('lieu'),id=params.get('id'),dossierId=params.get('dossier');
  if(dossierId!==null){
   const {dossier,manager}=await dossierVenueAccess(dossierId,auth);
   const {row,linked}=await activeDossierVenue(dossierId,dossier.values.place);
   const code=row&&manager?await eventVenueCode(dossierId,row.id):null;
   return send({venue:row?venueFromRow(row):null,linkedVenueId:linked?.id??null,eventCode:code,canEditCode:manager});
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
    length+=value.byteLength;if(length>124_000){void reader.cancel().catch(()=>{});return venueError('Fiche trop longue.',413);}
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
    SELECT 1 FROM reception_venues v WHERE v.id=? AND reception_venue_photos.zone_id NOT LIKE 'general:%'
    AND NOT EXISTS(SELECT 1 FROM json_each(v.details,'$.zones') z
     WHERE json_extract(z.value,'$.id')=reception_venue_photos.zone_id OR
      reception_venue_photos.zone_id LIKE json_extract(z.value,'$.id')||':%'))`)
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

export async function PUT(req:Request){
 try{
  const auth=await venueAuth(req);
  if(req.headers.get('origin')!==new URL(req.url).origin)return venueError('Origine invalide.',403);
  const params=new URL(req.url).searchParams,id=params.get('dossier'),venue=params.get('lieu');
  if(!id||!venueId(venue))return venueError('Dossier ou lieu invalide.',400);
  const {dossier}=await dossierVenueAccess(id,auth,true);
  await ensureVenues();
  const {row}=await activeDossierVenue(id,dossier.values.place);
  if(row?.id!==venue)return venueError('Le lieu associé a changé. Recharge la fiche.',409);
  const expected=req.headers.get('if-match');
  if(expected!=='absent'&&!venueId(expected))return venueError('Recharge le code avant de l’enregistrer.',428);
  // 160 UTF-16 code units max; allow URI encoding and JSON escaping within a small bound.
  const reader=req.body?.getReader();
  if(!reader)return venueError('Code invalide.',400);
  let length=0,raw='';const decoder=new TextDecoder();
  try{
   for(;;){
    const {value,done}=await reader.read();if(done)break;
    length+=value.byteLength;
    if(length>1200){void reader.cancel().catch(()=>{});return venueError('Code trop long.',413);}
    raw+=decoder.decode(value,{stream:true});
   }
   raw+=decoder.decode();
  }finally{reader.releaseLock()}
  let code:string|null;
  try{
   const body=JSON.parse(raw);
   code=body.code===null?null:cleanEventVenueCode(body.code);
   if(code==='')return venueError('Saisis un code ou choisis le code fixe du lieu.',400);
  }catch{return venueError('Code invalide.',400)}
  const version=crypto.randomUUID();
  const result=expected==='absent'?
   await env.DB.prepare('INSERT OR IGNORE INTO reception_event_codes(dossier_id,venue_id,version,code) VALUES(?,?,?,?)').bind(id,venue,version,code).run():
   await env.DB.prepare('UPDATE reception_event_codes SET code=?,version=? WHERE dossier_id=? AND venue_id=? AND version=?').bind(code,version,id,venue,expected).run();
  if(!result.meta.changes)return venueError('Le code a changé. Recharge la fiche avant de réessayer.',409);
  return send({eventCode:{version,code}});
 }catch(error){return failed(error)}
}
