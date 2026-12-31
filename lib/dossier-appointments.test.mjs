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
 const managementURL=ts(source('lib/management-calendar.ts').replace("'./portal'",JSON.stringify(portalURL)).replace("'./payment-expected-calendar'",JSON.stringify(expectedURL)).replace("'./dossier-appointments'",JSON.stringify(domainURL)));
 const route=source('app/api/traiteur/rendez-vous/route.ts').replace("'../../../../lib/management-calendar'",JSON.stringify(managementURL))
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

test('Le flux s’active uniquement en administration, reste en lecture seule et ne divulgue pas les dossiers',async()=>{
 const sql=new DatabaseSync(':memory:');
 const state={events:[],catering:[
  {id:'mariage-alpha-MARQUEUR',displayTitle:'Nom-secret-MARQUEUR',names:['Élodie','Jean-Baptiste'],occasion:'Mariage',status:'draft',signedAt:'2026-12-01',values:{date:'2027-05-22'}},
  {id:'tasting',occasion:'Dégustation',status:'draft',values:{}},
 ]};
 const id=state.catering[0].id;
 sql.exec(`CREATE TABLE demo_state (id INTEGER PRIMARY KEY,revision INTEGER,payload TEXT);
 CREATE TABLE users (id TEXT,username TEXT,display_name TEXT,roles TEXT,active INT);
 CREATE TABLE sessions (token TEXT,user_id TEXT,expires_at TEXT);
 INSERT INTO users VALUES ('u1','geoffroy','Admin','["Responsable"]',1),('u2','leader','Leader','["Leader expérience"]',1);
 INSERT INTO sessions VALUES ('admin-test','u1','2099-12-31'),('leader-test','u2','2099-12-31');`);
 sql.prepare('INSERT INTO demo_state VALUES (1,1,?)').run(JSON.stringify(state));
 const statements=[];
 globalThis.__subscriptionTestDB={
  prepare(source){statements.push(source);const statement=sql.prepare(source);const q=params=>({all:async()=>({results:statement.all(...params)}),first:async()=>statement.get(...params),run:async()=>({meta:{changes:statement.run(...params).changes}}),bind:(...next)=>q(next)});return q([])},
  batch:async queries=>Promise.all(queries.map(q=>q.all())),
 };
 const actualPortal=source('lib/portal.ts');
 const eligible=actualPortal.slice(actualPortal.indexOf('export function hasPaymentTracking'),actualPortal.indexOf('function laboPrepCandidates'));
 const portalURL=ts('const fold=(s:string)=>s.toLowerCase();const isTasting=(d:any)=>d.occasion==="Dégustation";const birthdayDossier=()=>false;'+eligible);
 const dbURL=moduleURL('export const env={DB:globalThis.__subscriptionTestDB}');
 const accountRolesURL=ts(source('lib/account-roles.ts'));
 const authURL=ts(source('lib/auth.ts').replace("'cloudflare:workers'",JSON.stringify(dbURL)).replace("'./account-roles'",JSON.stringify(accountRolesURL)));
 const managementURL=ts(source('lib/management-calendar.ts').replace("'./portal'",JSON.stringify(portalURL)).replace("'./payment-expected-calendar'",JSON.stringify(expectedURL)).replace("'./dossier-appointments'",JSON.stringify(domainURL)));
 const snapshotURL=ts(source('lib/payment-snapshot.ts').replace("'./portal'",JSON.stringify(portalURL)).replace("'./dossier-payments'",JSON.stringify(paymentsURL)));
 const helperURL=ts(source('lib/management-feed.ts'));
 const deps={'cloudflare:workers':dbURL,'account-roles':ts(source('lib/account-roles.ts')),auth:authURL,'management-feed':helperURL,'management-calendar':managementURL,'dossier-appointments':domainURL,'payment-snapshot':snapshotURL};
 const endpoint=async(path)=>import(ts(source(path).replace(/'(cloudflare:workers|(?:\.\.\/)+lib\/[a-z-]+)'/g,(_match,value)=>JSON.stringify(deps[value.split('/').at(-1)]||''))));
 const admin=await endpoint('app/api/traiteur/calendrier-abonnement/route.ts');
 const feed=await endpoint('app/api/traiteur/calendrier-abonnement/flux/route.ts');
 const origin='https://staff.example',path=origin+'/api/traiteur/calendrier-abonnement';
 const request=(session='admin-test')=>new Request(path,{headers:{cookie:'session='+session}});
 const mutation=(action,session='admin-test',originHeader=origin,mode='')=>admin.POST(new Request(path+'?action='+action+mode,{method:'POST',headers:{cookie:'session='+session,origin:originHeader}}));
 assert.equal((await admin.GET(request('leurre'))).status,403);
 assert.equal((await mutation('activer','leader-test')).status,403);
 assert.equal((await mutation('activer','admin-test','https://foreign.example')).status,403);
 assert.deepEqual(await (await admin.GET(request())).json(),{active:false});
 assert.equal((await feed.GET(new Request(path+'/flux?cle='+'a'.repeat(64)))).status,404);
 assert.equal(sql.prepare("SELECT name FROM sqlite_master WHERE name='management_calendar_subscription'").get(),undefined);
 const activation=await (await mutation('activer')).json();
 assert.equal(activation.active,true);
 const key=new URL(activation.url).searchParams.get('cle');
 assert.match(key,/^[a-f0-9]{64}$/);
 assert.notEqual(sql.prepare('SELECT token_hash FROM management_calendar_subscription').get().token_hash,key);
 assert.deepEqual(await (await admin.GET(request())).json(),{active:true});
 assert.equal((await mutation('activer')).status,409);
 sql.prepare('INSERT INTO dossier_appointments VALUES (?,?,?,?)').run(id,1,'2026-12-25T18:00:00Z',JSON.stringify(entries));
 sql.prepare('INSERT INTO dossier_payments VALUES (?,?,?)').run(id,1,JSON.stringify({quoteCents:987654,signatureDate:'2026-12-01',received:{signature:{}}}));
 statements.length=0;
 const response=await feed.GET(new Request(activation.url));
 assert.equal(response.status,200);
 assert.match(response.headers.get('cache-control'),/no-store/);
 assert.match(response.headers.get('content-type'),/^text\/calendar/);
 assert.ok(statements.length>0&&statements.every(s=>s.startsWith('SELECT')));
 const output=await response.text();
 assert.match(output,/SUMMARY:RDV Roadbook\r\n/);
 assert.match(output,/DTSTART;TZID=Europe\/Paris:20270326T143000/);
 assert.match(output,/DTSTART;VALUE=DATE:20270323/);
 assert.match(output,/SUMMARY:Paiement attendu : Solde/);
 assert.doesNotMatch(output,/MARQUEUR|987654|296296|DESCRIPTION|https:|signature|Élodie|Jean-Baptiste/i);
 sql.prepare('UPDATE dossier_appointments SET version=2,payload=? WHERE dossier_id=?').run(JSON.stringify({...entries,roadbook:{date:'2027-03-27',time:''}}),id);
 const changed=await (await feed.GET(new Request(activation.url))).text();
 assert.match(changed,/DTSTART;VALUE=DATE:20270327/);
 assert.deepEqual(output.replace(/\r\n /g,'').match(/^UID:.+$/gm),changed.replace(/\r\n /g,'').match(/^UID:.+$/gm));
 const next=await (await mutation('renouveler')).json();
 assert.notEqual(next.url,activation.url);
 assert.equal((await feed.GET(new Request(activation.url))).status,404);
 assert.equal((await feed.GET(new Request(next.url))).status,200);
 const legacy=new URL(next.url);
 legacy.searchParams.set('mode','detaille');
 assert.doesNotMatch(await (await feed.GET(new Request(legacy))).text(),/Élodie|TTC/);
 assert.equal((await mutation('renouveler','leader-test',origin,'&mode=detaille')).status,403);
 assert.equal((await mutation('renouveler','admin-test',origin,'&mode=foo')).status,400);
 const details=await (await mutation('renouveler','admin-test',origin,'&mode=detaille')).json();
 assert.equal(details.mode,'detaille');
 assert.deepEqual(await (await admin.GET(request())).json(),{active:true,mode:'detaille'});
 const detailed=new URL(details.url);
 const detailKey=detailed.searchParams.get('cle');
 assert.match(detailKey,/^detail-[a-f0-9]{64}$/);
 assert.equal((await feed.GET(new Request(next.url))).status,404);
 const expanded=(await (await feed.GET(new Request(detailed))).text()).replace(/\r\n /g,'');
 assert.match(expanded,/SUMMARY:RDV Roadbook · Élodie et Jean-Baptiste\r\n/);
 assert.match(expanded,/SUMMARY:Paiement attendu : 2e acompte · J−60 · Élodie et Jean-Baptiste · 3\s950\\,62\s€ TTC/);
 assert.match(expanded,/SUMMARY:Paiement attendu : Solde · J−30 · Élodie et Jean-Baptiste · 2\s962\\,96\s€ TTC/);
 assert.doesNotMatch(expanded,/MARQUEUR|DESCRIPTION|https:|987654/);
 detailed.searchParams.set('cle',detailKey.replace(/^detail-/,''));
 assert.equal((await feed.GET(new Request(detailed))).status,404);
 assert.deepEqual(await (await mutation('revoquer')).json(),{active:false});
 assert.equal((await feed.GET(new Request(details.url))).status,404);
 sql.close();
});

test('Prénoms du flux détaillé : seulement les champs explicites, jamais de noms déduits',async()=>{
 const {managementFirstNames}=await import(ts(source('lib/management-feed.ts')));
 const base={occasion:'Mariage',names:['Élodie','Jean-Baptiste']};
 assert.equal(managementFirstNames(base),'Élodie et Jean-Baptiste');
 assert.equal(managementFirstNames({...base,occasion:'Événement'}),'');
 assert.equal(managementFirstNames({...base,names:['Élodie Dupont','Jean-Baptiste']}),'');
 assert.equal(managementFirstNames({...base,planningSource:{title:'Mariage · Nom sensible et autre'}}),'');
 assert.equal(managementFirstNames({...base,planningSource:{},events:[{text:'Prénoms du dossier renseignés'}]}),'Élodie et Jean-Baptiste');
 assert.equal(managementFirstNames({...base,planningSource:{},events:[{text:'Prénoms du dossier renseignés'}],occasion:'Anniversaire'}),'');
});
