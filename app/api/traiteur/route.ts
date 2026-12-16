import {catalog} from '../../../lib/catalog-server';
import {env} from 'cloudflare:workers';
import {accountCanAdminCatering} from '../../../lib/account-roles';
import {currentUser,hasRole} from '../../../lib/auth';
import {emptyProductionState,normalizeState,serializeState} from '../../../lib/model';
import {Actor,PortalError,actorFromDigest,applyPortal,digestKey,randomKey,view,planCateringAdoption,type PortalState} from '../../../lib/portal';
import {renderContract} from '../../../lib/contrat';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
function send(x:unknown,status=200){return Response.json(x,{status,headers})}

async function resolve(req:Request,state:PortalState):Promise<Actor|undefined>{
 const t=req.headers.get('authorization');
 // A visitor link is scoped to one dossier and one spouse; it never inherits the team's rights.
 if(t){const m=t.match(/^Bearer ([0-9a-f]{64}|[A-Za-z0-9_-]{22})$/);return m?actorFromDigest(state,await digestKey(m[1])):undefined}
 const u=await currentUser(req);
 if(!u)return;
 return {siteAdmin:accountCanAdminCatering(u.username,u.roles),leader:hasRole(u,'Leader expérience'),key:u.id,label:u.displayName,admin:hasRole(u,'Responsable'),staff:true};
}
async function activeLeaders(){
 const {results}=await env.DB.prepare('SELECT id,display_name,roles FROM users WHERE active=1 ORDER BY display_name').all<{id:string;display_name:string;roles:string}>();
 return (results??[]).flatMap(x=>{
  try{const roles=JSON.parse(x.roles);return Array.isArray(roles)&&roles.includes('Leader expérience')?[{id:x.id,label:x.display_name}]:[]}
  catch{return []}
 });
}
async function portalView(s:PortalState,a:Actor){return view(s,a,a.staff?await activeLeaders():[])}
async function load(req:Request){
 // Reject unauthenticated traffic before any payload read, including the public entry page.
 if(!req.headers.get('authorization')&&!/(?:^|; )session=[^;]+/.test(req.headers.get('cookie')||''))return;
 const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number;payload:string}>();
 const state=normalizeState(row?JSON.parse(row.payload):emptyProductionState()) as PortalState;
 const user=await resolve(req,state);
 return user?{row,state,user}:undefined;
}
export async function GET(req:Request){
 try{
  const x=await load(req);if(!x)return send({error:'Connexion requise ou lien expiré.'},401);
  const contractId=new URL(req.url).searchParams.get('contrat');
  if(contractId){
   if(!x.user.siteAdmin)return send({error:'Réservé aux Responsables.'},403);
   const item=(x.state.catering??[]).filter(d=>d.status!=='archived').flatMap(d=>d.contracts??[]).find(c=>c.id===contractId&&c.version===1);
   if(!item)return send({error:'Contrat introuvable.'},404);
   return new Response(renderContract(item),{headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Le-Cercle-Contrat-'+item.id.slice(0,8)+'-v'+item.serial+'.pdf"'}});
  }
  return send(await portalView(x.state,x.user))
 }
 catch{return send({error:'Le portail est temporairement indisponible.'},503)}
}
export async function POST(req:Request){
 try{
  if(req.headers.get('origin')!==new URL(req.url).origin)return send({error:'Origine invalide.'},403);
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return send({error:'Format invalide.'},415);
  const x=await load(req);if(!x)return send({error:'Connexion requise ou lien expiré.'},401);
  const raw=await req.text();if(raw.length>24_000)return send({error:'Contenu trop volumineux.'},413);
  let a;try{a=JSON.parse(raw)}catch{return send({error:'Requête invalide.'},400)}
  if(!a||typeof a.type!=='string')return send({error:'Action invalide.'},400);
  let token:string|undefined,issued;
  if(a.type==='issue'&&(x.user.admin||x.user.leader)){
    token=randomKey();
    issued={digest:await digestKey(token),expires:new Date(Date.now()+90*86400000).toISOString()};
  }
  if(a.type==='prepare-planning'||a.type==='adopt-planning'){
   if(!x.user.siteAdmin)return send({error:'Réservé aux Responsables.'},403);
   const preview=planCateringAdoption(x.state);
   const stamp=await digestKey(JSON.stringify([x.row?.revision,preview.map(x=>[x.event.id,x.dossier?.id])]));
   if(a.type==='prepare-planning')return send({...await portalView(x.state,x.user),adoption:{stamp,count:preview.length,reused:preview.filter(x=>x.dossier).length,missing:preview.filter(x=>!x.event.place||!x.event.guests||!x.event.formula||!x.event.serviceHours).length}});
   if(a.stamp!==stamp)return send({error:'Le planning a changé depuis l’aperçu. Recommence la prévisualisation.'},409);
  }
  if(a.type==='save-production-plan'&&Array.isArray(a.lines)){
   const c=await catalog();
   for(const line of a.lines){
    const fiche=c.items.find(f=>f.id===line.recipe);
    if(!fiche||line.catalogVersion!==c.version)return send({error:'Sélectionne une fiche actuelle pour chaque préparation. Actualise si la bibliothèque a changé.'},409);
    if(!line.label)line.label=fiche.title;
   }
  }
  const leaders=a.type==='assign-leader'&&x.user.siteAdmin?await activeLeaders():[];
  const changed=applyPortal(x.state,a,x.user,issued,leaders.find(l=>l.id===a.leaderId));
  const payload=serializeState(changed.state);
  if(new TextEncoder().encode(payload).length>1_800_000)return send({error:'Capacité de stockage atteinte. Préviens Le Cercle.'},507);
  const db=x.row
   ? await env.DB.prepare('UPDATE demo_state SET revision=revision+1,payload=? WHERE id=1 AND revision=?').bind(payload,x.row.revision).run()
   : await env.DB.prepare('INSERT OR IGNORE INTO demo_state(id,revision,payload) VALUES(1,1,?)').bind(payload).run();
  if(!db.meta.changes)return send({error:'Une autre modification vient d’être enregistrée. Recharge puis réessaie.'},409);
  return send({...await portalView(changed.state,x.user),id:changed.id,invite:token?('/m#'+token):undefined});
 }catch(e){if(e instanceof PortalError)return send({error:e.message},e.status);
  if(e instanceof Error&&e.message.startsWith('Conflit labo'))return send({error:'Un atelier est déjà prévu au Labo entre J−4 et J+2. La prestation reste en option.'},409);
  return send({error:'Enregistrement impossible. Aucune action n’a été confirmée.'},503)}
}
