import {env} from 'cloudflare:workers';
import {managementCalendarIcs,type ManagementCalendar} from '../../../../../lib/dossier-appointments';
import {managementCalendar,type AppointmentRecord} from '../../../../../lib/management-calendar';
import {paymentSnapshotRows} from '../../../../../lib/payment-snapshot';
import {detailedToken,feedHeaders,hashManagementToken,managementFirstNames,storedManagementToken,validManagementToken} from '../../../../../lib/management-feed';
import type {PortalState} from '../../../../../lib/portal';
const denied=()=>new Response('Calendrier indisponible.',{status:404,headers:feedHeaders});
async function validAccess(hash:string){
 return !!await env.DB.prepare('SELECT id FROM management_calendar_subscription WHERE id=1 AND token_hash=?').bind(hash).first();
}
export async function GET(req:Request){
 const url=new URL(req.url),token=url.searchParams.get('cle');
 if(!validManagementToken(token))return denied();
 const hash=await storedManagementToken(token), detailed=detailedToken(token);
 try{if(!await validAccess(hash))return denied()}catch{return denied()}
 try{
  const [snapshot,payments,appointments]=await env.DB.batch<AppointmentRecord&{version?:number}>([
   env.DB.prepare('SELECT payload FROM demo_state WHERE id=1'),
   env.DB.prepare('SELECT dossier_id,version,payload FROM dossier_payments'),
   env.DB.prepare('SELECT dossier_id,version,updated_at,payload FROM dossier_appointments'),
  ]);
  if(!snapshot.results[0])throw Error('État du calendrier indisponible.');
  const state=JSON.parse(snapshot.results[0].payload) as PortalState;
  const {today,rows}=paymentSnapshotRows(state,payments.results);
  const data=managementCalendar(state,today,rows,appointments.results);
  // Ne jamais inclure les identifiants de dossiers dans le flux tiers.
  const ids=new Map<string,string>();
  async function opaque(id:string){
   if(!ids.has(id))ids.set(id,await hashManagementToken('book-calendrier:'+id));
   return ids.get(id)!;
  }
  const names=new Map(detailed?(state.catering??[]).map(d=>[d.id,managementFirstNames(d)]):[]);
  const output:ManagementCalendar={...data,
   appointments:await Promise.all(data.appointments.map(async row=>({...row,title:names.get(row.dossierId)||'',dossierId:await opaque(row.dossierId)}))),
   payments:await Promise.all(data.payments.map(async row=>({...row,title:names.get(row.dossierId)||'',amountCents:detailed?row.amountCents:0,dossierId:await opaque(row.dossierId)}))),
  };
  if(!await validAccess(hash))return denied();
  return new Response(managementCalendarIcs(output,url.origin,new Date(),detailed?'details':true),{headers:{...feedHeaders,'Content-Type':'text/calendar; charset=utf-8'}});
 }catch{return new Response('Calendrier temporairement indisponible.',{status:503,headers:feedHeaders})}
}
