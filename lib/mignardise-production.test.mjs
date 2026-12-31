import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
import {bookedMignardises,effectiveMignardises,planWithMignardises,syncMignardiseProduction,validateMignardisePlan,mignardiseKitchenRoles} from './mignardise-production.ts';
import {buildShoppingList} from './shopping-list.ts';
import {activeServiceValues,serviceFieldVisible,serviceSections} from './event-menu.ts';
registerHooks({resolve(specifier,ctx,next){if(ctx.parentURL?.includes('/lib/')&&['./model','./portal-fields','./contrat'].includes(specifier))return next(specifier+'.ts',ctx);return next(specifier,ctx)}});
const {view,applyPortal}=await import('./portal.ts');
const {emptyProductionState}=await import('./model.ts');
const {culinary}=await import('./portal-fields.ts');
const f=(id,title,qty)=>({id,title,yield:'10 pièces',ingredients:[{type:'ingredient',name:'Farine',quantity:String(qty),unit:'g',comment:''}]});
const catalog={version:2,items:[f('macaron','Macarons',100),f('financier','Financiers',50)]};
const line=(recipe,quantity=10,unit='pièces')=>({recipe,catalogVersion:2,quantity,unit});
const d=()=>({id:'mariage',rev:1,names:['Alex','Camille'],values:{mignardisesEnabled:'Oui',mignardiseAssortment:'Macarons',mignardiseComment:'Ancien commentaire'},status:'confirmed',goAt:'now',eventId:'event',keys:{},events:[],proposals:[],accord:{},locks:[],productionPlan:[]});
test('le client voit seulement Assortiment de mignardises et les choix historiques ne quittent pas la cuisine',()=>{
 const dossier=d(),state={...emptyProductionState(),catering:[dossier]};
 dossier.mignardisePlan=validateMignardisePlan(dossier,[line('financier')],catalog);
 assert.equal(culinary.find(x=>x.id==='mignardisesEnabled').label,'Assortiment de mignardises');
 for(const key of ['mignardiseAssortment','mignardiseComment']){
  assert.equal(serviceFieldVisible(key,dossier.values),false);
  assert(!serviceSections.some(s=>s.ids.includes(key)));
  assert.equal(activeServiceValues(dossier.values)[key],undefined);
 }
 const client={key:'client',caseId:dossier.id,slot:'a',label:'Alex',admin:false,staff:false};
 const result=view(state,client).dossiers[0];
 assert.equal(result.values.mignardisesEnabled,'Oui');
 assert(!JSON.stringify(result).includes('Ancien commentaire'));
 assert.equal(result.mignardisePlan,undefined);
 assert.equal(dossier.values.mignardiseAssortment,'Macarons');
 assert(!mignardiseKitchenRoles.includes('Leader Home'));
});
test('la sélection des fiches, les quantités et la liste de courses suivent le catalogue réel, sans doubler une ligne GO',()=>{
 const dossier=d(),state={...emptyProductionState(),catering:[dossier]};
 dossier.productionPlan=[{...line('macaron',20),label:'Macarons'}];
 assert(bookedMignardises(dossier));
 assert.throws(()=>validateMignardisePlan(dossier,[line('macaron')],catalog),/déjà incluse/);
 assert.throws(()=>validateMignardisePlan(dossier,[line('inconnu')],catalog),/inconnue/);
 assert.throws(()=>validateMignardisePlan(dossier,[line('financier',0)],catalog),/quantité/);
 assert.throws(()=>validateMignardisePlan(dossier,[line('financier'),line('financier')],catalog),/une fois/);
 dossier.mignardisePlan=validateMignardisePlan(dossier,[line('financier',20)],catalog);
 syncMignardiseProduction(state,dossier);
 syncMignardiseProduction(state,dossier);
 assert.equal(state.production.length,1);
 assert.equal(state.production[0].label,'Financiers');
 assert.deepEqual(buildShoppingList(planWithMignardises(dossier),new Map([[2,catalog.items]])).ingredients,[{label:'Farine',quantity:300,unit:'g'}]);
 state.production[0].done=true;state.production[0].doneBy='Chef';
 syncMignardiseProduction(state,dossier,{protectCompleted:true});assert.equal(state.production[0].done,true);
 dossier.mignardisePlan[0].quantity=21;
 assert.throws(()=>syncMignardiseProduction(state,dossier,{protectCompleted:true}),/déjà terminée/);
 dossier.productionPlan.push({...line('financier',20),label:'Financiers'});
 assert.equal(effectiveMignardises(dossier).length,0);
 assert.equal(planWithMignardises(dossier).length,2);
 dossier.values.mignardisesEnabled='';
 assert.equal(bookedMignardises(dossier),false);
 syncMignardiseProduction(state,dossier);
 assert.equal(state.production.length,0);
});

test('les routes Production et Liste de courses écrivent et relisent les mêmes quantités dans une base de test, réservées à la cuisine',async()=>{
 const {readFileSync}=await import('node:fs');
 const {DatabaseSync}=await import('node:sqlite');
 const {stripTypeScriptTypes}=await import('node:module');
 const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const url=p=>new URL('../'+p,import.meta.url).href;
 const moduleURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
 const ts=s=>moduleURL(stripTypeScriptTypes(s,{mode:'transform'}));
 const sql=new DatabaseSync(':memory:');
 const dossier=d(),state={...emptyProductionState(),catering:[dossier],events:[{id:'event',name:'Test',date:'2027-01-01',place:'Test',guests:20,budget:0,lat:null,lng:null}]};
 sql.exec('CREATE TABLE demo_state(id INTEGER PRIMARY KEY,revision INTEGER,payload TEXT); CREATE TABLE fiches_equipe_catalog(version INTEGER PRIMARY KEY,payload TEXT)');
 sql.prepare('INSERT INTO demo_state VALUES (1,1,?)').run(JSON.stringify(state));
 sql.prepare('INSERT INTO fiches_equipe_catalog VALUES (?,?)').run(catalog.version,JSON.stringify(catalog.items));
 globalThis.__mignTestDB={prepare(query){const stmt=sql.prepare(query);const q=params=>({all:async()=>({results:stmt.all(...params)}),first:async()=>stmt.get(...params),run:async()=>({meta:{changes:stmt.run(...params).changes}}),bind:(...next)=>q(next)});return q([])}};
 const workers=moduleURL('export const env={DB:globalThis.__mignTestDB}');
 const auth=moduleURL('export const currentUser=req=>req.headers.has("x-role")?{roles:[req.headers.get("x-role")]}:null;export const hasRole=(u,...roles)=>!!u&&roles.some(r=>u.roles.includes(r));');
 const cat=ts(source('lib/catalog-server.ts').replace("'cloudflare:workers'",JSON.stringify(workers)));
 const shop=ts(source('lib/shopping-list-server.ts').replace("'cloudflare:workers'",JSON.stringify(workers)).replace("'./shopping-list'",JSON.stringify(url('lib/shopping-list.ts'))));
 const route=source('app/api/production-mignardises/route.ts').replace("'cloudflare:workers'",JSON.stringify(workers))
 .replace("'../../../lib/auth'",JSON.stringify(auth)).replace("'../../../lib/catalog-server'",JSON.stringify(cat))
 .replace("'../../../lib/model'",JSON.stringify(url('lib/model.ts'))).replace("'../../../lib/mignardise-production'",JSON.stringify(url('lib/mignardise-production.ts')))
 .replace("'../../../lib/shopping-list-server'",JSON.stringify(shop));
 const production=await import(ts(route));
 const list=await import(ts(source('app/api/liste-courses/route.ts').replace("'cloudflare:workers'",JSON.stringify(workers)).replace("'../../../lib/auth'",JSON.stringify(auth)).replace("'../../../lib/mignardise-production'",JSON.stringify(url('lib/mignardise-production.ts'))).replace("'../../../lib/shopping-list-server'",JSON.stringify(shop))));
 function request(role,body){
  return new Request('https://test.example/api/production-mignardises',{method:body?'POST':'GET',headers:{...(role?{'x-role':role}:{}),origin:'https://test.example','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 }
 const input={id:dossier.id,rev:dossier.rev,lines:[line('financier',20)]};
 assert.equal((await production.GET(request('Leader Home'))).status,403);
 assert.equal((await production.POST(request('Service',input))).status,403);
 assert.equal((await production.POST(request(null,input))).status,403);
 const listing=await (await production.GET(request('Cuisine'))).json();
 assert.equal(listing.events.length,1);assert.equal(listing.items.length,2);
 assert.equal((await production.POST(request('Cuisine',input))).status,200);
 assert.equal((await production.POST(request('Cuisine',input))).status,409);
 const next=JSON.parse(sql.prepare('SELECT payload FROM demo_state').get().payload);
 assert.equal(next.production[0].quantity,20);
 const shopping=await list.GET(new Request('https://test.example/api/liste-courses?prestation=event',{headers:{'x-role':'Cuisine'}}));
 assert.equal(shopping.status,200);
 assert.deepEqual((await shopping.json()).list.ingredients,[{label:'Farine',quantity:100,unit:'g'}]);
 const reread=await (await production.GET(request('Chef'))).json();
 assert.equal(reread.events[0].lines[0].quantity,20);
 sql.close();delete globalThis.__mignTestDB;
});
