import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clientExtraGuests} from './client-roadbook-recap.ts';

test('le récap montre le supplément par temps fort en ajoutant les suppléments de l’accueil et du cocktail',()=>{
 assert.deepEqual(clientExtraGuests({part0:'20',part1:'35',part3:'100',part4:'90',adults:'140'}),[
  {id:'part0',label:'Accueil',total:120,extra:20},
  {id:'part1',label:'Cocktail',total:135,extra:35},
 ]);
});
test('un total explicite sert de référence, mais pas un décompte partiel',()=>{
 assert.equal(clientExtraGuests({adults:'80',children:'10',providers:'0',part1:'10'})[0]?.extra,10);
 assert.equal(clientExtraGuests({part1:'20'},100)[0]?.total,120);
 assert.equal(clientExtraGuests({adults:'80',part1:'10'},90)[0]?.total,100);
 assert.deepEqual(clientExtraGuests({adults:'80',part1:'10'}),[]);
 assert.deepEqual(clientExtraGuests({part0:'120'}),[]);
 assert.deepEqual(clientExtraGuests({part1:'0',part3:'100'}),[]);
});
