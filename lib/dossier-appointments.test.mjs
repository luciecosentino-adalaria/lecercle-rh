import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {DatabaseSync} from 'node:sqlite';

const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const moduleURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const ts=s=>moduleURL(stripTypeScriptTypes(s,{mode:'transform'}));
const domainURL=ts(source('lib/dossier-appointments.ts'));
const paymentsURL=ts(source('lib/dossier-payments.ts'));
const expectedURL=ts(source('lib/payment-expected-calendar.ts').replace("'./dossier-payments'",JSON.stringify(paymentsURL)));
const {normalizeAppointments,initialAppointments,managementCalendarIcs}=await import(domainURL);
const entries={roadbook:{date:'2027-03-26',time:'14:30'},culinary:{date:'2027-04-04',time:''}};
const baseRow={dossierId:'wedding:1',title:'Élodie; et, Marc\nATTENDEE:abc',version:7,updatedAt:'2026-12-25T18:00:00Z'};

test('appointment values are validated independently, including untimed and absent dates',()=>{
 assert.deepEqual(normalizeAppointments(entries),entries);
 assert.deepEqual(normalizeAppointments(initialAppointments()),initialAppointments());
 assert.equal(normalizeAppointments({...entries,roadbook:{date:'',time:'08:30'}}),null);
 assert.equal(normalizeAppointments({...entries,roadbook:{date:'2027-02-29',time:''}}),null);
 assert.equal(normalizeAppointments({...entries,culinary:{date:'2027-04-04',time:'24:00'}}),null);
 assert.equal(normalizeAppointments({...entries,privateEmail:'test@example.net'}),null);
});

test('one date-only/Paris-time calendar for both kinds, stable UIDs, escaped titles, private payment info',()=>{
 const fixture={
  appointments:[{...baseRow,...entries.roadbook,kind:'roadbook'},{...baseRow,...entries.culinary,kind:'culinary'}],
  payments:[{date:'2027-04-04',dossierId:'wedding:pay-001',title:'Nom sensible € 17',id:'j30',label:'Solde · J−30',amountCents:191987}],
 };
 const ics=managementCalendarIcs(fixture,'https://staff.example',new Date('2026-12-25T19:00:00Z'));
 assert.equal((ics.match(/BEGIN:VCALENDAR/g)||[]).length,1);
 assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,3);
 assert.match(ics,/DTSTART;TZID=Europe\/Paris:20270326T143000/);
 assert.equal((ics.match(/DTSTART;VALUE=DATE:20270404/g)||[]).length,2);
 assert.match(ics,/TZID:Europe\/Paris/);
 assert.match(ics,/SEQUENCE:7\r\n/);
 assert.match(ics,/UID:paiement-wedding%3Apay-001-j30@lecercle-project.com/);
 assert.match(ics,/UID:rdv-roadbook-wedding%3A1@lecercle-project.com/);
 assert.match(ics,/UID:rdv-culinary-wedding%3A1@lecercle-project.com/);
 assert.ok(ics.includes('Élodie\\; et\\, Marc\\nATTENDEE:abc'));
 assert.doesNotMatch(ics,/^ATTENDEE:|^ORGANIZER:|Nom sensible|191987/m);
 assert.match(ics.replace(/\r\n /g,''),/https:\/\/staff.example\/geoffroy\?paiements=attendus&dossierPaiement=wedding%3Apay-001/);
 assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
 const revised=managementCalendarIcs({...fixture,appointments:[{...fixture.appointments[0],...entries.culinary,version:8}]},'https://staff.example');
 assert.match(revised,/UID:rdv-roadbook-wedding%3A1@lecercle-project.com/);
 assert.match(revised,/SEQUENCE:8\r\n/);
});

test('real appointment endpoint protects dossier writes and mixed overview/export, preserving the old generic appointment',async()=>{
 const sql=new DatabaseSync(':memory:');
 const state={events:[],catering:[
  {id:'wedding:1',names:['A','B'],occasion:'Mariage',status:'draft',ownerId:'leader',values:{council:'2027-02-01'}},
  {id:'archived',status:'archived',values:{}},
  {id:'tasting',occasion:'Dégustation',status:'draft',values:{}},
 ]};
 const serialized=JSON.stringify(state);
 sql.exec('CREATE TABLE demo_state (id INTEGER PRIMARY KEY,revision INTEGER,payload TEXT)');
 sql.prepare('INSERT INTO demo_state VALUES (1,1,?)').run(serialized);
 globalThis.__appointmentTestDB={
  prepare(source){const statement=sql.prepare(source);const q=params=>({all:async()=>({results:statement.all(...params)}),first:async()=>statement.get(...params),run:async()=>({meta:{changes:statement.run(...params).changes}}),bind:(...next)=>q(next)});return q([])},
  batch:async queries=>Promise.all(queries.map(q=>q.all())),
 };
 const actualPortal=source('lib/portal.ts');
 const eligible=actualPortal.slice(actualPortal.indexOf('export function hasPaymentTracking'),actualPortal.indexOf('function laboPrepCandidates'));
 const manages=actualPortal.split('\n').find(line=>line.startsWith('export const managesDossier='));
 const portalURL=ts('const fold=(s:string)=>s.toLowerCase();const isTasting=(d:any)=>d.occasion==="Dégustation";const birthdayDossier=()=>false;'+eligible+manages);
 const accountRolesURL=ts(source('lib/account-roles.ts'));
 const authURL=moduleURL('export const currentUser=req=>{const role=req.headers.get("x-test-role");const id=req.headers.get("x-test-id")||"leader";return role?{id,username:role==="Responsable"?"geoffroy":id,displayName:id,roles:[role]}:null};export const hasRole=(u,r)=>u.roles.includes(r);');
 const fixtures=[
  {id:'wedding:1',title:'Nom de dossier protégé',signed:true,quoteCents:10000,cells:[{id:'j60',forecastDue:'2027-03-15',amountCents:4000,received:false},{id:'j30',forecastDue:'2027-04-15',amountCents:3000,received:true},{id:'signature',amountCents:3000,received:false}]},
  {id:'unsigned',title:'Contrat non signé',signed:false,quoteCents:10000,cells:[{id:'j60',forecastDue:'2027-03-18',amountCents:4000}]},
 ];
 const paymentRoute=moduleURL('export const GET=()=>Response.json('+JSON.stringify({today:'2026-12-25',rows:fixtures})+')');
 const route=source('app/api/traiteur/rendez-vous/route.ts')
  .replace("'cloudflare:workers'",JSON.stringify(moduleURL('export const env={DB:globalThis.__appointmentTestDB}')))
  .replace("'../../../../lib/account-roles'",JSON.stringify(accountRolesURL))
  .replace("'../../../../lib/auth'",JSON.stringify(authURL))
  .replace("'../../../../lib/portal'",JSON.stringify(portalURL))
  .replace("'../payments/route'",JSON.stringify(paymentRoute))
  .replace("'../../../../lib/payment-expected-calendar'",JSON.stringify(expectedURL))
  .replace("'../../../../lib/dossier-appointments'",JSON.stringify(domainURL));
 const {GET,POST}=await import(ts(route));
 const url='https://staff.example/api/traiteur/rendez-vous';
 const options=(role='Responsable',extra={})=>({headers:{'x-test-role':role,...extra}});
 const get=(query='dossier=wedding%3A1',role,extra)=>GET(new Request(url+'?'+query,options(role,extra)));
 const post=(version,appointments,role='Responsable',extra={})=>POST(new Request(url+'?dossier=wedding%3A1',{method:'POST',headers:{...options(role,extra).headers,origin:extra.origin||'https://staff.example','content-type':'application/json'},body:JSON.stringify({version,appointments})}));
 assert.equal((await get(undefined,'Responsable',{authorization:'Bearer client'})).status,403);
 assert.equal((await get(undefined,'Équipier')).status,403);
 assert.equal((await get(undefined,'Leader expérience',{'x-test-id':'not-assigned'})).status,403);
 assert.equal((await get('vue=planning&format=ics','Leader expérience')).status,403);
 assert.equal((await get('dossier=archived')).status,403);
 assert.equal((await get('dossier=tasting')).status,403);
 assert.deepEqual(await (await get()).json(),{version:0,appointments:initialAppointments()});
 assert.equal((await post(0,entries,'Responsable',{origin:'https://other.example'})).status,403);
 assert.equal((await post(0,entries,'Leader expérience')).status,200);
 assert.equal((await post(0,initialAppointments())).status,409);
 assert.deepEqual(await (await get()).json(),{version:1,appointments:entries});
 const combined=await (await get('vue=planning')).json();
 assert.equal(combined.appointments.length,2);
 assert.deepEqual(combined.payments.map(row=>[row.id,row.amountCents]),[['j60',4000]]);
 assert.equal(combined.undatedPayments,1);
 const download=await get('vue=planning&format=ics');
 assert.match(download.headers.get('cache-control'),/no-store/);
 assert.match(download.headers.get('content-type'),/^text\/calendar/);
 assert.match(download.headers.get('content-disposition'),/Gestion-Prive\.ics/);
 assert.equal(((await download.text()).match(/BEGIN:VEVENT/g)||[]).length,3);
 assert.equal(sql.prepare('SELECT payload FROM demo_state').get().payload,serialized);
 assert.equal((await post(1,initialAppointments())).status,200);
 assert.deepEqual((await (await get('vue=planning')).json()).appointments,[]);
});
