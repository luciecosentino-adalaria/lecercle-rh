import {env} from 'cloudflare:workers';
import {accountCanAdminCatering} from '../../../../lib/account-roles';
import {currentUser} from '../../../../lib/auth';
import {hasPaymentTracking,type PortalState} from '../../../../lib/portal';
import {changePayment,dateParis,paymentOverviewCells,paymentQuoteLocks,type PaymentState} from '../../../../lib/dossier-payments';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const respond=(body:unknown,status=200)=>Response.json(body,{status,headers});
const noAccess=()=>respond({error:'Suivi des paiements réservé à l’administration traiteur.'},403);
const unavailable=()=>respond({error:'Suivi des paiements temporairement indisponible.'},503);
const conflict=()=>respond({error:'Le dossier ou les paiements ont changé. Recharge avant de continuer.'},409);
async function authorized(req:Request){
 if(req.headers.has('authorization'))return null;
 const user=await currentUser(req);
 return !!user&&accountCanAdminCatering(user.username,user.roles);
}
function paymentEventDate(state:PortalState,dossier:NonNullable<PortalState['catering']>[number]){
 const linked=state.events.find(e=>e.id===(dossier.eventId||dossier.linkedEventId));
 return linked?.date||dossier.values.date||dossier.planningSource?.dates[0]||'';
}
async function access(req:Request){
 if(!await authorized(req))return null;
 const id=new URL(req.url).searchParams.get('dossier');
 if(!id||!/^[a-zA-Z0-9._:-]{1,128}$/.test(id))return null;
 const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number;payload:string}>();
 if(!row)return null;
 const state=JSON.parse(row.payload) as PortalState, dossier=state.catering?.find(d=>d.id===id);
 if(!dossier||!hasPaymentTracking(state,dossier))return null;
 return {id,revision:row.revision,eventDate:paymentEventDate(state,dossier),hasSignature:!!dossier.signedAt};
}
async function ensureTable(){
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS dossier_payments (dossier_id TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL, payload TEXT NOT NULL)').run();
}
async function fetchRow(id:string,revision:number){
 return await env.DB.prepare('SELECT p.version,p.payload FROM demo_state s LEFT JOIN dossier_payments p ON p.dossier_id=? WHERE s.id=1 AND s.revision=?')
  .bind(id,revision).first<{version:number|null;payload:string|null}>();
}
async function overview(req:Request){
 if(!await authorized(req))return noAccess();
 await ensureTable();
 // D1 batch reads one consistent snapshot; no per-dossier client requests.
 const [stateResult,paymentsResult]=await env.DB.batch<{payload:string;dossier_id?:string;version?:number}>([
  env.DB.prepare('SELECT payload FROM demo_state WHERE id=1'),
  env.DB.prepare('SELECT dossier_id,version,payload FROM dossier_payments'),
 ]);
 const snapshot=stateResult.results[0];if(!snapshot)return unavailable();
 const state=JSON.parse(snapshot.payload) as PortalState;
 const payments=new Map(paymentsResult.results.map(r=>[r.dossier_id,r]));
 const today=dateParis();
 const rows=(state.catering??[]).filter(d=>hasPaymentTracking(state,d)).map(d=>{
  const eventDate=paymentEventDate(state,d);
  const raw=payments.get(d.id);
  const value:PaymentState=raw?JSON.parse(raw.payload):{received:{}};
  const cells=paymentOverviewCells(value,eventDate,today,!!d.signedAt);
  return {id:d.id,version:raw?.version??0,title:d.displayTitle||d.title||d.planningSource?.title||d.names.filter(Boolean).join(' & ')||'Prestation',eventDate,signed:!!d.signedAt,quoteCents:value.quoteCents,finalQuoteCents:value.finalQuoteCents,quoteLocked:paymentQuoteLocks(value).estimate,cells};
 });
 return respond({today,rows});
}
export async function GET(req:Request){
 try{
  if(new URL(req.url).searchParams.get('vue')==='ensemble')return await overview(req);
  const x=await access(req);if(!x)return noAccess();
  await ensureTable();
  const row=await fetchRow(x.id,x.revision);if(!row)return conflict();
  return respond({version:row.version??0,payments:row.payload?JSON.parse(row.payload):{received:{}},eventDate:x.eventDate,hasSignature:x.hasSignature,today:dateParis()});
 }catch{return unavailable()}
}
export async function POST(req:Request){
 try{
  if(req.headers.get('origin')!==new URL(req.url).origin)return noAccess();
  const x=await access(req);if(!x)return noAccess();
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return respond({error:'Format non autorisé.'},415);
  const bodyReader=req.body?.getReader();
  if(!bodyReader)return respond({error:'Action invalide.'},400);
  const chunks:Uint8Array[]=[];let size=0;
  while(true){
   const {done,value}=await bodyReader.read();if(done)break;
   size+=value.length;if(size>512){await bodyReader.cancel();return respond({error:'Action trop longue.'},413)}
   chunks.push(value);
  }
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
  let body:unknown;
  try{body=JSON.parse(new TextDecoder().decode(bytes))}catch{return respond({error:'Action invalide.'},400)}
  if(!body||typeof body!=='object'||Array.isArray(body))return respond({error:'Action invalide.'},400);
  const {version,action,...extra}=body as Record<string,unknown>;
  if(typeof version!=='number'||!Number.isSafeInteger(version)||version<0||Object.keys(extra).length)return respond({error:'Action invalide.'},400);
  await ensureTable();
  const row=await fetchRow(x.id,x.revision);
  if(!row||(row.version??0)!==version)return conflict();
  const before:PaymentState=row.payload?JSON.parse(row.payload):{received:{}};
  const today=dateParis(),payments=changePayment(before,action,today,x.hasSignature);
  if(!payments&&action&&typeof action==='object'&&'type' in action){
   const locks=paymentQuoteLocks(before);
   if(action.type==='quote'&&locks.estimate)return respond({error:'Le devis initial est figé après un acompte reçu ou la saisie du total réel.'},400);
   if(action.type==='finalQuote'&&locks.final)return respond({error:'Renseigne le devis initial avant le total réel. Si le solde a déjà été marqué reçu, vérifie-le avant de corriger le total.'},400);
  }
  if(!payments)return respond({error:'Action invalide ou date ultérieure à aujourd’hui.'},400);
  const result=version===0
   ?await env.DB.prepare('INSERT OR IGNORE INTO dossier_payments(dossier_id,version,payload) SELECT ?,1,? WHERE EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)').bind(x.id,JSON.stringify(payments),x.revision).run()
   :await env.DB.prepare('UPDATE dossier_payments SET version=version+1,payload=? WHERE dossier_id=? AND version=? AND EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)').bind(JSON.stringify(payments),x.id,version,x.revision).run();
  if(!result.meta.changes)return conflict();
  return respond({version:version+1,payments,eventDate:x.eventDate,hasSignature:x.hasSignature,today});
 }catch{return unavailable()}
}
