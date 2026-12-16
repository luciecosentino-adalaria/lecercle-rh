import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
registerHooks({resolve(spec,ctx,next){
 if(spec==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__mapsTestEnv;',shortCircuit:true};
 if(spec.startsWith('.')&&ctx.parentURL?.startsWith('file:')&&!/\.[a-z0-9]+$/i.test(spec)){
  const ts=new URL(spec+'.ts',ctx.parentURL);
  if(existsSync(fileURLToPath(ts)))return next(ts.href,ctx);
 }
 return next(spec,ctx);
}});
const id='ChIJExamplePlace_1';
const venue='Domaine fictif, Route de la Mer';
const site='https://cercle.test';

test('requête volontaire et bornée, clé nécessaire, URL avec Place ID',async()=>{
 const {mapsKey,venueTerm,boundedVenueTerm,mapsPlaceUrl}=await import('./google-venue.ts');
 assert.equal(mapsKey({GOOGLE_PLACES_API_KEY:'synthetic'}),null);
 assert.equal(venueTerm('ab'),null);
 assert.equal(venueTerm('personne@mail.test'),null);
 assert.equal(venueTerm('https://maps.google.test'),null);
 assert.equal(venueTerm('   Domaine fictif  '),'Domaine fictif');
 const req=(data)=>new Request(site,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
 assert.equal(await boundedVenueTerm(req({query:venue,dossier:'xyz'})),null);
 assert.equal(await boundedVenueTerm(req({query:'a'.repeat(2000)})),null);
 assert.equal(await boundedVenueTerm(req({query:venue})),venue);
 const link=new URL(mapsPlaceUrl(id,venue));
 assert.equal(link.hostname,'www.google.com');assert.equal(link.searchParams.get('query_place_id'),id);
 assert.equal(link.searchParams.get('query'),venue);
 assert.equal(mapsPlaceUrl('https://autre.test',venue),null);
});

test('proxy : authentification, activation, attribution des résultats et limite facturable',async()=>{
 const sql=new DatabaseSync(':memory:'),oldFetch=globalThis.fetch;
 try{
  sql.exec('CREATE TABLE users(id,username,display_name,roles,active); CREATE TABLE sessions(user_id,token,expires_at);');
  for(const [key,roles] of [['lead',['Leader expérience']],['staff',['Cuisine']]]){
   sql.prepare('INSERT INTO users VALUES (?,?,?,?,1)').run(key,key,key,JSON.stringify(roles));
   sql.prepare('INSERT INTO sessions VALUES (?,?,?)').run(key,key,'2999-01-01T00:00:00Z');
  }
  globalThis.__mapsTestEnv={DB:{prepare(q){
   const op=sql.prepare(q);const use=(args=[])=>({first:async()=>op.get(...args),run:async()=>({meta:op.run(...args)})});
   return {...use(),bind:(...args)=>use(args)};
  }}};
  const calls=[];
  globalThis.fetch=async (url,options)=>{
   calls.push({url,options});
   return Response.json({suggestions:[{placePrediction:{placeId:id,text:{text:'Suggestion fictive Google'},structuredFormat:{secret:'inutilisé'}}},{queryPrediction:{text:{text:'pas un lieu'}}}]});
  };
  const make=(key,data={query:venue},extra={})=>new Request(site+'/api/traiteur/places',{method:'POST',headers:{'content-type':'application/json',origin:site,...(key?{cookie:'session='+key}:{}),...extra},body:JSON.stringify(data)});
  const {POST}=await import('../app/api/traiteur/places/route.ts');
  assert.equal((await POST(make(undefined))).status,401);
  assert.equal((await POST(make('staff'))).status,403);
  assert.equal((await POST(make('lead'))).status,503);
  assert.equal(calls.length,0);
  Object.assign(globalThis.__mapsTestEnv,{GOOGLE_PLACES_ENABLED:'true',GOOGLE_PLACES_API_KEY:'fake-test-key'});
  assert.equal((await POST(make('lead',{query:venue},{authorization:'Bearer visitor'}))).status,403);
  assert.equal((await POST(make('lead',{query:venue},{origin:'https://ailleurs.test'}))).status,403);
  assert.equal((await POST(make('lead',{query:venue,dossier:'aucun dossier'}))).status,400);
  const first=await POST(make('lead'));
  assert.equal(first.status,200);assert.match(first.headers.get('cache-control'),/\bno-store\b/);
  assert.deepEqual(await first.json(),{suggestions:[{id,label:'Suggestion fictive Google'}]});
  assert.equal(calls[0].url,'https://places.googleapis.com/v1/places:autocomplete');
  assert.deepEqual(JSON.parse(calls[0].options.body),{input:venue,languageCode:'fr',regionCode:'fr'});
  assert.equal(calls[0].options.redirect,'error');
  assert.equal(calls[0].options.headers['X-Goog-FieldMask'],'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text');
  for(let i=1;i<20;i++)assert.equal((await POST(make('lead'))).status,200);
  assert.equal((await POST(make('lead'))).status,429);
  assert.equal(calls.length,20);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM places_staff_quota').get().n,1);
 }finally{globalThis.fetch=oldFetch;delete globalThis.__mapsTestEnv;sql.close()}
});

test('le repère ne modifie ni le lieu lié, ni la validation, et reste absent côté mariés',async()=>{
 const {initialState}=await import('./model.ts');
 const {applyPortal,view}=await import('./portal.ts');
 const base=initialState();
 const owner={key:'lead',label:'Leader',admin:false,leader:true,staff:true};
 const guest={key:'w:a',label:'Client fictif',staff:false,admin:false,caseId:'w',slot:'a'};
 const people=['A','B'];
 const d={id:'w',rev:1,names:people,ownerId:'lead',linkedEventId:base.events[0].id,values:{date:'2027-01-03',place:venue},status:'confirmed',approvedAt:'2026-12-01',events:[],keys:{},proposals:[],locks:[],accord:{}};
 const s={...base,catering:[d]};
 const act={type:'set-place-id',id:'w',rev:1,placeId:id};
 assert.throws(()=>applyPortal(s,act,guest),{status:403});
 assert.throws(()=>applyPortal(s,{...act,placeId:'https://hors-sujet.test'},owner),{status:400});
 assert.throws(()=>applyPortal(s,{...act,rev:0},owner),{status:409});
 const next=applyPortal(s,act,owner).state;
 assert.equal(next.catering[0].placeId,id);assert.equal(next.catering[0].values.place,venue);
 assert.equal(next.catering[0].approvedAt,d.approvedAt);assert.deepEqual(next.events,s.events);
 assert.doesNotMatch(JSON.stringify(next.catering[0].events),/ChIJExamplePlace/);
 assert.equal(view(next,owner).dossiers[0].placeId,id);
 assert.ok(!JSON.stringify(view(next,guest)).includes(id));
 const cleared=applyPortal(next,{...act,rev:2,placeId:''},owner).state;
 assert.equal(cleared.catering[0].placeId,undefined);
 const changed=applyPortal({...next,catering:[{...next.catering[0],linkedEventId:undefined,status:'draft'}]},
  {type:'edit',id:'w',rev:2,fields:{place:'Autre lieu (saisi à la main)'}},owner).state;
 assert.equal(changed.catering[0].placeId,undefined);
 const created=applyPortal({...base,catering:[]},{type:'create',kind:'Mariage',a:'A',b:'B',place:venue,placeId:id,date:'2027-01-03'},owner).state;
 assert.equal(created.catering[0].placeId,id);assert.equal(created.catering[0].values.place,venue);
});
