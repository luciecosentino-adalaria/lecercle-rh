import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {DatabaseSync} from 'node:sqlite';

const source=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const moduleURL=(s)=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const ts=(s)=>moduleURL(stripTypeScriptTypes(s,{mode:'transform'}));
const domainURL=ts(source('lib/dossier-payments.ts'));
const {changePayment,paymentSchedule,dateParis,validPaymentDate}=await import(domainURL);
test('three percentages, calendar subtraction, real signature and late signing',()=>{
 const empty={received:{}};
 const today='2028-04-04';
 assert.deepEqual(paymentSchedule(empty,'2028-04-30',today).map(x=>[x.share,x.due,x.status]),[[30,undefined,'À vérifier'],[40,'2028-03-01','À vérifier'],[30,'2028-03-31','À vérifier']]);
 const confirmed=changePayment(empty,{type:'signature',date:'2028-03-22'},today,true);
 const late=paymentSchedule(confirmed,'2028-04-30',today);
 assert.deepEqual(late.map(x=>[x.due,x.beforeSignature,x.status]),[['2028-03-22',false,'En retard'],['2028-03-01',true,'À vérifier'],['2028-03-31',false,'En retard']]);
 assert.equal(paymentSchedule(confirmed,'2028-04-30','2028-03-31')[2].status,'À échéance aujourd’hui');
 assert.equal(dateParis(new Date('2027-03-27T23:30:00Z')),'2027-03-28');
 assert.equal(validPaymentDate('2027-02-29'),false);
});
test('receive with or without real date, revoke, no financial data entered',()=>{
 const empty={received:{}}, today='2028-04-04';
 assert.equal(changePayment(empty,{type:'signature',date:'2028-04-01'},today,false),null);
 assert.equal(changePayment(empty,{type:'receive',id:'j60',date:'2028-04-05'},today,true),null);
 assert.equal(changePayment(empty,{type:'receive',id:'j60',date:'',iban:'secret'},today,true),null);
 const paid=changePayment(empty,{type:'receive',id:'j60',date:''},today,true);
 assert.deepEqual(paid,{received:{j60:{}}});
 assert.equal(paymentSchedule(paid,'2028-04-30',today)[1].status,'Reçu');
 assert.deepEqual(changePayment(paid,{type:'revoke',id:'j60'},today,true),empty);
});
test('real route keeps data private and rejects stale writes',async()=>{
 const sql=new DatabaseSync(':memory:');
 const state={events:[],catering:[
  {id:'eligible',status:'draft',signedAt:'2026-03-01T10:00:00Z',values:{date:'2028-04-30'}},
  {id:'tasting',occasion:'Dégustation',status:'draft',values:{}},
  {id:'workshop',occasion:'Atelier',status:'draft',values:{}},
  {id:'archived',status:'archived',values:{}}
 ]};
 sql.exec('CREATE TABLE demo_state (id INTEGER PRIMARY KEY,revision INTEGER,payload TEXT)');
 const serialized=JSON.stringify(state);sql.prepare('INSERT INTO demo_state VALUES (1,1,?)').run(serialized);
 globalThis.__paymentsTestDB={prepare(s){const stmt=sql.prepare(s);const b=(params)=>({first:async()=>stmt.get(...params),run:async()=>({meta:{changes:stmt.run(...params).changes}}),bind:(...next)=>b(next)});return b([])}};
 const a=source('lib/portal.ts');
 const eligible=a.slice(a.indexOf('export function hasPaymentTracking'),a.indexOf('function laboPrepCandidates'));
 const routes=source('app/api/traiteur/payments/route.ts').replace("'cloudflare:workers'",JSON.stringify(moduleURL('export const env={DB:globalThis.__paymentsTestDB}')))
  .replace("'../../../../lib/account-roles'",JSON.stringify(moduleURL('export const accountCanAdminCatering=(_,roles)=>roles.includes("Responsable")')))
  .replace("'../../../../lib/auth'",JSON.stringify(moduleURL('export const currentUser=req=>{const role=req.headers.get("x-test-role");return role?{username:"test",roles:[role]}:null}')))
  .replace("'../../../../lib/portal'",JSON.stringify(ts('const fold=(s:string)=>s.toLowerCase();const isTasting=(d:any)=>d.occasion==="Dégustation";const birthdayDossier=()=>false;'+eligible)))
  .replace("'../../../../lib/dossier-payments'",JSON.stringify(domainURL));
 const {GET,POST}=await import(ts(routes));
 const get=(id='eligible',extra={})=>GET(new Request('https://staff.example/api/traiteur/payments?dossier='+id,{headers:{'x-test-role':'Responsable',...extra}}));
 const post=(version,action,extra={})=>POST(new Request('https://staff.example/api/traiteur/payments?dossier=eligible',{method:'POST',headers:{'x-test-role':'Responsable',origin:'https://staff.example','content-type':'application/json',...extra},body:JSON.stringify({version,action})}));
 assert.equal((await get('eligible',{'x-test-role':'Leader expérience'})).status,403);
 assert.equal((await get('eligible',{authorization:'Bearer client-link'})).status,403);
 for(const id of ['tasting','workshop','archived','missing'])assert.equal((await get(id)).status,403);
 const r=await get();assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);
 assert.equal((await r.json()).payments.signatureDate,undefined);
 assert.equal((await post(0,{type:'receive',id:'j60',date:''},{origin:'https://other.example'})).status,403);
 assert.equal((await post(0,{type:'receive',id:'j60',date:''})).status,200);
 assert.equal((await post(0,{type:'receive',id:'j30',date:''})).status,409);
 assert.deepEqual((await (await get()).json()).payments.received,{j60:{}});
 assert.equal((await post(1,{type:'revoke',id:'j60'})).status,200);
 assert.deepEqual((await (await get()).json()).payments.received,{});
 assert.equal(sql.prepare('SELECT payload FROM demo_state').get().payload,serialized);
});
