import test from 'node:test';
import assert from 'node:assert/strict';
import {RoadbookAutosave} from './roadbook-autosave.ts';

test('le départ d’un champ n’enregistre pas celui encore en cours de saisie',()=>{
 const b=new RoadbookAutosave();
 b.stage('place','Lieu fictif');b.enqueue(['place']);b.stage('notes','En cours');
 assert.deepEqual(b.next({place:'',notes:''}),{place:'Lieu fictif'});
 b.received({place:'Lieu fictif'});
 assert.deepEqual(b.draft,{notes:'En cours'});
 assert.deepEqual(b.next({place:'Lieu fictif'}),{});
});

test('plusieurs sorties rapides et une correction pendant le réseau gardent les dernières valeurs',()=>{
 const b=new RoadbookAutosave();
 b.stage('notes','un');b.enqueue(['notes']);
 const first=b.next({notes:''});
 b.stage('place','Lieu fictif');b.enqueue(['place']);
 b.stage('notes','deux');b.enqueue(['notes']);
 b.stage('notes','trois, encore actif');
 b.received(first);
 assert.deepEqual(b.next({notes:'un'}),{place:'Lieu fictif',notes:'deux'});
 b.received({place:'Lieu fictif',notes:'deux'});
 assert.deepEqual(b.draft,{notes:'trois, encore actif'});
});

test('un échec conserve tout le brouillon, arrête la file et permet une reprise explicite',()=>{
 const b=new RoadbookAutosave();
 b.stage('notes','à garder');b.enqueue(['notes']);
 assert.deepEqual(b.next({notes:''}),{notes:'à garder'});
 b.stage('place','autre');b.enqueue(['place']);
 b.fail();
 assert.equal(b.blocked,true);
 assert.deepEqual(b.next({}),{});
 assert.deepEqual(b.draft,{notes:'à garder',place:'autre'});
 b.blocked=false;b.enqueue(Object.keys(b.draft));
 assert.deepEqual(b.next({}),b.draft);
});

test('une valeur identique ne requiert aucune écriture; effacer un champ valide reste une modification',()=>{
 const b=new RoadbookAutosave();
 b.enqueue(['notes']);b.stage('place','même lieu');b.enqueue(['place']);
 b.stage('photographer','');b.enqueue(['photographer']);
 assert.deepEqual(b.next({place:'même lieu',photographer:'ancien'}),{photographer:''});
 assert.deepEqual(b.draft,{photographer:''});
 b.clear();assert.deepEqual(b.draft,{});
});

test('zéro menus enfants explicite masque une ancienne saisie même si aucune ligne structurée n’existait',()=>{
 const b=new RoadbookAutosave();
 b.stage('childMenus','');b.enqueue(['childMenus']);
 assert.deepEqual(b.next({childMenuCount:'8'}),{childMenus:''});
 b.received({childMenus:''});
 b.stage('childMenus','');b.enqueue(['childMenus']);
 assert.deepEqual(b.next({childMenus:''}),{});
});

// A lock click is an explicit action, not an autosave callback.
import {saveThenLock} from './roadbook-autosave.ts';
function fixture(){
 const buffer=new RoadbookAutosave();
 let snapshot={id:'fictif',rev:1,values:{dishes:'Vintage',tables:'1'},locks:[]};
 const actions=[];
 const save=async(s,fields)=>{assert.equal(s.rev,snapshot.rev);actions.push(['edit',s.rev,fields]);return snapshot={...s,rev:s.rev+1,values:{...s.values,...fields}}};
 const toggle=async(s,field)=>{assert.equal(s.rev,snapshot.rev);actions.push(['lock',s.rev,field]);return snapshot={...s,rev:s.rev+1,locks:s.locks.includes(field)?s.locks.filter(k=>k!==field):[...s.locks,field]}};
 return {buffer,actions,save,toggle,current:()=>snapshot,field:'dishes',targetLocked:true,syncDraft:()=>{},inFlight:null};
}

test('Geo peut verrouiller pendant une sauvegarde et les autres modifications ne disparaissent pas',async()=>{
 const t=fixture();
 t.buffer.stage('dishes','Location extérieure');t.buffer.enqueue(['dishes']);
 const first=t.buffer.next(t.current().values);
 let release;const network=new Promise(r=>release=r);
 t.inFlight=(async()=>{await network;await t.save(t.current(),first);t.buffer.received(first)})();
 t.buffer.stage('tables','8'); // encore actif, non enregistré
 const result=saveThenLock(t);assert.deepEqual(t.actions,[]);
 release();const saved=await result;
 assert.deepEqual(t.actions,[['edit',1,{dishes:'Location extérieure'}],['edit',2,{tables:'8'}],['lock',3,'dishes']]);
 assert.deepEqual(saved.locks,['dishes']);assert.deepEqual(saved.values,{dishes:'Location extérieure',tables:'8'});assert.deepEqual(t.buffer.draft,{});
});
test('une saisie conflictuelle reste à l’écran et aucun verrou ne change',async()=>{
 const t=fixture();t.buffer.stage('tables','8');
 await assert.rejects(saveThenLock({...t,save:async()=>{throw Error('Conflit de révision')}}),/Conflit/);
 assert.equal(t.buffer.blocked,true);assert.deepEqual(t.buffer.draft,{tables:'8'});assert.deepEqual(t.actions,[]);
 await assert.rejects(saveThenLock(t),/non confirmé/);assert.deepEqual(t.actions,[]);
});
test('le déverrouillage est explicite et ne bascule pas un verrou déjà dans l’état voulu',async()=>{
 const t=fixture();await saveThenLock(t);await saveThenLock(t);
 assert.deepEqual(t.actions,[['lock',1,'dishes']]);
 const saved=await saveThenLock({...t,targetLocked:false});assert.deepEqual(saved.locks,[]);assert.deepEqual(t.actions.at(-1),['lock',2,'dishes']);
});

import {portalJson} from './roadbook-autosave.ts';
test('une requête qui ne répond plus libère la file et signale une sauvegarde non confirmée',async()=>{
 let signal;
 await assert.rejects(portalJson('/api/traiteur',{method:'POST'},async(_url,init)=>{signal=init.signal;return new Promise(()=>{});},15),/n’est pas confirmé/);
 assert.equal(signal.aborted,true);
 const ok=await portalJson('/api/traiteur',{},async()=>Response.json({ok:true}),100);
 assert.deepEqual(ok.data,{ok:true});
});
test('le délai couvre aussi la lecture d’une réponse JSON suspendue',async()=>{
 await assert.rejects(portalJson('/api/traiteur',{},async()=>({json:()=>new Promise(()=>{})}),15),/Le serveur ne répond pas/);
});
