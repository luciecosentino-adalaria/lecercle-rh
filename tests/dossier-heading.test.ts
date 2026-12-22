import assert from 'node:assert/strict';
import test from 'node:test';
import {dossierHeadingDetails} from '../lib/dossier-heading.ts';

test('dossier heading uses the saved meal count and formula instead of planning or phase extras',()=>{
 assert.deepEqual(dossierHeadingDetails({
  values:{formula:'Symbiose',part3:'90',part0:'15',part1:'25',adults:'75',children:'10',providers:'4'},
  guestSource:{total:75},planningSource:{formula:'Osmose'},
 }),['90 convives','Symbiose']);
});
test('dossier heading uses a complete guest breakdown or planning and the named custom formula',()=>{
 assert.deepEqual(dossierHeadingDetails({values:{adults:'1',children:'0',providers:'0',customTitle:' Buffet de saison '},custom:true}),['1 convive','Buffet de saison']);
 assert.deepEqual(dossierHeadingDetails({values:{formula:'À définir',adults:'25'},planningSource:{formula:'Gaïa',guests:40}}),['40 convives','Gaïa']);
});
test('dossier heading does not invent a count or a tasting formula',()=>{
 assert.deepEqual(dossierHeadingDetails({values:{adults:'10'}}),['Nombre de convives à préciser','Formule à préciser']);
 assert.deepEqual(dossierHeadingDetails({values:{part3:'8',formula:'Osmose'},tasting:true}),['8 convives']);
});
