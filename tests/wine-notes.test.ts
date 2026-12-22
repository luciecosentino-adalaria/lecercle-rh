import assert from 'node:assert/strict';
import test from 'node:test';
import {activeServiceValues,serviceFieldVisible,serviceSections} from '../lib/event-menu.ts';
import {roadbookModelFields} from '../lib/roadbook-model-fields.ts';

test('each wine note belongs to its own phase and is only active when wine is selected',()=>{
 const values={cocktailWine:'Oui',dinnerWine:'Non',cocktailWineNotes:'Servir frais',dinnerWineNotes:'Prévoir un magnum'};
 assert(serviceSections.find(s=>s.title==='Cocktail')?.ids.some(id=>id==='cocktailWineNotes'));
 assert(serviceSections.find(s=>s.title==='Repas')?.ids.some(id=>id==='dinnerWineNotes'));
 assert.equal(serviceFieldVisible('cocktailWineNotes',values),true);
 assert.equal(serviceFieldVisible('dinnerWineNotes',values),false);
 assert.equal(activeServiceValues(values).cocktailWineNotes,'Servir frais');
 assert.equal(activeServiceValues(values).dinnerWineNotes,undefined);
 assert.equal(values.dinnerWineNotes,'Prévoir un magnum');
});
test('both wine notes appear in the corresponding PDF fields, without mixing phases',()=>{
 const values={cocktailWine:'Oui',dinnerWine:'Oui',cocktailWineNotes:'Servir frais',dinnerWineNotes:'Prévoir un magnum'};
 const output=roadbookModelFields({id:'1',rev:1,names:['A','B'],status:'draft',values},new Date('2026-12-22'));
 assert.match(String(output.f_cocktail),/Précisions sur le vin : Servir frais/);
 assert.doesNotMatch(String(output.f_cocktail),/magnum/);
 assert.match(String(output.f_diner),/Précisions sur le vin : Prévoir un magnum/);
 assert.doesNotMatch(String(output.f_diner),/Servir frais/);
});
