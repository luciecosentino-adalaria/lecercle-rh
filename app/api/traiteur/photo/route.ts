import {env} from 'cloudflare:workers';
import {accountCanAdminCatering} from '../../../../lib/account-roles';
import {currentUser,hasRole} from '../../../../lib/auth';
import {managesDossier,type PortalState} from '../../../../lib/portal';
import {DossierPhotoError,DOSSIER_PHOTO_EMPTY,photoVersion,isDossierPhotoType,readDossierPhoto} from '../../../../lib/dossier-photo';

const privateHeaders={
 'Cache-Control':'private, no-store, max-age=0',
 'X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer',
 'Cross-Origin-Resource-Policy':'same-origin',
 'Content-Security-Policy':"default-src 'none'; sandbox",
 'Vary':'Cookie',
};
function err(message:string,status:number){
 return Response.json({error:message},{status,headers:privateHeaders});
}
async function authorize(req:Request){
 // A client link must never inherit staff rights even if opened on a staff browser.
 if(req.headers.has('authorization'))throw new DossierPhotoError('Photo réservée au responsable du dossier.',403);
 const user=await currentUser(req);
 if(!user)throw new DossierPhotoError('Connexion requise.',401);
 const id=new URL(req.url).searchParams.get('dossier');
 if(!id||!/^[a-zA-Z0-9._:-]{1,128}$/.test(id))throw new DossierPhotoError('Dossier introuvable.',404);
 const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number;payload:string}>();
 const dossier=row&&(JSON.parse(row.payload) as PortalState).catering?.find(d=>d.id===id&&d.status!=='archived');
 const actor={staff:true,admin:hasRole(user,'Responsable'),siteAdmin:accountCanAdminCatering(user.username,user.roles),leader:hasRole(user,'Leader expérience'),label:user.displayName,key:user.id};
 if(!row||!dossier||!managesDossier(actor,dossier))throw new DossierPhotoError('Photo réservée au responsable du dossier.',403);
 return {id,revision:row.revision};
}
async function ensureTable(){
 // Never add the bytes, a data URL or a photo URL to the shared portal snapshot.
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS dossier_client_photos (dossier_id TEXT PRIMARY KEY NOT NULL, version TEXT NOT NULL, mime TEXT, bytes BLOB, CHECK ((mime IS NULL AND bytes IS NULL) OR (mime IS NOT NULL AND bytes IS NOT NULL)))').run();
}
function handle(error:unknown){
 return error instanceof DossierPhotoError?err(error.message,error.status):err('Photo temporairement indisponible.',503);
}
export async function GET(req:Request){
 try{
  const {id,revision}=await authorize(req);
  await ensureTable();
  const row=await env.DB.prepare('SELECT photo.version,photo.mime,photo.bytes FROM demo_state ds LEFT JOIN dossier_client_photos photo ON photo.dossier_id=? WHERE ds.id=1 AND ds.revision=?')
   .bind(id,revision).first<{version:string|null;mime:string|null;bytes:ArrayBuffer|number[]|null}>();
  if(!row)return err('Le dossier a changé. Recharge avant de continuer.',409);
  const headers={...privateHeaders,ETag:row.version?'"'+row.version+'"':DOSSIER_PHOTO_EMPTY};
  if(!row.mime||!row.bytes)return new Response(null,{status:204,headers});
  if(!isDossierPhotoType(row.mime))return err('Photo indisponible.',503);
  const data=row.bytes instanceof ArrayBuffer?row.bytes:Uint8Array.from(row.bytes).buffer;
  return new Response(data,{headers:{...headers,'Content-Type':row.mime}});
 }catch(error){return handle(error)}
}
async function mutate(req:Request,remove:boolean){
 try{
  if(req.headers.get('origin')!==new URL(req.url).origin)return err('Action non autorisée.',403);
  const {id,revision}=await authorize(req);
  const expected=photoVersion(req.headers.get('if-match'));
  if(!expected)return err('Recharge la photo avant de la modifier.',428);
  if(remove&&expected==='absent')return err('Aucune photo à retirer.',412);
  const photo=remove?null:await readDossierPhoto(req);
  await ensureTable();
  const version=crypto.randomUUID();
  const result=expected==='absent'
   ?await env.DB.prepare('INSERT OR IGNORE INTO dossier_client_photos(dossier_id,version,mime,bytes) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)')
      .bind(id,version,photo?.mime??null,photo?.bytes??null,revision).run()
   :await env.DB.prepare('UPDATE dossier_client_photos SET version=?,mime=?,bytes=? WHERE dossier_id=? AND version=? AND EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)')
      .bind(version,photo?.mime??null,photo?.bytes??null,id,expected,revision).run();
  if(!result.meta.changes)return err('Le dossier ou sa photo a changé. Recharge avant de réessayer.',412);
  return new Response(null,{status:204,headers:{...privateHeaders,ETag:'"'+version+'"'}});
 }catch(error){return handle(error)}
}
export async function PUT(req:Request){return mutate(req,false)}
export async function DELETE(req:Request){return mutate(req,true)}
