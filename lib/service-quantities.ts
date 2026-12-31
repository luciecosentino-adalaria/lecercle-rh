import {activeServiceValues,chopLines,fountainOrders,fountainKey,fountainVariant} from './event-menu.ts';
import {serviceAttendance,serviceExtraText} from './service-attendance.ts';
import type {Piece} from './pieces-production.ts';

type Quantity={quantity:number;unit:'pièces'|'portions'|'fontaines'};
type Fountain=Quantity&{ordered?:boolean;label:string;stage:'welcome'|'cocktail';field:'welcomeFountains'|'wine'|'soft'|'extraFountains'};
type Counts={adults?:number;cocktailAdults?:number;welcomeGuests?:number;cocktailGuests?:number;welcomeExtra?:number;cocktailExtra?:number;standardMeals?:number;specialMeals?:number;warnings:string[];fountains:Fountain[]};
const count=(value:string|undefined)=>typeof value==='string'&&/^\d{1,4}$/.test(value)&&Number(value)<=2000?Number(value):undefined;
export function serviceQuantities(values:Record<string,string>,referenceTotal?:number):Counts {
 const v=activeServiceValues(values);
 const adults=count(v.adults),providers=count(v.providers);
 const {receptionBase,welcomeTotal:welcomeGuests,cocktailTotal:cocktailGuests,welcomeExtra,cocktailExtra}=serviceAttendance(v,referenceTotal);
 const children=count(v.children);
 const guestTotal=adults!==undefined&&children!==undefined?adults+children:undefined;
 const customCocktail=(cocktailExtra??0)>0||(guestTotal!==undefined&&receptionBase!==undefined&&receptionBase!==guestTotal);
 const cockpitAdults=count(v.cocktailAdultCount)??(customCocktail?undefined:adults);
 // Protect against double-counting an adult who is both allergic and végan.
 // The three dietary counts are not known to be disjoint when multiple
 // categories are positive. In that case the confirmed unique count prevails.
 const categories=['vegetarianMenuCount','veganMenuCount','allergyGuestCount'].map(k=>count(v[k]));
 const positives=categories.filter((n):n is number=>n!==undefined&&n>0);
 const explicitSpecial=count(v.distinctSpecialMealCount);
 const specialMeals=v.dietInterview==='Non'?0:explicitSpecial??(categories.every(n=>n!==undefined)&&positives.length<=1?(positives[0]??0):undefined);
 const adultMeals=adults===undefined||providers===undefined?undefined:adults+providers;
 const standardMeals=adultMeals!==undefined&&specialMeals!==undefined&&specialMeals<=adultMeals?adultMeals-specialMeals:undefined;
 const warnings:string[]=[];
 if(chopLines(v.bites).length||chopLines(v.extraBites).length){
  if(cockpitAdults===undefined)warnings.push(customCocktail?'Préciser le total d’adultes au cocktail, en comptant les adultes parmi les invités supplémentaires.':'Renseigner le nombre d’adultes pour calculer les pièces cocktail.');
  else if(cocktailGuests!==undefined&&cockpitAdults>cocktailGuests)warnings.push('Le nombre d’adultes au cocktail dépasse le nombre de personnes au cocktail.');
 }
 if(v.main){
  if(adultMeals===undefined)warnings.push('Renseigner les adultes et les prestataires pour calculer les plats standards.');
  else if(specialMeals===undefined)warnings.push('Confirmer le nombre de repas de remplacement sans doublon (saisir 0 si aucun).');
  else if(specialMeals>adultMeals)warnings.push('Les repas de remplacement dépassent le total adultes + prestataires.');
  if(chopLines(v.main).length>1||!!v.optionalMain)warnings.push('Plusieurs plats choisis : répartir manuellement le total des portions entre eux.');
 }
 const groups=[
  {field:'welcomeFountains',stage:'welcome',labels:chopLines(v.welcomeFountains),guests:welcomeGuests},
  {field:'wine',stage:'cocktail',labels:chopLines(v.wine).filter(isWineFountain),guests:cocktailGuests},
  {field:'soft',stage:'cocktail',labels:chopLines(v.soft).filter(isSoftFountain),guests:cocktailGuests},
  {field:'extraFountains',stage:'cocktail',labels:chopLines(v.extraFountains),guests:cocktailGuests},
 ] as const;
 const fountains:Fountain[]=groups.flatMap(({field,stage,labels,guests})=>{
  if(labels.length&&guests===undefined)warnings.push(stage==='welcome'?'Préciser l’effectif du welcome pour compter ses fontaines.':'Préciser l’effectif du cocktail pour compter ses fontaines.');
  return labels.flatMap<Fountain>(label=>{const n=field==='extraFountains'?fountainOrders(v.extraFountainOrders)[fountainKey(label)]:undefined;const flavour=field==='extraFountains'?fountainVariant(v,label):'';return n===undefined&&guests===undefined?[]:[{field,stage,label:flavour?label+' · '+flavour:label,quantity:n??Math.ceil(guests!/25),unit:'fontaines',ordered:n!==undefined}];});
 });
 const cocktailAdults=cockpitAdults!==undefined&&(cocktailGuests===undefined||cockpitAdults<=cocktailGuests)?cockpitAdults:undefined;
 return {adults,cocktailAdults,welcomeGuests,cocktailGuests,welcomeExtra,cocktailExtra,standardMeals,specialMeals,warnings:[...new Set(warnings)],fountains};
}

const isWineFountain=(x:string)=>/^(?:fontaine|jarre)\b|(?:vin blanc.*sureau|vin rosé.*hibiscus)|^sangria\b|^vin chaud$/i.test(x);
const isSoftFountain=(x:string)=>/^(?:fontaine|jarre)\b|^(?:citronnade|pamplemoussade|thé glacé|détox)(?:\s|$|[·,])/i.test(x);
export function quantityForPiece(piece:Piece,values:Record<string,string>,calc:Counts):Quantity|undefined{
 if(piece.field==='bites'&&calc.cocktailAdults!==undefined)return {quantity:calc.cocktailAdults*(piece.doubled?2:1),unit:'pièces'};
 if(piece.field==='main'&&calc.standardMeals!==undefined&&chopLines(values.main).length===1&&!activeServiceValues(values).optionalMain)return {quantity:calc.standardMeals,unit:'portions'};
 if(piece.field==='wine'||piece.field==='soft')return calc.fountains.find(f=>f.field===piece.field&&f.label===piece.label);
}

export const fountainText=(n:number)=>n+' fontaine'+(n===1?'':'s');
export function serviceQuantitySummary(calc:Counts,values:Record<string,string>){
 const fountains=(stage:Fountain['stage'])=>calc.fountains.filter(f=>f.stage===stage).map(f=>f.label+' : '+fountainText(f.quantity)+(f.field==='extraFountains'?(f.ordered?' commandée(s)':' (estimation, commande à préciser)'):'')).join(' ; ');
 return {
  welcome:[(calc.welcomeExtra??0)>0?serviceExtraText(calc.welcomeExtra!,calc.welcomeGuests):'',fountains('welcome')].filter(Boolean).join(' · '),
  cocktail:[calc.cocktailAdults!==undefined&&(chopLines(values.bites).length||(values.extraBitesEnabled==='Oui'&&chopLines(values.extraBites).length))?calc.cocktailAdults+' exemplaire(s) de chaque pièce cocktail ; '+(calc.cocktailAdults*2)+' si doublée':'',fountains('cocktail'),(calc.cocktailExtra??0)>0?serviceExtraText(calc.cocktailExtra!,calc.cocktailGuests):''].filter(Boolean).join(' · '),
  meal:values.main&&calc.standardMeals!==undefined?calc.standardMeals+' portion(s) standard au total, '+calc.specialMeals+' repas de remplacement':'',
 };
}
