import assert from 'node:assert/strict';
import test from 'node:test';
import {activeServiceValues,brunchInterviewAnswer,dietDetailIds,dietInterviewAnswer,nightInterviewAnswer,serviceFieldVisible,serviceSections} from '../lib/event-menu.ts';
import {selectedBillingOptions} from '../lib/culinary-billing.ts';
import {serviceQuantities} from '../lib/service-quantities.ts';
test('question des régimes au début et détails seulement en fin d’entretien',()=>{
 const first=serviceSections[0],last=serviceSections.at(-1)!;
 assert.equal(first.ids[0],'formula');
 assert.equal(first.ids[1],'dietInterview');
 assert.deepEqual(last.ids,dietDetailIds);
 for(const s of serviceSections.slice(0,-1))assert(!s.ids.some(id=>(dietDetailIds as readonly string[]).includes(id)));
 assert.equal(dietInterviewAnswer({}),'');
 assert.equal(dietInterviewAnswer({},true),'Oui');
 assert.equal(dietInterviewAnswer({dietInterview:'Non',allergyGuestCount:'3'},true),'Non');
});
test('un Non masque les détails des trois rubriques sans effacer les anciens choix',()=>{
 const v={formula:'Symbiose',adults:'20',providers:'0',main:'Plat',dietInterview:'Non',allergyGuestCount:'3',distinctSpecialMealCount:'5',diet:'Note fictive',nightInterview:'Non',drinkOptions:'Softs\nBar de nuit',nightBar:'Oui',nightBarNotes:'Notes bar',snackEnabled:'Oui',snackChoices:'Potatoes',brunchInterview:'Non',brunchType:'Brunch Banquet',brunch:'Bar à rosé'};
 const active=activeServiceValues(v);
 for(const k of ['allergyGuestCount','diet','distinctSpecialMealCount','nightBar','nightBarNotes','snackEnabled','snackChoices','brunchType','brunch'])assert.equal((active as Record<string,string>)[k],undefined,k);
 assert.equal(active.drinkOptions,'Softs');
 assert.equal(v.brunch,'Bar à rosé');
 assert.equal(serviceQuantities(v).standardMeals,20);
 assert.deepEqual(selectedBillingOptions({values:v}).map(row=>row.label),['Softs']);
});
test('le nouveau choix explicite prime, mais les informations des anciens dossiers restent visibles',()=>{
 assert.equal(nightInterviewAnswer({drinkOptions:'Bar de nuit'}),'Oui');
 assert.equal(nightInterviewAnswer({snackEnabled:'Oui'}),'Oui');
 assert.equal(brunchInterviewAnswer({brunch:'Bagel de saison'}),'Oui');
 assert.equal(brunchInterviewAnswer({brunchInterview:'Non',brunch:'Bagel de saison'}),'Non');
 assert.equal(serviceFieldVisible('nightBarNotes',{nightInterview:'Oui'}),true);
 assert.equal(serviceFieldVisible('snackChoices',{nightInterview:'Oui',snackEnabled:'Non'}),false);
 assert.equal(activeServiceValues({nightInterview:'Oui'}).drinkOptions,'Bar de nuit');
});
