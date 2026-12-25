import {env} from 'cloudflare:workers';
import {accountCanAdminCatering} from '../../../../lib/account-roles';
import {currentUser,hasRole} from '../../../../lib/auth';
import {hasPaymentTracking,managesDossier,type PortalState} from '../../../../lib/portal';
import {GET as paymentSnapshot} from '../payments/route';
import {outstandingPayments} from '../../../../lib/payment-expected-calendar';
import {managementCalendarIcs,appointmentTypes,compareAppointments,initialAppointments,normalizeAppointments,type AppointmentRow,type ManagementCalendar} from '../../../../lib/dossier-appointments';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie, Authorization','Referrer-Policy':'no-referrer'};
const send=(data:unknown,status=200)=>Response.json(data,{status,headers});
const noAccess=()=>send({error:'Rendez-vous réservés aux responsables du dossier.'},403);
const unavailable=()=>send({error:'Planning des rendez-vous temporairement indisponible.'},503);
const conflict=()=>send({error:'Le dossier ou ses rendez-vous ont changé. Recharge avant de continuer.'},409);
async function actor(req:Request){
 if(req.headers.has('authorization'))return null;
 const user=await currentUser(req);
 if(!user)return null;
 const siteAdmin=accountCanAdminCatering(user.username,user.roles),leader=hasRole(user,'Leader expérience');
 return siteAdmin||leader?{key:user.id,label:user.displayName,staff:true,admin:siteAdmin,siteAdmin,leader}:null;
}
type RecordRow={dossier_id:string;version:number;updated_at:string;payload:string};
async function ensureTable(){
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS dossier_appointments (dossier_id TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL, updated_at TEXT NOT NULL, payload TEXT NOT NULL)').run();
}
async function dossierAccess(req:Request,id:string){
 const user=await actor(req);
 if(!user||!/^[a-zA-Z0-9._:-]{1,128}$/.test(id))return null;
 const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number;payload:string}>();
 if(!row)return null;
 const state=JSON.parse(row.payload) as PortalState, dossier=state.catering?.find(d=>d.id===id);
 return dossier&&hasPaymentTracking(state,dossier)&&managesDossier(user,dossier)?{revision:row.revision}:null;
}
function fetchRecord(id:string,revision:number){
 return env.DB.prepare('SELECT p.version,p.updated_at,p.payload FROM demo_state s LEFT JOIN dossier_appointments p ON p.dossier_id=? WHERE s.id=1 AND s.revision=?')
  .bind(id,revision).first<{version:number|null;updated_at:string|null;payload:string|null}>();
}
async function overview(req:Request,format:string|null){
 if(!(await actor(req))?.siteAdmin)return noAccess();
 await ensureTable();
 const paymentRequest=new Request(new URL('/api/traiteur/payments?vue=ensemble',req.url),{headers:req.headers});
 const [paymentResponse,[stateResult,records]]=await Promise.all([paymentSnapshot(paymentRequest),env.DB.batch<RecordRow>([
  env.DB.prepare('SELECT payload FROM demo_state WHERE id=1'),env.DB.prepare('SELECT dossier_id,version,updated_at,payload FROM dossier_appointments'),
 ])]);
 if(!stateResult.results[0]||!paymentResponse.ok)return unavailable();
 const {today,rows:paymentRows}=await paymentResponse.json() as {today:string;rows:Parameters<typeof outstandingPayments>[0]};
 if(!Array.isArray(paymentRows))return unavailable();
 const expected=outstandingPayments(paymentRows);
 const state=JSON.parse(stateResult.results[0].payload) as PortalState;
 const dossiers=new Map((state.catering??[]).filter(d=>hasPaymentTracking(state,d)).map(d=>[d.id,d]));
 const rows:AppointmentRow[]=records.results.flatMap(record=>{
  const dossier=dossiers.get(record.dossier_id);
  if(!dossier)return [];
  const dates=normalizeAppointments(JSON.parse(record.payload));
  if(!dates)throw Error('Rendez-vous illisibles.');
  const title=dossier.displayTitle||dossier.title||dossier.planningSource?.title||dossier.names.filter(Boolean).join(' & ')||'Prestation';
  return appointmentTypes.flatMap(kind=>dates[kind.id].date?[{...dates[kind.id],kind:kind.id,dossierId:dossier.id,title,version:record.version,updatedAt:record.updated_at}]:[]);
 }).sort(compareAppointments);
 const management:ManagementCalendar={today,appointments:rows,payments:expected.dated,undatedPayments:expected.undated.length,missingQuotes:expected.missingQuotes};
 if(format==='ics')return new Response(managementCalendarIcs(management,new URL(req.url).origin),{headers:{...headers,'Content-Type':'text/calendar; charset=utf-8','Content-Disposition':'attachment; filename="Le-Cercle-Calendrier-Gestion-Prive.ics"','X-Robots-Tag':'noindex, nofollow'}});
 return send(management);
}
export async function GET(req:Request){
 try{
  const args=new URL(req.url).searchParams,id=args.get('dossier');
  if(id===null)return args.get('vue')==='planning'?await overview(req,args.get('format')):noAccess();
  if(args.has('vue')||args.has('format'))return noAccess();
  const access=await dossierAccess(req,id);if(!access)return noAccess();
  await ensureTable();
  const row=await fetchRecord(id,access.revision);if(!row)return conflict();
  return send({version:row.version??0,appointments:row.payload?JSON.parse(row.payload):initialAppointments()});
 }catch{return unavailable()}
}
export async function POST(req:Request){
 try{
  const url=new URL(req.url),id=url.searchParams.get('dossier');
  if(!id||req.headers.get('origin')!==url.origin||url.searchParams.has('vue')||url.searchParams.has('format'))return noAccess();
  const access=await dossierAccess(req,id);if(!access)return noAccess();
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return send({error:'Format non autorisé.'},415);
  const reader=req.body?.getReader();
  if(!reader)return send({error:'Requête invalide.'},400);
  const bytes=new Uint8Array(512);let offset=0;
  while(true){
   const {done,value}=await reader.read();if(done)break;
   if(offset+value.length>bytes.length){await reader.cancel();return send({error:'Requête trop longue.'},413)}
   bytes.set(value,offset);offset+=value.length;
  }
  let body:unknown;
  try{body=JSON.parse(new TextDecoder().decode(bytes.subarray(0,offset)))}catch{return send({error:'Requête invalide.'},400)}
  if(!body||typeof body!=='object'||Array.isArray(body))return send({error:'Requête invalide.'},400);
  const {version,appointments:raw,...extra}=body as Record<string,unknown>;
  const appointments=normalizeAppointments(raw);
  if(typeof version!=='number'||!Number.isSafeInteger(version)||version<0||!appointments||Object.keys(extra).length)return send({error:'Date ou heure de rendez-vous invalide.'},400);
  await ensureTable();
  const old=await fetchRecord(id,access.revision);
  if(!old||(old.version??0)!==version)return conflict();
  const payload=JSON.stringify(appointments);
  if(payload===old.payload||(!old.payload&&appointmentTypes.every(kind=>!appointments[kind.id].date)))return send({version,appointments});
  const now=new Date().toISOString();
  const result=version===0
   ?await env.DB.prepare('INSERT OR IGNORE INTO dossier_appointments(dossier_id,version,updated_at,payload) SELECT ?,1,?,? WHERE EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)')
      .bind(id,now,payload,access.revision).run()
   :await env.DB.prepare('UPDATE dossier_appointments SET version=version+1,updated_at=?,payload=? WHERE dossier_id=? AND version=? AND EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)')
      .bind(now,payload,id,version,access.revision).run();
  if(!result.meta.changes)return conflict();
  return send({version:version+1,appointments});
 }catch{return unavailable()}
}
