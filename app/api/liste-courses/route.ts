import {env} from 'cloudflare:workers';
import {currentUser} from '../../../lib/auth';
import type {PortalState} from '../../../lib/portal';
import {planWithMignardises} from '../../../lib/mignardise-production';
import {shoppingListForPlan} from '../../../lib/shopping-list-server';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const send=(body:unknown,status=200)=>Response.json(body,{status,headers});

export async function GET(req:Request){
 try{
  if(!await currentUser(req))return send({error:'Connexion Équipe requise.'},401);
  const eventId=new URL(req.url).searchParams.get('prestation');
  if(!eventId)return send({error:'Prestation manquante.'},400);
  const row=await env.DB.prepare('SELECT payload FROM demo_state WHERE id=1').first<{payload:string}>();
  const state=row?JSON.parse(row.payload) as PortalState:null;
  const event=state?.events.find(item=>item.id===eventId);
  const dossier=state?.catering?.filter(item=>item.status==='confirmed'&&item.goAt&&item.eventId===eventId)
   .sort((a,b)=>b.goAt!.localeCompare(a.goAt!))[0];
  if(!event||!dossier)return send({error:'La liste est disponible après le GO production. Une révision suspend la liste précédente.'},404);
  const list=dossier.shoppingList??await shoppingListForPlan(planWithMignardises(dossier));
  return send({event:event.name,date:event.date,goAt:dossier.goAt,list});
 }catch{return send({error:'Liste de courses temporairement indisponible.'},503);}
}
