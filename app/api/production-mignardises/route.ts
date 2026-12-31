import {env} from 'cloudflare:workers';
import {currentUser,hasRole} from '../../../lib/auth';
import {catalog} from '../../../lib/catalog-server';
import {normalizeState,serializeState} from '../../../lib/model';
import type {PortalState} from '../../../lib/portal';
import {bookedMignardises,baseRecipeIds,mignardiseKitchenRoles,planWithMignardises,syncMignardiseProduction,validateMignardisePlan} from '../../../lib/mignardise-production';
import {shoppingListForPlan} from '../../../lib/shopping-list-server';
const send=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
async function load(req:Request){
 const user=await currentUser(req);
 if(!hasRole(user,...mignardiseKitchenRoles))return {error:send({error:'Accès réservé à la cuisine.'},403)} as const;
 const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number;payload:string}>();
 if(!row)return {error:send({error:'Production indisponible.'},404)} as const;
 return {row,state:normalizeState(JSON.parse(row.payload)) as PortalState} as const;
}
export async function GET(req:Request){
 try{
  const x=await load(req);if('error' in x)return x.error;
  const events=(x.state.catering??[]).filter(bookedMignardises).flatMap(d=>{
   const e=x.state.events.find(e=>e.id===d.eventId);if(!e)return [];
   return [{id:d.id,eventId:e.id,rev:d.rev,name:e.name,date:e.date,covered:[...baseRecipeIds(d)],lines:d.mignardisePlan??[],legacy:[d.values.mignardiseAssortment,d.values.mignardiseComment].filter(Boolean).join('\n')}];
  }).sort((a,b)=>a.date.localeCompare(b.date));
  const c=events.length?await catalog():{version:0,items:[]};
  return send({events,version:c.version,items:c.items.map(({id,title,category,yield:portion})=>({id,title,category,portion}))});
 }catch{return send({error:'Mignardises : catalogue ou production indisponible.'},503)}
}
export async function POST(req:Request){
 try{
  if(req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('application/json'))return send({error:'Requête non autorisée.'},403);
  const x=await load(req);if('error' in x)return x.error;
  const raw=await req.text();if(raw.length>24_000)return send({error:'Sélection trop volumineuse.'},413);
  let input;try{input=JSON.parse(raw)}catch{return send({error:'Requête invalide.'},400)}
  const d=x.state.catering?.find(d=>d.id===input?.id&&bookedMignardises(d));
  if(!d)return send({error:'La prestation doit être validée au GO et comprendre les mignardises.'},409);
  if(d.rev!==input.rev)return send({error:'Le dossier a changé. Actualiser avant de modifier.'},409);
  const c=await catalog();
  try{d.mignardisePlan=validateMignardisePlan(d,input.lines,c);syncMignardiseProduction(x.state,d,{protectCompleted:true});}
  catch(e){return send({error:e instanceof Error?e.message:'Sélection invalide.'},400)}
  d.shoppingList=await shoppingListForPlan(planWithMignardises(d));
  d.rev++;
  const payload=serializeState(x.state);
  if(new TextEncoder().encode(payload).length>1_800_000)return send({error:'Capacité de stockage atteinte.'},507);
  const saved=await env.DB.prepare('UPDATE demo_state SET revision=revision+1,payload=? WHERE id=1 AND revision=?').bind(payload,x.row.revision).run();
  if(!saved.meta.changes)return send({error:'La production a changé. Actualiser puis réessayer.'},409);
  return send({saved:true,rev:d.rev,lines:d.mignardisePlan});
 }catch{return send({error:'Enregistrement impossible.'},503)}
}
