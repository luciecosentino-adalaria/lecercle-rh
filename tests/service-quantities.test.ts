import assert from 'node:assert/strict';
import {test} from 'node:test';
import {serviceQuantities,quantityForPiece,serviceQuantitySummary} from '../lib/service-quantities.ts';
import {soldPieces} from '../lib/pieces-production.ts';

test('le calcul suit les effectifs du temps fort et se répercute sur les pièces doublées',()=>{
 const values={adults:'40',children:'7',providers:'3',part0:'0',part1:'1',cocktailAdultCount:'42',
  welcomeFountains:'Citronnade\nThé glacé',wine:'Sangria maison',soft:'Thé glacé · Pêche',
  extraFountains:'Fontaine de Spritz',bites:'Mini pissaladière\nChoux fromager',
  doubledBitesEnabled:'Oui',doubledBites:'Mini pissaladière',
  main:'Filet de dorade, sauce vierge',distinctSpecialMealCount:'3'};
 const c=serviceQuantities(values);
 assert.equal(c.cocktailAdults,42);
 assert.equal(c.standardMeals,40);
 assert.deepEqual(c.fountains.map(f=>[f.field,f.quantity]),[['welcomeFountains',2],['welcomeFountains',2],['wine',2],['soft',2],['extraFountains',2]]);
 const quantities=soldPieces(values).map(piece=>[piece.label,quantityForPiece(piece,values,c)?.quantity]);
 assert.deepEqual(quantities.slice(0,3),[['Mini pissaladière',84],['Choux fromager',42],['Filet de dorade, sauce vierge',40]]);
 assert.match(serviceQuantitySummary(c,values).welcome,/Citronnade : 2 fontaines/);
});

test('pas de doublon de repas spécial, pas de répartition de plats ou de cocktail inventée',()=>{
 const values={adults:'40',children:'5',providers:'2',part1:'3',bites:'Choux fromager',main:'Dorade\nCanard',allergyGuestCount:'2',veganMenuCount:'2',vegetarianMenuCount:'0'};
 let c=serviceQuantities(values);
 assert.equal(c.specialMeals,undefined);assert.equal(c.standardMeals,undefined);assert.equal(c.cocktailAdults,undefined);
 assert(c.warnings.some(w=>w.includes('sans doublon')));
 const amended={...values,distinctSpecialMealCount:'3',cocktailAdultCount:'42'};
 c=serviceQuantities(amended);
 assert.equal(c.standardMeals,39);
 assert.equal(quantityForPiece(soldPieces(amended).find(p=>p.field==='main')!,amended,c),undefined);
 assert.equal(serviceQuantities({...amended,distinctSpecialMealCount:'99'}).standardMeals,undefined);
 assert.equal(serviceQuantities({...amended,cocktailAdultCount:'55'}).cocktailAdults,undefined);
});

test('les quantités ne sortent pas de simples boissons hors fontaine ni d’un dossier sans effectif',()=>{
 const values={welcomeFountains:'Citronnade',soft:'Café\nThé',wine:'Vin rouge en bouteille',extraFountains:'Fontaine de Spritz'};
 const c=serviceQuantities(values,50);
 assert.deepEqual(c.fountains.map(x=>[x.label,x.quantity]),[['Citronnade',2],['Fontaine de Spritz',2]]);
 assert.deepEqual(serviceQuantities(values).fountains,[]);
 assert.equal(serviceQuantities({adults:'10',children:'0',providers:'2',main:'Dorade',vegetarianMenuCount:'0',veganMenuCount:'0',allergyGuestCount:'0'}).standardMeals,12);
});

test('les champs de l’accueil et du cocktail ajoutent des personnes au repas de référence',()=>{
 const values={adults:'80',children:'10',providers:'0',part3:'90',part0:'12',part1:'22',bites:'Mini pissaladière',welcomeFountains:'Citronnade',extraFountains:'Fontaine de Spritz'};
 const c=serviceQuantities(values);
 assert.equal(c.welcomeGuests,102);assert.equal(c.cocktailGuests,112);
 assert.deepEqual(c.fountains.map(f=>f.quantity),[5,5]);
 assert.equal(c.cocktailAdults,undefined);
 assert.equal(serviceQuantities({...values,cocktailAdultCount:'98'}).cocktailAdults,98);
 assert.match(serviceQuantitySummary(c,values).welcome,/\+12 convives supplémentaires · 102 au total/);
 const missing=serviceQuantities({part0:'12',welcomeFountains:'Citronnade'});
 assert.equal(missing.welcomeGuests,undefined);
 assert.match(serviceQuantitySummary(missing,{}).welcome,/\+12.*total à confirmer/);
});

test('les prestataires comptent au repas seulement, même si le total repas est renseigné',()=>{
 const values={adults:'85',children:'0',providers:'1',part0:'5',part1:'5',main:'Dorade',dietInterview:'Non'};
 for(const part3 of ['', '86']){
  const c=serviceQuantities({...values,part3});
  assert.equal(c.welcomeGuests,90);
  assert.equal(c.cocktailGuests,90);
  assert.equal(c.standardMeals,86);
 }
 const withoutExtra=serviceQuantities({...values,part3:'86',part1:'0',bites:'Mini pissaladière'});
 assert.equal(withoutExtra.cocktailAdults,85);
});

test('la portion prestataire ne déclenche pas une fontaine de plus',()=>{
 const c=serviceQuantities({adults:'46',children:'2',providers:'1',part0:'2',part1:'2',welcomeFountains:'Citronnade',extraFountains:'Fontaine de Spritz'});
 assert.equal(c.welcomeGuests,50);
 assert.equal(c.cocktailGuests,50);
 assert.deepEqual(c.fountains.map(f=>f.quantity),[2,2]);
});
