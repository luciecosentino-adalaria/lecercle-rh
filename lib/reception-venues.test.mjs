import {test} from 'node:test';
import assert from 'node:assert/strict';
import {venueInput,venueNameKey} from './reception-venues.ts';

test('la recherche rapproche le lieu du planning sans perdre le libellé original',()=>{
 assert.equal(venueNameKey('  CHÂTEAU    des Érables '),'chateau des erables');
 const venue=venueInput({name:' Château  des Érables ',zones:[]});
 assert.equal(venue.name,'Château des Érables');
 assert.equal(venue.accessCode,'');
});
test('les clés et les notes restent indépendantes des zones nommées',()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const venue=venueInput({name:'Lieu test',accessCode:' 0042 ',manager:' Accueil ',zones:[{id,name:' Office '}]});
 assert.equal(venue.accessCode,'0042');
 assert.equal(venue.manager,'Accueil');
 assert.deepEqual(venue.zones,[{id,name:'Office',info:{}}]);
});
test('les zones non nommées, en double et les champs trop longs sont refusés',()=>{
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
 assert.throws(()=>venueInput({name:'A',zones:[{id:a,name:''}]}),/nom/);
 assert.throws(()=>venueInput({name:'A',zones:[{id:a,name:'Cérémonie'},{id:b,name:'CEREMONIE'}]}),/distincte/);
 assert.throws(()=>venueInput({name:'A',zones:[],accessCode:'0'.repeat(161)}),/trop long/);
});
