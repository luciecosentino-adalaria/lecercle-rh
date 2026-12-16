import assert from 'node:assert/strict';
import {test} from 'node:test';
import {isMainlandWorkday,logisticsDates,missingLogistics,partitionMissions} from './logistics.ts';
test('livraison la veille calendaire et reprise au premier ouvré après le dernier jour',()=>{
 const dates=(...dates)=>logisticsDates({date:dates[0],dates}).map(x=>x.date);
 assert.deepEqual(dates('2027-04-12'),['2027-04-11','2027-04-13']);
 assert.deepEqual(dates('2027-03-28','2027-03-26'),['2027-03-25','2027-03-30']);
 assert.deepEqual(dates('2027-05-05'),['2027-05-04','2027-05-07']);
 assert.deepEqual(dates('2027-05-16'),['2027-05-15','2027-05-18']);
 assert.deepEqual(dates('2027-12-31'),['2027-12-30','2028-01-03']);
 assert.equal(isMainlandWorkday('2027-02-29'),false);
});
test('dates passées exclues à la création, inscription par mission et tri non mutatif',()=>{
 const event={id:'e',date:'2027-03-28'};
 const m={id:'manual',event:'e',date:'2027-03-30',role:'Logistique — retour',start:'',people:[]};
 assert.deepEqual(missingLogistics(event,[m],'2027-03-28'),[]);
 const prepA={...m,id:'a',role:'Mise en place',date:'2027-03-24'}, prepB={...prepA,id:'b',date:'2027-03-26'};
 const groups=partitionMissions([prepB,m,prepA]);
 assert.deepEqual(groups.prep.map(x=>x.id),['a','b']);
 assert.deepEqual(groups.logistics.map(x=>x.id),['manual']);
});
