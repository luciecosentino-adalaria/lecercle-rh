import {env} from 'cloudflare:workers';
import {currentUser,hasRole} from '../../../lib/auth';
import {emptyProductionState,normalizeState,serializeState} from '../../../lib/model';
import {digestKey,PortalError} from '../../../lib/portal';
import {previewOrApply,purgeSeeds,rowsFrom,type ImportState} from '../../../lib/prestation-import';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
export async function GET(req:Request){
 try{const u=await currentUser(req);return u&&hasRole(u,'Responsable')?reply({ready:true}):reply({error:'Connexion avec un compte Responsable requise.'},403)}
 catch{return reply({error:'Le site Équipe est indisponible.'},503)}
}
export async function POST(req:Request){
 try{
  if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Origine non autorisée.'},403);
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return reply({error:'Format non compatible.'},415);
  const u=await currentUser(req);if(!u||!hasRole(u,'Responsable'))return reply({error:'Accès réservé à un Responsable.'},403);
  const raw=await req.text();if(raw.length>160_000)return reply({error:'Fichier trop volumineux.'},413);
  let input;try{input=JSON.parse(raw)}catch{return reply({error:'Ce fichier n’est pas un JSON valide.'},400)}
  if(!input||!['preview','apply'].includes(input.mode)||typeof input.clean!=='boolean')return reply({error:'Import invalide.'},400);
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date());
  const explicit=input.archiveDemos===true;
  const all=explicit?[]:rowsFrom(input.rows);
  const items=all.map(r=>({...r,dates:r.dates.filter(d=>d>=today)})).filter(r=>r.dates.length);
  const historical=all.length-items.length;
  if(!explicit&&!items.length)return reply({error:'Ce fichier ne contient aucune prestation à venir.'},400);
  const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number;payload:string}>();
  const state=normalizeState(row?JSON.parse(row.payload):emptyProductionState()) as ImportState;
  const stamp=await digestKey(JSON.stringify([row?.revision??null,input.clean,explicit,items]));
  if(input.mode==='apply'&&input.stamp!==stamp)return reply({error:'Le planning a changé depuis la prévisualisation. Regénère l’aperçu.'},409);
  const {state:next,decisions,candidates,protected:kept}=explicit
   ? {...purgeSeeds(state,input.mode==='apply',true),decisions:[]}
   : previewOrApply(state,items,input.clean,input.mode==='apply');
  if(input.mode==='apply'){
   const payload=serializeState(next);
   if(new TextEncoder().encode(payload).length>1_800_000)return reply({error:'Limite de stockage atteinte. Aucune modification faite.'},507);
   const result=row?await env.DB.prepare('UPDATE demo_state SET payload=?,revision=revision+1 WHERE id=1 AND revision=?').bind(payload,row.revision).run():
    await env.DB.prepare('INSERT OR IGNORE INTO demo_state(id,revision,payload) VALUES(1,1,?)').bind(payload).run();
   if(!result.meta.changes)return reply({error:'Le planning a changé pendant l’import. Aucune modification faite.'},409);
  }
  return reply({stamp,decisions,candidates,kept,historical,applied:input.mode==='apply'});
 }catch(e){if(e instanceof PortalError)return reply({error:e.message},e.status);return reply({error:'Import indisponible. Aucune modification n’a été confirmée.'},503)}
}
