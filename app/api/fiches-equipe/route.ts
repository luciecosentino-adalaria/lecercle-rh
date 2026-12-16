import {env} from 'cloudflare:workers';
import {currentUser,hasRole} from '../../../lib/auth';
import {checkFicheLinks,cleanFiches,saveFiche,type Fiche} from '../../../lib/fiches-equipe';
import {digestKey} from '../../../lib/portal';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const resp=(j:unknown,status=200)=>Response.json(j,{status,headers});
const SQL='SELECT version,payload FROM fiches_equipe_catalog ORDER BY version DESC LIMIT 1';
async function latest(){
 try{return await env.DB.prepare(SQL).first<{version:number;payload:string}>()}
 catch(e){if(e instanceof Error&&/no such table.*fiches_equipe_catalog/i.test(e.message))return null;throw e}
}
export async function GET(req:Request){
 try{const u=await currentUser(req);if(!u)return resp({error:'Connexion à l’espace Équipe requise.'},401);
  const version=Number(new URL(req.url).searchParams.get('version'));
  const r=version?await env.DB.prepare('SELECT version,payload FROM fiches_equipe_catalog WHERE version=?').bind(version).first<{version:number;payload:string}>():await latest();return resp({version:r?.version??0,items:r?JSON.parse(r.payload):[],canImport:hasRole(u,'Responsable')});
 }catch{return resp({error:'Les fiches techniques sont temporairement indisponibles.'},503)}
}
export async function POST(req:Request){
 try{
  if(req.headers.get('origin')!==new URL(req.url).origin)return resp({error:'Origine invalide.'},403);
  const u=await currentUser(req);if(!hasRole(u,'Responsable'))return resp({error:'Accès Responsable requis.'},403);
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return resp({error:'Format invalide.'},415);
  const text=await req.text();if(text.length>200000)return resp({error:'Fichier trop volumineux.'},413);
  let input,items:Fiche[],editedId:string|undefined;
  try{input=JSON.parse(text);if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Action invalide.');}
  catch{return resp({error:'Action invalide.'},400)}
  const r=await latest(),revision=r?.version??0;
  if(input.mode==='edit'){
   if(!Number.isSafeInteger(input.version)||input.version!==revision)return resp({error:'Le catalogue a changé. Copie tes modifications avant de recharger.'},409);
   if(input.id!==null&&typeof input.id!=='string')return resp({error:'Identifiant invalide.'},400);
   editedId=input.id??('manuel-'+crypto.randomUUID());
   try{items=saveFiche(r?JSON.parse(r.payload):[],input.id,input.fiche,editedId!);}
   catch(e){return resp({error:e instanceof Error?e.message:'Fiche invalide.'},400)}
  }else if(input.mode==='preview'||input.mode==='apply'){
   try{items=cleanFiches(input.items);checkFicheLinks(items);}
   catch(e){return resp({error:e instanceof Error?e.message:'Fiches invalides.'},400)}
  }else return resp({error:'Action invalide.'},400);
  const payload=JSON.stringify(items);
  if(new TextEncoder().encode(payload).length>850000)return resp({error:'Catalogue trop volumineux.'},413);
  if(input.mode!=='edit'){
   const stamp=await digestKey(JSON.stringify([revision,payload]));
   if(input.mode==='preview')return resp({stamp,preview:items.map(x=>({title:x.title,category:x.category,page:x.page})),applied:false,version:revision});
   if(input.stamp!==stamp)return resp({error:'La bibliothèque a changé. Regénère l’aperçu.'},409);
  }
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS fiches_equipe_catalog (version INTEGER PRIMARY KEY, payload TEXT NOT NULL, created_at TEXT NOT NULL)').run();
  const write=await env.DB.prepare('INSERT OR IGNORE INTO fiches_equipe_catalog (version,payload,created_at) SELECT ?,?,? WHERE COALESCE((SELECT MAX(version) FROM fiches_equipe_catalog),0)=?')
   .bind(revision+1,payload,new Date().toISOString(),revision).run();
  if(!write.meta.changes)return resp({error:'Une version a changé. Aucune modification faite.'},409);
  return resp({items,applied:true,version:revision+1,canImport:true,editedId});
 }catch{return resp({error:'Enregistrement indisponible. Aucune modification n’a été confirmée.'},503)}
}
