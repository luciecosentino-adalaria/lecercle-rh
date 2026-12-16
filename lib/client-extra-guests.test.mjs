import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clientExtraGuests} from './client-roadbook-recap.ts';

test('le récap montre le supplément par temps fort sans additionner les invités',()=>{
 assert.deepEqual(clientExtraGuests({part0:'120',part1:'135',part3:'100',part4:'90',adults:'140'}),[
  {id:'part0',label:'Accueil',total:120,extra:20},
  {id:'part1',label:'Cocktail',total:135,extra:35},
 ]);
});
test('un total explicite sert de référence, mais pas un décompte partiel',()=>{
 assert.equal(clientExtraGuests({adults:'80',children:'10',providers:'0',part1:'100'})[0]?.extra,10);
 assert.equal(clientExtraGuests({part1:'120'},100)[0]?.extra,20);
 assert.deepEqual(clientExtraGuests({adults:'80',part1:'100'},90),[]);
 assert.deepEqual(clientExtraGuests({part0:'120'}),[]);
 assert.deepEqual(clientExtraGuests({part1:'100',part3:'100'}),[]);
});
