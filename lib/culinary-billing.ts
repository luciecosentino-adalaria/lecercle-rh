import {backupFormula} from './backup-template-key.ts';
import {dessertOptionLabel} from './book-details.ts';
import {optionPrice,extraAnimationPrice} from './culinary-option-prices.ts';
import {activeServiceValues,chopLines,doubledCocktailSelection,champenoiseFountain,fountainKey,fountainOrders,fountainVariant} from './event-menu.ts';
import {brunchFormula,menuSelectionFor,type MenuSelectionField} from './menu-selections.ts';
import {cocktailFor} from './portal-fields.ts';
import {serviceAttendance} from './service-attendance.ts';
import {readChildMenus} from './child-menus.ts';

export type BillingOption={section:string;label:string;price:string};
type Booking={values:Record<string,string>;planningSource?:{formula?:string};tasting?:boolean;laboBirthday?:boolean;custom?:boolean;brochure?:string};
const quotation='Tarif au devis';

export function selectedBillingOptions(d:Booking):BillingOption[]{
 if(d.tasting||d.laboBirthday)return [];
 const v=activeServiceValues(d.values,false,d.planningSource?.formula),formula=backupFormula(d);
 const catalogRates=!d.brochure||d.brochure==='Traiteur';
 const rates=(field:string,item?:string,group?:string,chosenFormula=formula)=>optionPrice(field,chosenFormula,item,group,false,!!d.custom);
 const rows:BillingOption[]=[];
 const add=(section:string,label:string,rate?:string)=>{
  const price=catalogRates?(rate||quotation):quotation;
  if(!rows.some(r=>r.section===section&&r.label===label))rows.push({section,label,price});
 };
 const groupFor=(field:MenuSelectionField,item:string)=>{
  const options=menuSelectionFor(field,formula,!!d.custom);
  return options.mode==='catalog'?options.groups.find(group=>group.items.includes(item))?.label:undefined;
 };
 const attendance=serviceAttendance(v);
 if(attendance.welcomeExtra)add('Accueil',attendance.welcomeExtra+' invité(s) supplémentaire(s)',rates('welcomeExtra'));
 if(attendance.cocktailExtra)add('Cocktail',attendance.cocktailExtra+' invité(s) supplémentaire(s)',rates('cocktailExtra'));
 const baseBites=chopLines(v.bites),bites=cocktailFor(formula);
 if(bites.mode==='catalog'&&!d.custom)for(const group of bites.groups){
  const count=group.items.filter(item=>baseBites.includes(item)).length-group.included;
  if(count>0)add('Cocktail',count+' choix de bouchée(s) '+group.title.toLowerCase()+' hors dotation',rates('extraBites',group.items[0]));
 }
 if(v.extraBitesEnabled==='Oui')for(const item of chopLines(v.extraBites)){
  if(!baseBites.includes(item))add('Cocktail','Bouchée supplémentaire : '+item,rates('extraBites',item));
 }
 for(const item of doubledCocktailSelection(v))add('Cocktail','Bouchée doublée : '+item,rates('doubledBites',item));
 for(const item of chopLines(v.extraFountains)){
  const label=item===champenoiseFountain?'Fontaine de soupe champenoise · '+(v.champenoiseFlavour||'parfum à préciser'):item;
  const ordered=fountainOrders(v.extraFountainOrders)[fountainKey(item)],flavour=fountainVariant(v,item);
  add('Cocktail', (ordered===undefined?'':ordered+' × ')+label+(flavour?' · '+flavour:''),rates('extraFountains',item,groupFor('extraFountains',item)));
 }
 const drinks=chopLines(v.drinkOptions);
 for(const item of drinks){
  if(item==='Eau plate'||item==='Eau gazeuse'){
   const water=drinks.filter(v=>v==='Eau plate'||v==='Eau gazeuse').join(' et ').toLowerCase();
   add('Cocktail','Eaux en option : '+water,'+3 € / pers. (tarif commun)');
  }else if(item==='Bar de nuit')continue;
  else add('Cocktail',item,rates('drinkOptions',item));
 }
 if(v.nightLongDrinks==='Oui')add('Bar de nuit','Option bar de nuit · 3 long drinks','+14 € / personne');
 else if(drinks.includes('Bar de nuit')&&!d.values.nightLongDrinks)add('Bar de nuit','Bar de nuit (ancien choix) · vérifier au devis si les 3 long drinks étaient commandés',rates('drinkOptions','Bar de nuit'));
 if(v.cocktailChampagne==='Champagne'&&!drinks.includes('Champagne avec alcool'))add('Cocktail','Champagne au cocktail');
 if(v.trouNormandEnabled==='Oui')add('Repas','Trou normand');
 if(v.mignardisesEnabled==='Oui')add('Dessert','Mignardises');
 if(v.iceCreamBar==='Oui')add('Dessert','Bar à glace');
 if(v.fruitBar==='Oui')add('Dessert','Bar à fruits');
 if(v.cocktailWine==='Oui'&&v.cocktailWineProvided==='Oui')add('Cocktail','Vin fourni par Le Cercle · vérifier sa présence au devis');
 if(v.dinnerWine==='Oui'&&v.dinnerWineSupplier==='Le Cercle')add('Repas','Vin fourni par Le Cercle · vérifier sa présence au devis');
 if(v.cocktailChampagneTower==='Oui')add('Cocktail','Champagne Tower',rates('cocktailChampagneTower'));
 const shows=chopLines(v.station),showMenu=menuSelectionFor('station',formula,!!d.custom);
 for(const item of shows){
  const rate=rates('station',item);
  if(rate)add('Animation',item,rate);
 }
 if(showMenu.mode==='catalog')for(const group of showMenu.groups){
  const count=group.limit?group.items.filter(item=>shows.includes(item)).length-group.limit:0;
  if(count>0)add('Animation',count+' choix supplémentaire(s) · '+group.label,extraAnimationPrice(formula,group.label,group.limit));
 }
 for(const [enabled,id,label] of [['amuseOptionEnabled','optionalAmuse','Mise en bouche en option'],['starterOptionEnabled','optionalStarter','Entrée en option']] as const){
  if(v[enabled]!=='Oui')continue;
  const items=chopLines(v[id]);
  if(items.length)for(const item of items)add('Repas',label+' : '+item,rates(id,item));
  else add('Repas',label+' · choix à préciser',rates(enabled));
 }
 for(const item of chopLines(v.optionalMain))rows.push({section:'Repas',label:'Plat supplémentaire : '+item,price:'Sur devis'});
 for(const item of chopLines(v.optionalSides))rows.push({section:'Repas',label:'Accompagnement supplémentaire : '+item,price:'Sur devis'});
 // Les menus enfants sont facturés séparément du menu adulte ; le devis confirme la tranche tarifaire.
 try{
  for(const row of readChildMenus(v.childMenus||''))add('Repas',row.quantity+' × Menu enfant · '+row.age+' · '+row.meal,'Tarif au devis selon l’âge et la formule');
 }catch{/* An invalid legacy entry is not converted into a charge. */}
 if(!v.childMenus&&Number(v.childMenuCount)>0)add('Repas',v.childMenuCount+' × Menu enfant','Tarif au devis selon l’âge et la formule');
 if(v.dessertByCouple!=='Oui')for(const item of chopLines(v.dessert)){
  const rate=rates('dessert',item);
  if(rate)add('Dessert',dessertOptionLabel(item),rate);
 }
 if(v.dessertChampagneTower==='Oui')add('Dessert','Champagne Tower',rates('dessertChampagneTower'));
 if(v.snackEnabled==='Oui')add('Bar de nuit','Snacking de nuit'+(v.snackChoices?' : '+chopLines(v.snackChoices).join(', '):''),rates('snackEnabled'));
 const brunch=brunchFormula(formula,v.brunchType);
 for(const item of chopLines(v.brunch)){
  const rate=rates('brunch',item,undefined,brunch);
  if(rate)add('Brunch',item,rate);
 }
 return rows;
}
