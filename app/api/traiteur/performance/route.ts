import {env} from 'cloudflare:workers';
import {adminJson,bookAdminAccess} from '../../../../lib/book-admin-access';
import {bookPerformanceRows,normalizeTransport,type TransportRow} from '../../../../lib/book-performance';
import {ensureVenues,venueFromRow,type VenueRow} from '../../../../lib/reception-venues-server';
import {type PortalState} from '../../../../lib/portal';
async function snapshot(){
 await ensureVenues();
 await env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS dossier_payments (dossier_id TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL, payload TEXT NOT NULL)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS dossier_transport (dossier_id TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)))'),
 ]);
 const [s,p,v,l,t]=await env.DB.batch([
  env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1'),
  env.DB.prepare('SELECT dossier_id,version,payload FROM dossier_payments'),
  env.DB.prepare('SELECT id,name,revision,details FROM reception_venues'),
  env.DB.prepare('SELECT dossier_id,venue_id FROM reception_venue_dossiers'),
  env.DB.prepare('SELECT dossier_id,version,payload FROM dossier_transport'),
 ]);
 const row=s.results[0] as {revision:number;payload:string}|undefined;
 if(!row)throw Error('Données indisponibles.');
 const venues=(v.results as unknown as VenueRow[]).map(venueFromRow).map(({id,name,address})=>({id,name,address}));
 const links=Object.fromEntries((l.results as {dossier_id:string;venue_id:string}[]).map(x=>[x.dossier_id,x.venue_id]));
 return {revision:row.revision,rows:bookPerformanceRows(JSON.parse(row.payload) as PortalState,p.results as {payload:string;dossier_id:string;version:number}[],venues,links,t.results as TransportRow[])};
}
export async function GET(req:Request){
 if(!await bookAdminAccess(req))return adminJson({error:'Accès réservé à l’administration Traiteur.'},403);
 try{return adminJson((await snapshot()).rows)}catch{return adminJson({error:'Performance temporairement indisponible.'},503)}
}
export async function POST(req:Request){
 if(!await bookAdminAccess(req,true))return adminJson({error:'Accès réservé à l’administration Traiteur.'},403);
 try{
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return adminJson({error:'Format invalide.'},415);
  if(Number(req.headers.get('content-length'))>4096)return adminJson({error:'Saisie trop longue.'},413);
  const raw=await req.text();if(raw.length>4096)return adminJson({error:'Saisie trop longue.'},413);
  const {id,version,transport}=JSON.parse(raw);
  const {revision,rows}=await snapshot(),row=rows.find(r=>r.id===id);
  if(!row||row.version!==version)return adminJson({error:'Le dossier a changé, rechargez la page.'},409);
  const result=normalizeTransport(transport,row.destination),payload=JSON.stringify(result);
  const updated=version===0?
   await env.DB.prepare('INSERT OR IGNORE INTO dossier_transport(dossier_id,version,payload) SELECT ?,1,? WHERE EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)').bind(id,payload,revision).run():
   await env.DB.prepare('UPDATE dossier_transport SET version=version+1,payload=? WHERE dossier_id=? AND version=? AND EXISTS(SELECT 1 FROM demo_state WHERE id=1 AND revision=?)').bind(payload,id,version,revision).run();
  if(!updated.meta.changes)return adminJson({error:'Le dossier a changé, rechargez la page.'},409);
  return adminJson((await snapshot()).rows);
 }catch(e){return adminJson({error:e instanceof Error?e.message:'Saisie invalide.'},400)}
}
