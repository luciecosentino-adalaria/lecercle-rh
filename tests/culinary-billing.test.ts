import assert from 'node:assert/strict';
import test from 'node:test';
import {selectedBillingOptions} from '../lib/culinary-billing.ts';
import {activeServiceValues,champenoiseFountain,serviceChoiceOptions} from '../lib/event-menu.ts';
import {chouxDessert} from '../lib/book-details.ts';

test('le récap ne prend que les options retenues, regroupe les eaux et conserve les suppléments par phase',()=>{
 const values={
  formula:'Symbiose',part0:'3',part1:'0',extraFountains:champenoiseFountain,champenoiseFlavour:'Framboise',
  welcomeFountains:'Citronnade',drinkOptions:'Eau plate\nEau gazeuse\nTireuse à bière',
  soft:'Citronnade',cocktailSoftChoices:'Coca',bites:'Mini pissaladière\nMini croque truffé',
  extraBitesEnabled:'Non',extraBites:'Mini lobster rolls',
  dessert:chouxDessert+'\nNude cake',dessertChampagneTower:'Oui',veganMenuCount:'1',
  childMenus:'3–9 ans · Burger-frites × 2',snackEnabled:'Oui',snackChoices:'Potatoes',
 };
 const summary=selectedBillingOptions({values});
 const labels=summary.map(row=>row.label);
 assert(labels.includes('Fontaine de soupe champenoise · Framboise'));
 assert(labels.includes('Nude cake'));
 assert(labels.includes('Champagne Tower'));
 assert(labels.includes('Snacking de nuit : Potatoes'));
 assert(labels.includes('2 × Menu enfant · 3–9 ans · Burger-frites'));
 assert(!labels.some(label=>/Citronnade|Mini pissaladière|Coca|lobster|choux|Végan/i.test(label)));
 assert.equal(summary.filter(row=>row.label.startsWith('Eaux en option')).length,1);
 assert.equal(summary.find(row=>row.label.includes('soupe champenoise'))?.price,'+80 € / fontaine');
 assert.equal(summary.find(row=>row.label==='Nude cake')?.price,'+4 € / pers.');
 assert.match(summary.find(row=>row.label.includes('invité(s)'))?.price??'',/30 €\/?.*pers./);
});
test('les choix retirés ne facturent rien et ne sont pas effacés',()=>{
 const values={formula:'Osmose',champenoiseFlavour:'Exotique',dessertByCouple:'Oui',dessert:'Nude cake'};
 assert.deepEqual(serviceChoiceOptions.champenoiseFlavour,['Framboise','Exotique']);
 assert.equal(activeServiceValues(values).champenoiseFlavour,undefined);
 assert.equal(values.champenoiseFlavour,'Exotique');
 assert.deepEqual(selectedBillingOptions({values}),[]);
 assert.deepEqual(selectedBillingOptions({values:{...values,extraFountains:champenoiseFountain},tasting:true}),[]);
});
test('les bouchées et animations au-delà de la dotation sont distinguées des choix inclus',()=>{
 const v={formula:'Osmose',bites:'Mini croque truffé\nFleur de courgette',station:'Bar à jambon\nBar à sushis'};
 const summary=selectedBillingOptions({values:v});
 assert.equal(summary.find(r=>r.label.includes('bouchée(s)'))?.price,'+0,50 € TTC / bouchée');
 assert(summary.some(r=>r.label==='Bar à jambon'&&r.price.includes('3 €')));
 assert(summary.some(r=>r.label.includes('choix supplémentaire')&&r.price.includes('9 €')));
});

test('une ancienne soupe champenoise conserve son parfum sans double ligne à facturer',()=>{
 const values={formula:'Symbiose',wine:'soupe champenoise exotique',extraFountains:champenoiseFountain};
 assert.equal(selectedBillingOptions({values}).find(x=>x.label.includes('soupe'))?.label,'Fontaine de soupe champenoise · Exotique');
 assert.equal(selectedBillingOptions({values:{...values,extraFountains:champenoiseFountain+'\nsoupe champenoise framboise'}}).filter(x=>x.label.includes('soupe')).length,1);
 assert.equal(selectedBillingOptions({values:{...values,extraFountains:'',champenoiseFlavour:'Framboise'}}).length,0);
 assert.equal(values.wine,'soupe champenoise exotique');
});
