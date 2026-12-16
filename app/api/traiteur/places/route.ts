import {env} from 'cloudflare:workers';
import {currentUser,hasRole} from '../../../../lib/auth';
import {accountCanAdminCatering} from '../../../../lib/account-roles';
import {boundedVenueTerm,googleVenueSuggestions,mapsKey,type MapsBindings} from '../../../../lib/google-venue';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
const quota=20,interval=10*60*1000;
const json=(data:unknown,status=200,extra:Record<string,string>={})=>Response.json(data,{status,headers:{...headers,...extra}});

async function consumeQuota(id:string,now:number){
 const bucket=Math.floor(now/interval);
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS places_staff_quota (user_id TEXT PRIMARY KEY NOT NULL, bucket INTEGER NOT NULL, requests INTEGER NOT NULL)').run();
 const row=await env.DB.prepare('INSERT INTO places_staff_quota(user_id,bucket,requests) VALUES (?,?,1) ON CONFLICT(user_id) DO UPDATE SET bucket=excluded.bucket, requests=CASE WHEN excluded.bucket>places_staff_quota.bucket THEN 1 ELSE places_staff_quota.requests+1 END WHERE excluded.bucket>places_staff_quota.bucket OR (excluded.bucket=places_staff_quota.bucket AND places_staff_quota.requests<?)')
  .bind(id,bucket,quota).run();
 return row.meta.changes>0;
}

export async function POST(req:Request){
 try{
  if(req.headers.has('authorization')||req.headers.get('origin')!==new URL(req.url).origin)return json({error:'Recherche réservée au personnel habilité.'},403);
  const user=await currentUser(req);
  if(!user)return json({error:'Connexion requise.'},401);
  if(!accountCanAdminCatering(user.username,user.roles)&&!hasRole(user,'Leader expérience'))return json({error:'Recherche réservée au personnel habilité.'},403);
  const key=mapsKey(env as MapsBindings);
  if(!key)return json({error:'La recherche Google Maps n’est pas activée. La saisie du lieu reste disponible.'},503);
  const query=await boundedVenueTerm(req);
  if(!query)return json({error:'Saisis entre 3 et 120 caractères : le lieu et éventuellement sa commune.'},400);
  const now=Date.now();
  if(!await consumeQuota(user.id,now))return json({error:'Limite de recherches atteinte. Réessaie dans quelques minutes ou saisis le lieu à la main.'},429,{'Retry-After':String(Math.ceil((interval-now%interval)/1000))});
  return json({suggestions:await googleVenueSuggestions(query,key)});
 }catch{return json({error:'Recherche Google Maps momentanément indisponible. Tu peux toujours saisir le lieu à la main.'},503)}
}
