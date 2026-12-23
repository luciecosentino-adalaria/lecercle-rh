import {env} from 'cloudflare:workers';
import {accountCanAdminCatering} from '../../../../lib/account-roles';
import {currentUser,hasRole} from '../../../../lib/auth';
import {actorFromDigest,digestKey,managesDossier,type PortalState} from '../../../../lib/portal';
import {hasCakeInspiration} from '../../../../lib/book-details';
import {dossierPhotoSlot,DossierPhotoError,DOSSIER_PHOTO_EMPTY,photoVersion,isDossierPhotoType,readDossierPhoto} from '../../../../lib/dossier-photo';

const privateHeaders={
 'Cache-Control':'private, no-store, max-age=0',
 'X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer',
 'Cross-Origin-Resource-Policy':'same-origin',
 'Content-Security-Policy':"default-src 'none'; sandbox",
 'Vary':'Cookie, Authorization',
};
function err(message:string,status:number){
 return Response.json({error:message},{status,headers:privateHeaders});
}
type PhotoTable=NonNullable<ReturnType<typeof dossierPhotoSlot>>['table'];
async function authorize(req:Request,write=false){
 const params=new URL(req.url).searchParams;
 const slot=dossierPhotoSlot(params.get('usage'));
 if(!slot)throw new DossierPhotoError('Type de photo inconnu.',404);
 const {table,sharedWithCouple,dessertOnly}=slot;
 const authorization=req.headers.get('authorization');
 // Shared photos can be read only inside their own couple’s dossier.
 // A visitor link must never inherit staff rights or access the private client portrait.
 if(authorization&&!sharedWithCouple)throw new DossierPhotoError('Photo réservée au responsable du dossier.',403);
 const token=authorization?.match(/^Bearer ([0-9a-f]{64}|[A-Za-z0-9_-]{22})$/)?.[1];
 if(authorization&&!token)throw new DossierPhotoError('Lien privé invalide ou expiré.',403);
 const user=token?undefined:await currentUser(req);
 if(!user&&!token)throw new DossierPhotoError('Connexion requise.',401);
 const id=params.get('dossier');
 if(!id||!/^[a-zA-Z0-9._:-]{1,128}$/.test(id))throw new DossierPhotoError('Dossier introuvable.',404);
 const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number;payload:string}>();
 const state=row&&JSON.parse(row.payload) as PortalState|undefined;
 const dossier=state?.catering?.find(d=>d.id===id&&d.status!=='archived');
 const actor=token&&state?actorFromDigest(state,await digestKey(token)):user?{staff:true,admin:hasRole(user,'Responsable'),siteAdmin:accountCanAdminCatering(user.username,user.roles),leader:hasRole(user,'Leader expérience'),label:user.displayName,key:user.id}:undefined;
 if(!row||!dossier||!actor||!(actor.staff?managesDossier(actor,dossier):sharedWithCouple&&actor.caseId===id))throw new DossierPhotoError('Cette photo est réservée aux personnes qui ont accès au dossier.',403);
 if(dessertOnly&&!hasCakeInspiration(dossier.values?.dessert||''))throw new DossierPhotoError('La photo d’inspiration est disponible lorsque ce gâteau est sélectionné.',409);
 if(sharedWithCouple&&write&&dossier.status!=='draft')throw new DossierPhotoError('La photo ne peut être modifiée que si le dossier est ouvert en modification.',409);
 return {id,revision:row.revision,table};
}
async function ensureTable(table:PhotoTable){
 // Never add the bytes, a data URL or a photo URL to the shared portal snapshot.
 await env.DB.prepare(`CREATE TABLE IF NOT EXISTS ${table} (dossier_id TEXT PRIMARY KEY NOT NULL, version TEXT NOT NULL, mime TEXT, bytes BLOB, CHECK ((mime IS NULL AND bytes IS NULL) OR (mime IS NOT NULL AND bytes IS NOT NULL)))`).run();
}
function handle(error:unknown){
 return error instanceof DossierPhotoError?err(error.message,error.status):err('Photo temporairement indisponible.',503);
}
export async function GET(req:Request){
 try{
  const {id,revision,table}=await authorize(req);
  await ensureTable(table);
  const row=await env.DB.prepare(`SELECT photo.version,photo.mime,photo.bytes FROM demo_state ds LEFT JOIN ${table} photo ON photo.dossier_id=? WHERE ds.id=1 AND ds.revision=?`)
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
  const {id,revision,table}=await authorize(req,true);
  const expected=photoVersion(req.headers.get('if-match'));
  if(!expected)return err('Recharge la photo avant de la modifier.',428);
  if(remove&&expected==='absent')return err('Aucune photo à retirer.',412);
  const photo=remove?null:await readDossierPhoto(req);
  await ensureTable(table);
  const version=crypto.randomUUID();
  const result=expected==='absent'
   ?await env.DB.prepare(`INSERT OR IGNORE INTO ${table}(dossier_id,version,mime,bytes) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)`)
      .bind(id,version,photo?.mime??null,photo?.bytes??null,revision).run()
   :await env.DB.prepare(`UPDATE ${table} SET version=?,mime=?,bytes=? WHERE dossier_id=? AND version=? AND EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)`)
      .bind(version,photo?.mime??null,photo?.bytes??null,id,expected,revision).run();
  if(!result.meta.changes)return err('Le dossier ou sa photo a changé. Recharge avant de réessayer.',412);
  return new Response(null,{status:204,headers:{...privateHeaders,ETag:'"'+version+'"'}});
 }catch(error){return handle(error)}
}
export async function PUT(req:Request){return mutate(req,false)}
export async function DELETE(req:Request){return mutate(req,true)}
