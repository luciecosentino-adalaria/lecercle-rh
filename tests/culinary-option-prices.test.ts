import assert from 'node:assert/strict';
import test from 'node:test';
import {extraAnimationPrice,optionPrice} from '../lib/culinary-option-prices.ts';
import {activeServiceValues} from '../lib/event-menu.ts';
test('la plaquette distingue prix par personne, forfaits et tarifs à confirmer',()=>{
 assert.equal(optionPrice('drinkOptions','Symbiose','Bar à bières'),'+12 € / pers.');
 assert.match(optionPrice('drinkOptions','Symbiose','Tireuse à bière')!,/390.*290/);
 assert.equal(optionPrice('drinkOptions','Symbiose','Eau plate'),optionPrice('drinkOptions','Symbiose','Eau gazeuse'));
 assert.equal(optionPrice('drinkOptions','Symbiose','Champagne sans alcool'),'Tarif au devis');
 assert.equal(optionPrice('extraFountains','Symbiose','Fontaine de Spritz','Cocktails'),'+80 € / fontaine');
 assert.equal(optionPrice('extraFountains','Symbiose','Fontaine de virgin mojito fraise','Mocktails'),'+45 € / fontaine');
 assert.equal(optionPrice('dessert','Symbiose','Wedding cake ou nude cake'),'+4 € / pers.');
 assert.equal(optionPrice('dessert','Gaïa','Wedding cake ou nude cake'),'À partir de 6 € / pers.');
 assert.equal(optionPrice('dessert','Symbiose','Pièce montée de choux et nougatine'),undefined);
 assert.equal(optionPrice('drinkOptions','Symbiose','Softs','',true),undefined);
 assert.match(extraAnimationPrice('Symbiose','Shows culinaires Signature',2)!,/9.*2/);
});
test('les notes sur les alcools sont indépendantes des deux options bière',()=>{
 const values={drinkOptions:'Tireuse à bière',cocktailAlcoholNotes:'Un crémant',beerBarNotes:'Deux blondes',beerTapNotes:'Fût de 30 L'};
 const active=activeServiceValues(values);
 assert.equal(active.cocktailAlcoholNotes,'Un crémant');
 assert.equal(active.beerTapNotes,'Fût de 30 L');
 assert.equal(active.beerBarNotes,undefined);
 assert.equal(values.beerBarNotes,'Deux blondes');
});
