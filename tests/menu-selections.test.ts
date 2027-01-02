import assert from 'node:assert/strict';
import {isChouxDessert} from '../lib/book-details.ts';
import {test} from 'node:test';
import {allowedMenuSelection,menuSelectionFor,selectionLines} from '../lib/menu-selections.ts';

function items(field:Parameters<typeof menuSelectionFor>[0],formula:string){
 const menu=menuSelectionFor(field,formula);
 return menu.mode==='catalog'?menu.groups.flatMap(g=>g.items):[];
}

test('la formule signée détermine plats, garnitures et desserts sans remplir le dossier',()=>{
 assert(items('main','Osmose').includes('Pad thaï au poulet'));
 assert(!items('main','Fusion').includes('Pad thaï au poulet'));
 assert(items('main','Fusion').includes('Tataki de bœuf aux saveurs thaï'));
 assert(items('main','Gaïa').includes('Tataki de patates douces panées au sésame noir'));
 assert(!items('main','Gaïa').includes('Tataki de bœuf aux saveurs thaï'));
 assert(items('main','Brasero Starter').includes('Poulet mariné au brasero'));
 assert(!items('main','Brasero Starter').includes('Côte de bœuf au brasero'));
 assert(items('sides','Osmose').includes('Légumes rôtis de saison'));
 assert(items('sides','Brasero Starter').includes('Ratatouille'));
 for(const formula of ['Symbiose','Flora','Gaïa','Eden','Fusion','Brasero Starter','Sur mesure',''])assert.deepEqual(items('sides',formula),items('sides','Osmose'));
 assert.equal(items('sides','Osmose').length,9);
 assert(allowedMenuSelection('sides','Gaïa','Ratatouille\nRiz délicatement étuvé',''));
 assert(allowedMenuSelection('sides','Osmose','Ancienne garniture','Ancienne garniture'));
 assert(allowedMenuSelection('sides','Sur mesure','Courge rôtie','',true));
 assert(items('dessert','Osmose').includes('Pièce montée de choux et nougatine'));
 assert(items('dessert','Brasero Starter').includes('Ananas rôti et flambé au brasero'));
 assert(!items('dessert','Osmose').includes('Ananas rôti et flambé au brasero'));
});

test('fontaines, options et couleurs de vin ont des listes séparées',()=>{
 assert(items('welcomeFountains','Osmose').includes('Thé glacé'));
 assert(items('wine','Osmose').includes('Sangria maison'));
 assert(items('soft','Osmose').includes('Pamplemoussade'));
 assert(items('extraFountains','Osmose').includes('Fontaine de virgin piña colada'));
 assert(!items('welcomeFountains','Osmose').includes('Fontaine de virgin piña colada'));
 assert(items('drinkOptions','Brunch Party').includes('Bar à rosé'));
 assert.deepEqual(items('wineColours','Symbiose'),['Blanc','Rosé','Rouge']);
 assert.equal(menuSelectionFor('wine','Welcome Party').mode,'none');
 assert.equal(menuSelectionFor('main','Infini').mode,'free');
});

test('un ancien choix hors carte peut être conservé ou retiré mais pas remplacé par un autre hors carte',()=>{
 assert(allowedMenuSelection('main','Symbiose','Ancien plat\nFilet de dorade, sauce vierge','Ancien plat'));
 assert(allowedMenuSelection('main','Symbiose','','Ancien plat'));
 assert(!allowedMenuSelection('main','Symbiose','Pad thaï au poulet','Ancien plat'));
 assert(allowedMenuSelection('main','Infini','Plat spécial du devis',''));
 assert.deepEqual(selectionLines(' Blanc\r\n\nRouge\nBlanc '),['Blanc','Rouge']);
});

test('la sélection d’une autre option ne masque pas les arômes des choux',()=>{
 assert(isChouxDessert('Pièce montée en macarons\nPièce montée de choux et nougatine'));
 assert(!isChouxDessert('Pièce montée en macarons'));
});

test('une dégustation propose les menus de toutes les cartes sans limite de formule',()=>{
 const tasting=menuSelectionFor('main','',false,true);
 assert.equal(tasting.mode,'catalog');
 if(tasting.mode!=='catalog')return;
 assert(tasting.groups[0].items.includes('Pad thaï au poulet'));
 assert(tasting.groups[0].items.includes('Côte de bœuf au brasero'));
 assert(tasting.groups[0].items.includes('Tataki de patates douces panées au sésame noir'));
 assert.equal(tasting.groups[0].limit,undefined);
 assert(allowedMenuSelection('sides','','Légumes rôtis de saison\nRatatouille','',false,true));
 assert(allowedMenuSelection('dessert','','Pièce montée de choux et nougatine\nAnanas rôti et flambé au brasero','',false,true));
 assert(!allowedMenuSelection('dessert','','Invention hors carte','',false,true));
});

test('les animations reprennent la bonne carte et la dotation selon la formule',()=>{
 assert(items('station','Osmose').includes('Bar à pâtes dans la meule'));
 assert(!items('station','Osmose').includes('Bar à hot-dogs'));
 assert(items('station','Bars à Food').includes('Bar à hot-dogs'));
 assert(items('station','Flora').includes('Bar à gnocchis'));
 assert(!items('station','Flora').includes('Bar à jambon'));
 assert(items('station','Brasero Premium').includes('Poulpe'));
 assert.equal(menuSelectionFor('station','Brunch Banquet').mode,'none');
 assert.equal(menuSelectionFor('station','Infini').mode,'free');
 assert(allowedMenuSelection('station','Osmose','bar a sushi\nBar à œuf parfait','bar a sushi'));
 assert(!allowedMenuSelection('station','Flora','Bar à jambon',''));
 const symbiose=menuSelectionFor('station','Symbiose');
 assert.equal(symbiose.mode==='catalog'?symbiose.groups[0].limit:null,2);
});

test('les fontaines et boissons en option gardent des légendes courtes',()=>{
 const fountains=menuSelectionFor('extraFountains','Osmose');
 const drinks=menuSelectionFor('drinkOptions','Osmose');
 assert.deepEqual(fountains.mode==='catalog'?fountains.groups.map(g=>g.label):[],['Cocktails','Softs','Mocktails']);
 assert.deepEqual(drinks.mode==='catalog'?drinks.groups.map(g=>g.label):[],['Boissons']);
 const desserts=menuSelectionFor('dessert','Osmose');
 assert(desserts.mode==='catalog'&&desserts.groups.some(g=>g.label.includes('si prévues au devis')));
});

test('les brunchs de la plaquette distinguent banquet et bars à food',()=>{
 const banquet=menuSelectionFor('brunch','Brunch Banquet');
 assert.equal(banquet.mode,'catalog');
 if(banquet.mode==='catalog')assert.deepEqual(banquet.groups.slice(0,2).map(g=>g.limit),[4,5]);
 const party=menuSelectionFor('brunch','Brunch Party');
 assert.equal(party.mode,'catalog');
 if(party.mode==='catalog')assert.equal(party.groups[0].limit,2);
 assert(items('brunch','Brunch Banquet + Party').includes('Avocado toast'));
 assert(items('brunch','Brunch Banquet + Party').includes('Bar à macarons'));
 assert(!items('brunch','Brunch Party').includes('Avocado toast'));
});

test('les thés glacés pastèque et passion sont deux choix distincts sans réécrire les anciennes sélections',()=>{
 const old='Thé glacé · Pastèque et passion';
 const options=items('soft','Symbiose');
 assert(options.includes('Thé glacé · Pastèque'));
 assert(options.includes('Thé glacé · Passion'));
 assert(!options.includes(old));
 assert(allowedMenuSelection('soft','Symbiose','Thé glacé · Pastèque',''));
 assert(allowedMenuSelection('soft','Symbiose','Thé glacé · Passion',''));
 assert(allowedMenuSelection('soft','Symbiose',old,old));
 assert(!allowedMenuSelection('soft','Symbiose',old,''));
});

test('Wedding cake et Nude cake sont deux choix, sans conversion de l’ancien choix groupé',()=>{
 const legacy='Wedding cake ou nude cake';
 for(const formula of ['Osmose','Symbiose','Gaïa']){
  assert(items('dessert',formula).includes('Wedding cake'));
  assert(items('dessert',formula).includes('Nude cake'));
  assert(!items('dessert',formula).includes(legacy));
  assert(allowedMenuSelection('dessert',formula,legacy,legacy));
  assert(!allowedMenuSelection('dessert',formula,legacy,''));
 }
});


test('les fontaines de dégustation sont des listes cochables sans formule ni dotation, avec conservation du passé',()=>{
 for(const formula of ['', 'À définir', 'Osmose', 'Sur mesure']){
  const welcome=menuSelectionFor('welcomeFountains',formula,false,true);
  assert.equal(welcome.mode,'catalog');
  const wine=menuSelectionFor('wine',formula,false,true);
  assert.equal(wine.mode,'catalog');
  assert(wine.mode==='catalog'&&wine.groups[0].items.includes('Sangria maison')&&!wine.groups[0].limit);
  const soft=menuSelectionFor('soft',formula,false,true);
  assert(soft.mode==='catalog'&&soft.groups[0].items.includes('Pamplemoussade')&&soft.groups[0].items.includes('Thé glacé · Passion')&&!soft.groups[0].limit);
  const extra=menuSelectionFor('extraFountains',formula,false,true);
  assert(extra.mode==='catalog'&&extra.groups.flatMap(g=>g.items).includes('Fontaine de virgin piña colada'));
  assert(allowedMenuSelection('wine',formula,'Sangria maison\nVin rosé, hibiscus','',false,true));
  assert(allowedMenuSelection('soft',formula,'Ancienne fontaine\nCitronnade','Ancienne fontaine',false,true));
  assert(!allowedMenuSelection('extraFountains',formula,'Fontaine inexistante','',false,true));
 }
 assert.equal(menuSelectionFor('extraFountains','',false,false).mode,'free');
});
