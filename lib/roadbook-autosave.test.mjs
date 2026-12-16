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
