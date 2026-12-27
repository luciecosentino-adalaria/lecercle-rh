import {env} from 'cloudflare:workers';
import {accountCanAdminCatering} from '../../../../lib/account-roles';
import {currentUser} from '../../../../lib/auth';
import {createManagementToken,storedManagementToken,feedHeaders,feedTable,managementFeedPath} from '../../../../lib/management-feed';
const send=(data:unknown,status=200)=>Response.json(data,{status,headers:{...feedHeaders,Vary:'Cookie, Authorization'}});
const noAccess=()=>send({error:'Abonnement réservé à l’administration traiteur.'},403);
const unavailable=()=>send({error:'Abonnement temporairement indisponible.'},503);
async function authorized(req:Request){
 if(req.headers.has('authorization'))return false;
 const user=await currentUser(req);
 return !!user&&accountCanAdminCatering(user.username,user.roles);
}
export async function GET(req:Request){
 try{
  if(!await authorized(req))return noAccess();
  const exists=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='management_calendar_subscription'").first();
  const active=exists?await env.DB.prepare("SELECT CASE WHEN substr(token_hash,1,7)='detail:' THEN 1 ELSE 0 END AS detailed FROM management_calendar_subscription WHERE id=1").first<{detailed:number}>():null;
  return send({active:!!active,...(active?.detailed?{mode:'detaille'}:{})});
 }catch{return unavailable()}
}
export async function POST(req:Request){
 try{
  const url=new URL(req.url);
  if(req.headers.get('origin')!==url.origin||!await authorized(req))return noAccess();
  const action=url.searchParams.get('action');
  if(action!=='activer'&&action!=='renouveler'&&action!=='revoquer')return send({error:'Action inconnue.'},400);
  const mode=url.searchParams.get('mode');
  if(mode!==null&&mode!=='discret'&&mode!=='detaille')return send({error:'Niveau de détail inconnu.'},400);
  await env.DB.prepare(feedTable).run();
  if(action==='revoquer'){
   await env.DB.prepare('DELETE FROM management_calendar_subscription WHERE id=1').run();
   return send({active:false});
  }
  // Installer les tables existantes sur un environnement neuf avant d’activer un flux en lecture seule.
  await env.DB.batch([
   env.DB.prepare('CREATE TABLE IF NOT EXISTS dossier_appointments (dossier_id TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL, updated_at TEXT NOT NULL, payload TEXT NOT NULL)'),
   env.DB.prepare('CREATE TABLE IF NOT EXISTS dossier_payments (dossier_id TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL, payload TEXT NOT NULL)'),
  ]);
  const token=createManagementToken(mode??'discret'), hash=await storedManagementToken(token), stamp=new Date().toISOString();
  const result=action==='activer'
   ?await env.DB.prepare('INSERT OR IGNORE INTO management_calendar_subscription(id,token_hash,updated_at) VALUES (1,?,?)').bind(hash,stamp).run()
   :await env.DB.prepare('UPDATE management_calendar_subscription SET token_hash=?,updated_at=? WHERE id=1').bind(hash,stamp).run();
  if(!result.meta.changes)return send({error:'L’état de l’abonnement a changé. Recharge le calendrier.'},409);
  const link=new URL(managementFeedPath+'/flux',url.origin);
  link.searchParams.set('cle',token);
  return send({active:true,url:link.href,...(mode==='detaille'?{mode}:{})});
 }catch{return unavailable()}
}
