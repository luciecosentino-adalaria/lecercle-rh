import {allCocktailChoices} from './portal-fields.ts';

const quotation='Tarif au devis';
const perPerson=(amount:number)=>`+${amount} € / pers.`;
const signature=['Osmose','Symbiose','Fusion'];
const veggie=['Flora','Gaïa','Eden'];
const pricesByDrink:Record<string,string>={
 'Eau plate':'+3 € / pers. pour eaux plates et gazeuses (tarif commun)',
 'Eau gazeuse':'+3 € / pers. pour eaux plates et gazeuses (tarif commun)',
 'Thé et café':perPerson(2),Softs:perPerson(5),
 'Champagne avec alcool':quotation,'Champagne sans alcool':quotation,
 'Bar à bières':perPerson(12),'Tireuse à bière':'+390 € TTC · fût supplémentaire : +290 € TTC',
 'Bar à cocktails':perPerson(20),'Bar de nuit':'+14 € / pers. pour 3 long drinks',
};
export function optionPrice(field:string,formula:string,item?:string,group?:string,tasting=false,custom=false):string|undefined{
 if(tasting)return;
 if(['optionalMain','optionalSides'].includes(field)&&item)return 'Sur devis';
 // Repères de la plaquette Traiteur 2026–2027 : uniquement affichés, jamais calculés ni enregistrés dans le devis.
 if(field==='extraFountains')return item?({'Cocktails':'+80 € / fontaine',Softs:'+25 € / fontaine',Mocktails:'+45 € / fontaine'}[group??'']??quotation):undefined;
 if(field==='drinkOptions'&&item)return pricesByDrink[item]??(formula==='Welcome Party'&&['Bar à rosé','Bar à Spritz'].includes(item)?perPerson(12):item==='Bar à rosé'&&formula.startsWith('Brunch')?perPerson(12):quotation);
 if(field==='extraBites'||field==='doubledBites'){
  if(!item||field==='doubledBites')return quotation;
  const tier=allCocktailChoices().find(g=>g.items.includes(item))?.title;
  return tier==='Premium'?'+0,50 € TTC / bouchée':tier==='Excellence'?'+0,90 € TTC / bouchée':quotation;
 }
 if(field==='welcomeExtra')return !custom&&['Osmose','Symbiose'].includes(formula)?perPerson(30):!custom&&formula==='Fusion'?perPerson(35):quotation;
 if(field==='cocktailExtra')return quotation;
 if(field==='snackEnabled')return 'À partir de 5 € / pers. · minimum 50 personnes';
 if(['starterOptionEnabled','optionalStarter','cocktailChampagneTower','dessertChampagneTower'].includes(field))return quotation;
 if(['amuseOptionEnabled','optionalAmuse'].includes(field)){
  if(!custom&&formula==='Gaïa')return perPerson(9);
  if(!custom&&formula==='Symbiose'&&(!item||['Œuf parfait truffé','Raviole du moment'].includes(item)))return item?perPerson(6):'À partir de 6 € / pers. selon le choix';
  return quotation;
 }
 if(field==='brunch'&&item==='Bar à rosé')return perPerson(12);
 if(field==='station'&&item){
  if(item==='Bar à jambon'&&signature.includes(formula))return perPerson(3);
  if(item.startsWith('Show brasero'))return 'Tarif au devis · logistique +500 € / brasero';
  if(item==='Bar à glaces et fruits frais'&&formula==='Welcome Party')return perPerson(5);
 }
 if(field==='dessert'&&item){
  if(item==='Entremets')return quotation;
  if(item==='Candy Bar')return perPerson(5);
  if(item==='Bar à glaces et fruits frais'&&formula==='Welcome Party')return perPerson(5);
  if(item.startsWith('Bar à desserts :'))return perPerson(12);
  if(item==='Pièce montée en macarons')return signature.includes(formula)&&!custom?perPerson(6):veggie.includes(formula)&&!custom?perPerson(4):quotation;
  if(['Wedding cake','Nude cake','Wedding cake ou nude cake'].includes(item))return signature.includes(formula)&&!custom?perPerson(4):veggie.includes(formula)&&!custom?'À partir de 6 € / pers.':quotation;
  if(item==='Number cake'||item.startsWith('Wedding cake végan'))return quotation;
 }
 return undefined;
}
export function extraAnimationPrice(formula:string,group:string,limit?:number){
 if(!limit)return undefined;
 if(group==='Shows culinaires Signature'&&signature.includes(formula))return '+9 € / pers. par animation au-delà des '+limit+' incluse(s)';
 if(formula==='Welcome Party')return 'Bar à Food supplémentaire : +18 € / pers.';
 return undefined;
}
