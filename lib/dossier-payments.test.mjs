import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {DatabaseSync} from 'node:sqlite';

const source=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const moduleURL=(s)=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const ts=(s)=>moduleURL(stripTypeScriptTypes(s,{mode:'transform'}));
const domainURL=ts(source('lib/dossier-payments.ts'));
const {changePayment,paymentEventDate,paymentSchedule,dateParis,validPaymentDate,parseQuoteCents,paymentAmounts,paymentOverviewCells,paymentMonthlyForecast}=await import(domainURL);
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
test('one current event date drives calendar deadlines across Paris DST',()=>{
 const dossier={eventId:'confirmed',linkedEventId:'linked',values:{date:'2027-04-04'},planningSource:{dates:['2027-04-03']}};
 const events=[{id:'confirmed',date:'2027-04-30'},{id:'linked',date:'2027-05-01'}];
 const eventDate=paymentEventDate(events,dossier);
 assert.equal(eventDate,'2027-04-30');
 const stored={signatureDate:'2026-03-01',quoteCents:10000,finalQuoteCents:11200,received:{j60:{date:'2027-02-01'}}};
 assert.deepEqual(paymentSchedule(stored,eventDate,'2027-03-31',true).map(x=>x.due),['2026-03-01','2027-03-01','2027-03-31']);
 assert.deepEqual(paymentOverviewCells(stored,eventDate,'2027-03-31',true).map(x=>[x.due,x.amountCents,x.receivedDate]),[['2026-03-01',3000,undefined],['2027-03-01',4000,'2027-02-01'],['2027-03-31',4200,undefined]]);
 assert.equal(paymentEventDate(events.slice(1),dossier),'2027-05-01');
 assert.equal(paymentEventDate([],dossier),'');
 assert.equal(paymentEventDate([{id:'confirmed',date:'2027-02-29'}],dossier),'');
 assert.equal(paymentEventDate([],{values:dossier.values}),'2027-04-04');
 assert.equal(paymentEventDate([],{...dossier,eventId:undefined,linkedEventId:undefined,values:{}}),'');
 assert.deepEqual(paymentSchedule(stored,'','2027-03-31',true).map(x=>x.due),['2026-03-01',undefined,undefined]);
});
test('signed without first receipt is red immediately, even without the exact date',()=>{
 const today='2028-04-01',event='2028-08-01',empty={received:{}};
 const cells=(payments, signed)=>paymentOverviewCells(payments,event,today,signed);
 const signed=cells(empty,true);
 assert.equal(signed[0].tone,'red');
 assert.equal(signed[0].forecastDue,undefined);
 assert.equal(signed[1].tone,'gray');
 assert.equal(signed[2].tone,'gray');
 assert.equal(cells({...empty,signatureDate:today},true)[0].tone,'red');
 assert.equal(cells({...empty,signatureDate:today},false)[0].tone,'gray');
 assert.equal(cells({received:{signature:{}}},true)[0].tone,'green');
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
test('TTC in cents and monthly signed-only forecasts with undated amounts separate',()=>{
 const today='2027-01-15';
 assert.equal(parseQuoteCents('12000,01'),1200001);
 assert.equal(parseQuoteCents('12\u202f000,01'),1200001);
 assert.equal(parseQuoteCents(''),null);
 for(const bad of ['-2','3e6','2,001','10000000'])assert.equal(parseQuoteCents(bad),undefined);
 assert.deepEqual(paymentAmounts(10001),{signature:3000,j60:4000,j30:3001,creditCents:0});
 for(let cents=0;cents<400;cents++)assert.equal(Object.values(paymentAmounts(cents)).reduce((a,b)=>a+b,0),cents);
 const start={signatureDate:'2027-01-02',received:{signature:{date:'2027-01-03'}}};
 const quoted=changePayment(start,{type:'quote',cents:10001},today,true);
 assert.deepEqual(quoted.received,start.received);
 assert.equal(changePayment(quoted,{type:'signature',date:''},today,true).quoteCents,10001);
 assert.equal(changePayment(quoted,{type:'quote',cents:2.5},today,true),null);
 assert.equal(changePayment(quoted,{type:'quote',cents:null},today,true),null);
 const row=(value,signed=true)=>({signed,quoteCents:value.quoteCents,cells:paymentOverviewCells(value,'2027-05-01',today,signed)});
 const report=paymentMonthlyForecast([row(quoted),row(quoted,false),row({quoteCents:10000,received:{}}),row(start)]);
 assert.deepEqual(report.months.map(m=>[m.month,m.expected,m.received,m.outstanding]),[
  ['2027-01',3000,3000,0],['2027-03',8000,0,8000],['2027-04',6001,0,6001],
 ]);
 assert.deepEqual(report.undated,{expected:3000,received:0,outstanding:3000,count:1});
 assert.equal(report.missingQuotes,1);
 assert.equal(report.unsigned,1);
});
test('the actual TTC total adjusts only the balance and does not change receipts',()=>{
 const today='2027-01-15',event='2027-05-01',base={signatureDate:'2027-01-02',quoteCents:1_000_000,received:{signature:{date:'2027-01-03'}}};
 const set=(state,cents)=>changePayment(state,{type:'finalQuote',cents},today,true);
 assert.equal(set({received:{}},1_120_000),null);
 assert.equal(set(base,-1),null);
 const final=set(base,1_120_000);
 assert.deepEqual(final.received,base.received);
 assert.equal(final.quoteCents,base.quoteCents);
 assert.equal(changePayment(final,{type:'quote',cents:999999},today,true),null);
 assert.deepEqual(paymentAmounts(final.quoteCents,final.finalQuoteCents),{signature:300_000,j60:400_000,j30:420_000,creditCents:0});
 assert.equal(paymentAmounts(base.quoteCents,set(final,null).finalQuoteCents).j30,300_000);
 assert.equal(paymentAmounts(base.quoteCents,set(final,850_000).finalQuoteCents).j30,150_000);
 const below=set(final,650_000), cells=paymentOverviewCells(below,event,today,true);
 assert.equal(cells[2].amountCents,0);
 assert.equal(cells[2].creditCents,50_000);
 assert.equal(cells[2].tone,'gray');
 assert.equal(paymentOverviewCells(set(final,700_000),event,today,true)[2].label,'Aucun solde à encaisser');
 const forecast=paymentMonthlyForecast([{signed:true,quoteCents:base.quoteCents,cells:paymentOverviewCells(final,event,today,true)}]);
 assert.deepEqual(forecast.months.map(m=>[m.received,m.outstanding]),[[300_000,0],[0,400_000],[0,420_000]]);
 assert.equal(set({...final,received:{...final.received,j30:{}}},1_100_000),null);
});
test('real route keeps data private and rejects stale writes',async()=>{
 const sql=new DatabaseSync(':memory:');
 const state={events:[],catering:[
  {id:'eligible',names:['Fictif'],status:'draft',signedAt:'2026-03-01T10:00:00Z',values:{date:'2028-04-30'}},
  {id:'tasting',occasion:'Dégustation',status:'draft',values:{}},
  {id:'workshop',occasion:'Atelier',status:'draft',values:{}},
  {id:'archived',status:'archived',values:{}}
 ]};
 sql.exec('CREATE TABLE demo_state (id INTEGER PRIMARY KEY,revision INTEGER,payload TEXT)');
 const serialized=JSON.stringify(state);sql.prepare('INSERT INTO demo_state VALUES (1,1,?)').run(serialized);
 globalThis.__paymentsTestDB={prepare(s){const stmt=sql.prepare(s);const b=(params)=>({all:async()=>({results:stmt.all(...params)}),first:async()=>stmt.get(...params),run:async()=>({meta:{changes:stmt.run(...params).changes}}),bind:(...next)=>b(next)});return b([])},batch:async queries=>Promise.all(queries.map(q=>q.all()))};
 const a=source('lib/portal.ts');
 const eligible=a.slice(a.indexOf('export function hasPaymentTracking'),a.indexOf('function laboPrepCandidates'));
 const portalURL=ts('const fold=(s:string)=>s.toLowerCase();const isTasting=(d:any)=>d.occasion==="Dégustation";const birthdayDossier=()=>false;'+eligible);
 const snapshotURL=ts(source('lib/payment-snapshot.ts').replace("'./portal'",JSON.stringify(portalURL)).replace("'./dossier-payments'",JSON.stringify(domainURL)));
 const routes=source('app/api/traiteur/payments/route.ts').replace("'../../../../lib/payment-snapshot'",JSON.stringify(snapshotURL)).replace("'cloudflare:workers'",JSON.stringify(moduleURL('export const env={DB:globalThis.__paymentsTestDB}')))
  .replace("'../../../../lib/account-roles'",JSON.stringify(moduleURL('export const accountCanAdminCatering=(_,roles)=>roles.includes("Responsable")')))
  .replace("'../../../../lib/auth'",JSON.stringify(moduleURL('export const currentUser=req=>{const role=req.headers.get("x-test-role");return role?{username:"test",roles:[role]}:null}')))
  .replace("'../../../../lib/portal'",JSON.stringify(portalURL))
  .replace("'../../../../lib/dossier-payments'",JSON.stringify(domainURL));
 const {GET,POST}=await import(ts(routes));
 const get=(id='eligible',extra={})=>GET(new Request('https://staff.example/api/traiteur/payments?dossier='+id,{headers:{'x-test-role':'Responsable',...extra}}));
 const post=(version,action,extra={})=>POST(new Request('https://staff.example/api/traiteur/payments?dossier=eligible',{method:'POST',headers:{'x-test-role':'Responsable',origin:'https://staff.example','content-type':'application/json',...extra},body:JSON.stringify({version,action})}));
 assert.equal((await get('eligible',{'x-test-role':'Leader expérience'})).status,403);
 assert.equal((await get('eligible',{authorization:'Bearer client-link'})).status,403);
 for(const id of ['tasting','workshop','archived','missing'])assert.equal((await get(id)).status,403);
 const overview=(role='Responsable',extra={})=>GET(new Request('https://staff.example/api/traiteur/payments?vue=ensemble',{headers:{'x-test-role':role,...extra}}));
 const readOverview=async()=>await (await overview()).json();
 assert.equal((await overview('Équipier')).status,403);
 assert.equal((await overview('Responsable',{authorization:'Bearer client-link'})).status,403);
 assert.deepEqual((await readOverview()).rows.map(r=>[r.id,r.version,r.cells.map(c=>c.received)]),[['eligible',0,[false,false,false]]]);
 const r=await get();assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);
 assert.equal((await r.json()).payments.signatureDate,undefined);
 assert.equal((await post(0,{type:'receive',id:'j60',date:''},{origin:'https://other.example'})).status,403);
 assert.equal((await post(0,{type:'receive',id:'j60',date:''})).status,200);
 assert.equal((await post(0,{type:'receive',id:'j30',date:''})).status,409);
 assert.deepEqual((await (await get()).json()).payments.received,{j60:{}});
 const updated=(await readOverview()).rows[0];
 assert.equal(updated.version,1);
 assert.equal(updated.cells[1].received,true);
 assert.equal(updated.cells[1].receivedDate,undefined);
 assert.equal(updated.cells[1].tone,'green');
 assert.equal((await post(1,{type:'revoke',id:'j60'})).status,200);
 assert.deepEqual((await (await get()).json()).payments.received,{});
 assert.equal((await readOverview()).rows[0].cells[1].received,false);
 assert.equal((await post(2,{type:'quote',cents:10001},{'x-test-role':'Équipier'})).status,403);
 assert.equal((await post(2,{type:'quote',cents:10001})).status,200);
 const withQuote=(await readOverview()).rows[0];
 assert.equal(withQuote.quoteCents,10001);
 assert.deepEqual(withQuote.cells.map(x=>x.amountCents),[3000,4000,3001]);
 assert.equal((await post(3,{type:'finalQuote',cents:12001},{'x-test-role':'Équipier'})).status,403);
 assert.equal((await post(3,{type:'finalQuote',cents:12001})).status,200);
 assert.equal((await post(3,{type:'finalQuote',cents:14001})).status,409);
 assert.equal((await post(4,{type:'quote',cents:12001})).status,400);
 const adjusted=(await readOverview()).rows[0];
 assert.equal(adjusted.quoteCents,10001);
 assert.equal(adjusted.finalQuoteCents,12001);
 assert.equal(adjusted.quoteLocked,true);
 assert.deepEqual(adjusted.cells.map(x=>x.amountCents),[3000,4000,5001]);
 assert.equal((await (await get()).json()).payments.finalQuoteCents,12001);
 assert.equal(sql.prepare('SELECT payload FROM demo_state').get().payload,serialized);
 const priorPayments=await (await get()).json();
 const moved=structuredClone(state);
 moved.catering[0].linkedEventId='live';
 moved.catering[0].planningSource={dates:['2028-04-29']};
 moved.events.push({id:'live',date:'2028-05-01'});
 sql.prepare('UPDATE demo_state SET revision=revision+1,payload=? WHERE id=1').run(JSON.stringify(moved));
 const detail=await (await get()).json();
 assert.equal(detail.eventDate,'2028-05-01');
 assert.deepEqual(detail.payments,priorPayments.payments);
 const row=(await readOverview()).rows[0];
 assert.equal(row.eventDate,detail.eventDate);
 assert.deepEqual(row.cells.map(x=>x.due),[undefined,'2028-03-02','2028-04-01']);
 moved.events[0].date='';
 sql.prepare('UPDATE demo_state SET revision=revision+1,payload=? WHERE id=1').run(JSON.stringify(moved));
 assert.equal((await (await get()).json()).eventDate,'');
 assert.deepEqual((await readOverview()).rows[0].cells.map(x=>x.due),[undefined,undefined,undefined]);
});
