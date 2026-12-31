import {env} from 'cloudflare:workers';
import {currentUser} from '../../../lib/auth';
import {accountIsLeaderHome,accountCanAdminCatering} from '../../../lib/account-roles';
import {leaderHomeSnapshot} from '../../../lib/leader-home';
import type {PortalState} from '../../../lib/portal';
const headers={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
export async function GET(req:Request){
 const user=await currentUser(req);
 if(!user)return Response.json({error:'Connexion requise.'},{status:401,headers});
 if(!accountIsLeaderHome(user.roles)&&!accountCanAdminCatering(user.username,user.roles))return Response.json({error:'Accès réservé à Leader Home.'},{status:403,headers});
 try{
  const row=await env.DB.prepare('SELECT payload FROM demo_state WHERE id=1').first<{payload:string}>();
  return Response.json({displayName:user.displayName,...(row?leaderHomeSnapshot(JSON.parse(row.payload) as PortalState):{prestations:[],experiences:[]})},{headers});
 }catch{return Response.json({error:'Données indisponibles.'},{status:503,headers})}
}
