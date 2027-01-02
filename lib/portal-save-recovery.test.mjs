import {registerHooks,stripTypeScriptTypes} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const root=fileURLToPath(new URL('..',import.meta.url));
registerHooks({resolve(specifier,context,next){
 if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env;',shortCircuit:true};
 if(specifier.startsWith('.')&&context.parentURL?.startsWith('file:')){const url=new URL(specifier,context.parentURL);if(existsSync(fileURLToPath(url)+'.ts'))return {url:url.href+'.ts',shortCircuit:true};if(existsSync(fileURLToPath(url)+'.tsx'))return {url:url.href+'.tsx',shortCircuit:true};}
 return next(specifier,context);
},load(url,context,next){if(url.startsWith('file:')&&url.endsWith('.ts'))return {format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8').replace('import {Actor,PortalError','import {type Actor,PortalError'),{mode:'transform'}),shortCircuit:true};return next(url,context)}});

const sql=new DatabaseSync(':memory:');
sql.exec('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT UNIQUE,password_hash TEXT,display_name TEXT,roles TEXT,active INTEGER,created_at TEXT); CREATE TABLE sessions(token TEXT PRIMARY KEY,user_id TEXT,created_at TEXT,expires_at TEXT); CREATE TABLE demo_state(id INTEGER PRIMARY KEY,revision INTEGER,payload TEXT)');
let collision=null,casAttempts=0;
const q=(statement,params=[],source='')=>({all:async()=>({results:statement.all(...params)}),first:async()=>statement.get(...params),run:async()=>{
 if(source.startsWith('UPDATE demo_state SET revision=revision+1,payload=? WHERE id=1 AND revision=?')){
  casAttempts++;
  if(collision){const concurrent=collision;collision=null;const row=sql.prepare('SELECT revision,payload FROM demo_state WHERE id=1').get();const state=JSON.parse(row.payload);concurrent(state);sql.prepare('UPDATE demo_state SET revision=revision+1,payload=? WHERE id=1').run(JSON.stringify(state));}
 }
 return {meta:{changes:Number(statement.run(...params).changes)}};
},bind:(...next)=>q(statement,next,source)});
globalThis.__env={DB:{prepare:s=>q(sql.prepare(s),[],s),batch:async queries=>Promise.all(queries.map(x=>x.run()))}};
const load=async path=>import(pathToFileURL(root+'/'+path).href);
const {hashPassword}=await load('lib/auth.ts');
const hash=await hashPassword('fixture-local-no-real-account');
sql.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?)').run('admin','geoffroy',hash,'Admin test','["Responsable"]',1,new Date().toISOString());
sql.prepare('INSERT INTO sessions VALUES (?,?,?,?)').run('admin-token','admin','2026-01-01','2099-01-01');
const {emptyProductionState}=await load('lib/model.ts');
const {applyPortal}=await load('lib/portal.ts');
const route=await load('app/api/traiteur/route.ts');
const actor={siteAdmin:true,key:'admin',label:'Admin test',staff:true,admin:true};
const origin='https://book.test';
const post=body=>route.POST(new Request(origin+'/api/traiteur',{method:'POST',headers:{cookie:'session=admin-token',origin,'content-type':'application/json'},body:JSON.stringify(body)}));
function seed(){
 const a=applyPortal(emptyProductionState(),{type:'create',kind:'Dégustation',a:'Contact fictif',title:'Dégustation fictive',date:'2027-01-09',place:'Lieu fictif'},actor);
 const b=applyPortal(a.state,{type:'create',kind:'Dégustation',a:'Contact fictif',title:'Autre dégustation',date:'2027-01-10',place:'Lieu fictif B'},actor);
 sql.prepare('INSERT OR REPLACE INTO demo_state VALUES (1,1,?)').run(JSON.stringify(b.state));casAttempts=0;collision=null;
 return {a:a.id,b:b.id};
}
const state=()=>JSON.parse(sql.prepare('SELECT payload FROM demo_state WHERE id=1').get().payload);
const dossier=id=>state().catering.find(x=>x.id===id);
test('une sélection de choux et son verrou survivent à deux écritures concurrentes sur un autre dossier',async()=>{
 const {a,b}=seed();
 collision=s=>{const other=s.catering.find(d=>d.id===b);other.values.notes='Autre entretien préservé';other.rev++};
 let r=await post({id:a,rev:1,type:'edit',fields:{dessert:'Pièce montée de choux et nougatine',chouxFlavours:'Vanille\nPassion'}});
 assert.equal(r.status,200,await r.clone().text());assert.equal(casAttempts,2);
 assert.equal(dossier(a).values.chouxFlavours,'Vanille\nPassion');
 assert.equal(dossier(b).values.notes,'Autre entretien préservé');
 collision=s=>{const other=s.catering.find(d=>d.id===b);other.values.notes='Nouvelle note';other.rev++};
 r=await post({id:a,rev:dossier(a).rev,type:'lock',field:'chouxFlavours'});
 assert.equal(r.status,200,await r.clone().text());assert.equal(casAttempts,4);
 assert(dossier(a).locks.includes('chouxFlavours'));assert.equal(dossier(a).values.chouxFlavours,'Vanille\nPassion');assert.equal(dossier(b).values.notes,'Nouvelle note');
 r=await post({id:a,rev:dossier(a).rev,type:'lock',field:'dessert'});
 assert.equal(r.status,200,await r.clone().text());assert(dossier(a).locks.includes('dessert'));
 r=await post({id:a,rev:dossier(a).rev,type:'lock',field:'chouxFlavours'});
 assert.equal(r.status,200,await r.clone().text());assert(!dossier(a).locks.includes('chouxFlavours'));
});
test('une modification concurrente du même dossier ne sera jamais écrasée par une tentative de verrouillage',async()=>{
 const {a}=seed();const before=dossier(a).rev;
 collision=s=>{const d=s.catering.find(x=>x.id===a);d.values.notes='Modification concurrente';d.rev++};
 const r=await post({id:a,rev:before,type:'lock',field:'chouxFlavours'});
 assert.equal(r.status,409,await r.clone().text());assert.equal(casAttempts,1);
 assert.equal(dossier(a).values.notes,'Modification concurrente');assert(!dossier(a).locks.includes('chouxFlavours'));
});

test('la sélection des fontaines d’une dégustation sans formule se sauvegarde et se verrouille par la route utilisée par Book',async()=>{
 const {a}=seed();
 const fountains={welcomeFountains:'Citronnade\nThé glacé',wine:'Sangria maison\nVin rosé, hibiscus',soft:'Pamplemoussade\nThé glacé · Passion',extraFountains:'Fontaine de mojito\nFontaine de soupe de champagne',extraFountainOrders:JSON.stringify({'Fontaine de mojito':2,'Fontaine de soupe de champagne':1}),mojitoFlavour:'Fraise',champenoiseFlavour:'Exotique'};
 let r=await post({id:a,rev:dossier(a).rev,type:'edit',fields:fountains});
 assert.equal(r.status,200,await r.clone().text());
 for(const [key,value] of Object.entries(fountains))assert.equal(dossier(a).values[key],value);
 assert.equal(dossier(a).values.formula,'');
 const {activeServiceValues,orderedFountainText}=await load('lib/event-menu.ts');
 assert.match(orderedFountainText(dossier(a).values),/Fontaine de mojito · Fraise · 2 commandée/);
 r=await post({id:a,rev:dossier(a).rev,type:'lock',field:'extraFountains'});
 assert.equal(r.status,200,await r.clone().text());assert(dossier(a).locks.includes('extraFountains'));
 r=await post({id:a,rev:dossier(a).rev,type:'lock',field:'extraFountains'});
 assert.equal(r.status,200,await r.clone().text());assert(!dossier(a).locks.includes('extraFountains'));
 r=await post({id:a,rev:dossier(a).rev,type:'edit',fields:{extraFountains:'Fontaine de mojito'}});
 assert.equal(r.status,200,await r.clone().text());assert.equal(dossier(a).values.extraFountains,'Fontaine de mojito');
 assert(!activeServiceValues(dossier(a).values,true).champenoiseFlavour);
 assert.equal(dossier(a).values.champenoiseFlavour,'Exotique'); // retain historical choice
 assert(!orderedFountainText(dossier(a).values).includes('soupe de champagne'));
 r=await post({id:a,rev:dossier(a).rev,type:'edit',fields:{extraFountains:'Fontaine inexistante'}});
 assert.equal(r.status,400,await r.clone().text());assert.equal(dossier(a).values.extraFountains,'Fontaine de mojito');
});
