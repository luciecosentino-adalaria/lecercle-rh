import {test} from 'node:test';
import assert from 'node:assert/strict';
import {weddingDesserts,dessertSelection} from './wedding-desserts.ts';
test('la plaquette mariage gouverne le menu courant et l’ancien Garrigue',()=>{
 const classic=weddingDesserts('Osmose');
 assert.equal(classic.length,5);
 assert.deepEqual(weddingDesserts('À définir',' Menu Garrigue '),classic);
 assert.deepEqual(weddingDesserts('Fusion'),classic);
 assert.ok(weddingDesserts('GAÏA').some(x=>x.includes('abricot')));
 assert.ok(weddingDesserts('Brasero Premium').some(x=>x.includes('Ananas')));
 assert.deepEqual(weddingDesserts('Infini','Osmose'),[]);
 assert.deepEqual(weddingDesserts('Sur mesure'),[]);
});
test('les choix libres ou issus d’une ancienne formule restent affichés sans remplacement',()=>{
 const classic=weddingDesserts('Osmose');
 assert.equal(dessertSelection('',classic),'empty');
 assert.equal(dessertSelection('Wedding cake',classic),'catalog');
 assert.equal(dessertSelection('Wedding cake',classic,true),'custom');
 assert.equal(dessertSelection('Tarte citron pour 80',classic),'custom');
 assert.equal(dessertSelection('Wedding cake',weddingDesserts('Brasero Premium')),'custom');
});
