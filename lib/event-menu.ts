import {menuSelectionFor} from './menu-selections.ts';
import {isEntremetsDessert,isMacaronDessert} from './book-details.ts';
// These formulas have a separate starter in the Cercle menu; an optional amuse-bouche is not a starter.
const formulasWithStarter=new Set(['osmose','fusion','flora','eden','buffet energie gourmande','menu vitalite','soiree d excellence','plateaux repas','murmure','ivresse','eclipse']);
const menuKey=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function starterInFormula(values:Record<string,string>,fallback?:string){
 const formula=menuKey(values.formula||'');
 return formulasWithStarter.has(!formula||formula==='a definir'?menuKey(fallback||''):formula);
}
/** Fields in service order. A dependent choice can be kept for later edits without
 * appearing in the customer's recap or in production when its parent is off. */
export const champenoiseFountain='Fontaine de soupe de champagne';
export const serviceChoiceOptions:Partial<Record<string,readonly string[]>>={
 globalDiet:['Classique','100 % halal','100 % casher'],
 dietInterview:['Oui','Non'],nightInterview:['Oui','Non'],brunchInterview:['Oui','Non'],
 mojitoFlavour:['Classique','Fraise'],
 champenoiseFlavour:['Framboise','Exotique'], cocktailWine:['Oui','Non'], extraBitesEnabled:['Oui','Non'], doubledBitesEnabled:['Oui','Non'],
 dinnerWine:['Oui','Non'], dinnerWater:['Oui','Non'], cheeseWine:['Oui','Non'],
 cocktailChampagne:['Non','Champagne','Crémant','Prosecco','Autre'],
 dessertChampagne:['Non','Champagne','Crémant','Prosecco','Autre'],
 dinnerWineSupplier:['Le Cercle','Les mariés'], dinnerWaterSupplier:['Le Cercle','Les mariés'],
 welcomeLemonadeStyle:['Classique','Version limonade'],cocktailLemonadeStyle:['Classique','Version limonade'],
 brunchType:['Brunch Banquet','Brunch Party','Brunch Banquet + Party'],
 nightBar:['Oui','Non'], nightLongDrinks:['Oui','Non'], nightService:['Autonome','Serveur'], nightAlcoholSupplier:['Les mariés','Le Cercle'],
};
export const serviceSections=[
 {title:'Formule du devis',ids:['formula','dietInterview','globalDiet','personalizedFormula','customTitle','customDetails']},
 {title:'Welcomer · accueil',ids:['welcomeFountains','welcomeLemonadeStyle','welcomeTeaFlavour','welcomeOther']},
 {title:'Bar à goûter',ids:['snackBarScheduled','snackBarNotes']},
 {title:'Cocktail',ids:['cocktailAdultCount','bites','extraBitesEnabled','extraBites','doubledBitesEnabled','doubledBites','station','cocktailWine','wineColours','cocktailWineProvided','cocktailWineNotes','soft','wine','extraFountains','extraFountainOrders','mojitoFlavour','champenoiseFlavour','cocktailLemonadeStyle','drinkOptions','cocktailSoftChoices','cocktailJuiceFlavours','cocktailSoftOther','cocktailBarNotes','cocktailAlcoholNotes','beerBarNotes','beerTapNotes','cocktailChampagne','cocktailChampagneOther','cocktailChampagneTower']},
 {title:'Repas',ids:['amuseOptionEnabled','optionalAmuse','starter','starterOptionEnabled','optionalStarter','main','sides','optionalMain','optionalSides','childMenus','childMenuCount','childMenuDetails','dinnerWine','dinnerWineSupplier','dinnerWineColours','dinnerWineNotes','dinnerWater','dinnerWaterSupplier']},
 {title:'Fromage',ids:['cheese','cheeseWine']},
 {title:'Trou normand',ids:['trouNormandEnabled','trouNormandChoice','trouNormandCustom']},
 {title:'Dessert',ids:['dessertByCouple','dessert','dessertFlavour','chouxFlavours','macaronFlavours','entremetsNotes','dessertChampagne','dessertChampagneOther','dessertChampagneTower','mignardisesEnabled','iceCreamBar','fruitBar']},
 {title:'Bar de nuit',ids:['nightInterview','nightAlcoholSupplier','nightLongDrinks','nightDrink1','nightDrink2','nightDrink3','nightService','nightBarNotes','nightProvidedByCouple','snackEnabled','snackChoices']},
 {title:'Brunch',ids:['brunchInterview','brunchType','brunch']},
 {title:'Précisions générales',ids:['portions']},
 {title:'Régime alimentaire',ids:['vegetarianMenuCount','veganMenuCount','halalMenuCount','kosherMenuCount','allergyGuestCount','distinctSpecialMealCount','veganCheese','veganCheeseCount','diet']},

] as const;
export const serviceFields=serviceSections.flatMap(s=>[...s.ids]);
export const dietDetailIds=['vegetarianMenuCount','veganMenuCount','halalMenuCount','kosherMenuCount','allergyGuestCount','distinctSpecialMealCount','veganCheese','veganCheeseCount','diet'] as const;
export const serviceDependencies:Record<string,string[]>={
 ...Object.fromEntries(dietDetailIds.map(field=>[field,['dietInterview']])),
 snackBarNotes:['snackBarScheduled'],
 optionalMain:['personalizedFormula'],optionalSides:['personalizedFormula'],
 extraFountainOrders:['extraFountains'],mojitoFlavour:['extraFountains'],trouNormandChoice:['trouNormandEnabled'],trouNormandCustom:['trouNormandEnabled','trouNormandChoice'],mignardiseAssortment:['mignardisesEnabled'],mignardiseComment:['mignardisesEnabled'],

 welcomeTeaFlavour:['welcomeFountains'],welcomeLemonadeStyle:['welcomeFountains'],cocktailLemonadeStyle:['soft','extraFountains'],champenoiseFlavour:['extraFountains'],extraBites:['extraBitesEnabled'],
 doubledBites:['doubledBitesEnabled','extraBitesEnabled','extraBites','bites'],
 cocktailSoftChoices:['drinkOptions'],cocktailJuiceFlavours:['drinkOptions','cocktailSoftChoices'],cocktailSoftOther:['drinkOptions','cocktailSoftChoices'],
 wineColours:['cocktailWine'],cocktailWineProvided:['cocktailWine'],cocktailWineNotes:['cocktailWine'],cocktailChampagneOther:['cocktailChampagne'],
 brunchType:['brunchInterview'],brunch:['brunchInterview','brunchType','formula'],
 nightLongDrinks:['nightInterview','drinkOptions'],nightDrink1:['nightInterview','nightLongDrinks','drinkOptions'],nightDrink2:['nightInterview','nightLongDrinks','drinkOptions'],nightDrink3:['nightInterview','nightLongDrinks','drinkOptions'],
 snackEnabled:['nightInterview'],snackChoices:['nightInterview','snackEnabled'],
 optionalAmuse:['amuseOptionEnabled'],optionalStarter:['starterOptionEnabled'],
 veganCheeseCount:['dietInterview','veganCheese'],dinnerWineSupplier:['dinnerWine'],dinnerWineColours:['dinnerWine'],dinnerWineNotes:['dinnerWine'],dinnerWaterSupplier:['dinnerWater'],
 macaronFlavours:['dessert'],entremetsNotes:['dessert'],dessertChampagneOther:['dessertChampagne'],nightService:['nightInterview','drinkOptions'],nightAlcoholSupplier:['nightInterview','drinkOptions'],nightBarNotes:['nightInterview','drinkOptions'],nightProvidedByCouple:['nightInterview','drinkOptions'],cocktailBarNotes:['drinkOptions'],beerBarNotes:['drinkOptions'],beerTapNotes:['drinkOptions'],
};
export const normandChoices=['Granité citron, sirop de lavande & popcorn de sarrasin','Granité d’Hibiscus, sirop de framboise & tuile de sésame noir','Sur mesure'] as const;
export const mignardiseChoices=['Macarons','Financiers','Tartelette crémeux chocolat','Confiseries','Fruits frais de saison'] as const;
export const mojitoFountain='Fontaine de mojito';
export const fountainKey=(label:string)=>isChampenoiseFountain(label)?champenoiseFountain:label;
export function fountainOrders(raw:string|undefined):Record<string,number>{
 try {
  const values=JSON.parse(raw||'{}');
  return values&&typeof values==='object'&&!Array.isArray(values)?Object.fromEntries(Object.entries(values).filter((entry):entry is [string,number]=>{const n=entry[1];return typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=2000;})):{};
 }catch{return {};}
}
export const fountainVariant=(v:Record<string,string>,label:string)=>fountainKey(label)===mojitoFountain?v.mojitoFlavour:'';
export const orderedFountainText=(v:Record<string,string>)=>chopLines(v.extraFountains).map(label=>{
 const n=fountainOrders(v.extraFountainOrders)[fountainKey(label)],flavour=fountainVariant(v,label);
 return [label,flavour,n===undefined?'':n+' commandée(s)'].filter(Boolean).join(' · ');
}).join(' ; ');
export const chopLines=(value='')=>[...new Set(value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];
export const isChampenoiseFountain=(item:string)=>/\bsoupe (?:de champagne|champenoise)\b/i.test(item);
export function inferredChampenoiseFlavour(v:Record<string,string>){
 const options=serviceChoiceOptions.champenoiseFlavour??[];
 const matches=(value:string|undefined)=>options.filter(flavour=>chopLines(value).some(item=>isChampenoiseFountain(item)&&item.toLowerCase().includes(flavour.toLowerCase())));
 const extras=matches(v.extraFountains),prior=extras.length?extras:matches(v.wine);
 return prior.length===1?prior[0]:'';
}


// Keep former labels (for example « jarre citronnade ») usable without rewriting records.
export const hasLemonade=(value:string|undefined)=>chopLines(value).some(line=>/^(?:(?:fontaine|jarre)(?: de)?\s+)?citronnades?\b/i.test(line));
function hasCocktailSofts(v:Record<string,string>){
 return chopLines(v.drinkOptions).includes('Softs')||v.cocktailSoftProvided==='Oui';
}
// Existing documents that used the former checkbox display the new option as
// checked without changing any saved document until someone edits the options.
export function withLegacyDrinkOptions(v:Record<string,string>){
 const options=new Set(chopLines(v.drinkOptions).flatMap(item=>item==='Eaux plates et gazeuses'?['Eau plate','Eau gazeuse']:[item]));
 if(v.cocktailSoftProvided==='Oui')options.add('Softs');
 if(v.nightInterview==='Non')options.delete('Bar de nuit');
 else if(v.nightInterview==='Oui'||v.nightBar==='Oui')options.add('Bar de nuit');
 const drinkOptions=[...options].join('\n');
 return drinkOptions===(v.drinkOptions||'')?v:{...v,drinkOptions};
}
const hasDrinkOption=(v:Record<string,string>,option:string)=>chopLines(v.drinkOptions).includes(option);
export function nightBarSelected(v:Record<string,string>){return v.nightInterview==='Non'?false:v.nightInterview==='Oui'||hasDrinkOption(v,'Bar de nuit')||v.nightBar==='Oui';}
const answer=(value:string|undefined,legacy:boolean)=>value==='Oui'||value==='Non'?value:legacy?'Oui':'';
export const dietInterviewAnswer=(v:Record<string,string>,internalDetails=false)=>answer(v.dietInterview,internalDetails||dietDetailIds.some(key=>key==='diet'?!!v.diet?.trim():key==='veganCheese'?v.veganCheese==='Oui':Number(v[key])>0));
export const nightInterviewAnswer=(v:Record<string,string>)=>answer(v.nightInterview,nightBarSelected(v)||v.snackEnabled==='Oui');
export const snackBarAnswer=(v:Record<string,string>)=>answer(v.snackBarScheduled,['snackBarTime','snackBarTimeEnd','snackBarPlace'].some(k=>!!v[k]?.trim()));
export const brunchInterviewAnswer=(v:Record<string,string>)=>answer(v.brunchInterview,!!(v.brunchType?.trim()||v.brunch?.trim()));
export function serviceFieldVisible(field:string,v:Record<string,string>,tasting=false,fallbackFormula?:string){
 if((dietDetailIds as readonly string[]).includes(field)&&v.dietInterview==='Non')return false;
 switch(field){
  case 'personalizedFormula':return !tasting;
  case 'optionalMain':case 'optionalSides':return !tasting&&v.personalizedFormula==='Oui';

  case 'snackBarNotes':return !tasting&&snackBarAnswer(v)==='Oui';
  case 'cocktailSoftChoices':return hasCocktailSofts(v);
  case 'cocktailJuiceFlavours':return hasCocktailSofts(v)&&chopLines(v.cocktailSoftChoices).includes('Jus de fruits');
  case 'cocktailSoftOther':return hasCocktailSofts(v)&&chopLines(v.cocktailSoftChoices).includes('Autres');
  case 'welcomeLemonadeStyle':return hasLemonade(v.welcomeFountains);
  case 'extraFountainOrders':return !!v.extraFountains?.trim();
  case 'mojitoFlavour':return chopLines(v.extraFountains).includes(mojitoFountain);
  case 'trouNormandChoice':return v.trouNormandEnabled==='Oui';
  case 'trouNormandCustom':return v.trouNormandEnabled==='Oui'&&v.trouNormandChoice==='Sur mesure';
  case 'mignardiseAssortment':case 'mignardiseComment':return false;
  case 'champenoiseFlavour':return chopLines(v.extraFountains).some(isChampenoiseFountain);
  case 'cocktailLemonadeStyle':return hasLemonade(v.soft)||hasLemonade(v.extraFountains);
  case 'welcomeTeaFlavour':return chopLines(v.welcomeFountains).includes('Thé glacé');
  case 'extraBites':return v.extraBitesEnabled==='Oui';
  case 'doubledBites':return v.doubledBitesEnabled==='Oui';
  case 'wineColours':case 'cocktailWineProvided':case 'cocktailWineNotes':return v.cocktailWine==='Oui';
  case 'cocktailChampagneOther':return v.cocktailChampagne==='Autre';
  case 'entremetsNotes':return isEntremetsDessert(v.dessert||'');
  case 'macaronFlavours':return isMacaronDessert(v.dessert||'');
  case 'dessertChampagneOther':return v.dessertChampagne==='Autre';
  case 'starterOptionEnabled':return !tasting&&!starterInFormula(v,fallbackFormula);
  case 'amuseOptionEnabled':return !tasting;
  case 'optionalStarter':return tasting||(!starterInFormula(v,fallbackFormula)&&v.starterOptionEnabled==='Oui');
  case 'optionalAmuse':return tasting||v.amuseOptionEnabled==='Oui';
  case 'veganCheeseCount':return v.veganCheese==='Oui';
  case 'dinnerWineSupplier':case 'dinnerWineColours':case 'dinnerWineNotes':return v.dinnerWine==='Oui';
  case 'dinnerWaterSupplier':return v.dinnerWater==='Oui';
  case 'brunchType':case 'brunch':return v.brunchInterview!=='Non';
  case 'snackEnabled':return v.nightInterview!=='Non';
  case 'snackChoices':return v.nightInterview!=='Non'&&v.snackEnabled==='Oui';
  case 'nightLongDrinks':return nightInterviewAnswer(v)==='Oui';
  case 'nightDrink1':case 'nightDrink2':case 'nightDrink3':return nightInterviewAnswer(v)==='Oui'&&v.nightLongDrinks==='Oui';
  case 'nightAlcoholSupplier':return nightInterviewAnswer(v)==='Oui';
  case 'nightService':case 'nightBarNotes':case 'nightProvidedByCouple':return nightBarSelected(v);
  case 'cocktailBarNotes':return hasDrinkOption(v,'Bar à cocktails');
  case 'beerBarNotes':return hasDrinkOption(v,'Bar à bières');
  case 'beerTapNotes':return hasDrinkOption(v,'Tireuse à bière');
  default:return true;
 }
}
export const cocktailSelection=(v:Record<string,string>)=>[...new Set([
 ...chopLines(v.bites),...(v.extraBitesEnabled==='Oui'?chopLines(v.extraBites):[]),
])];
export const doubledCocktailSelection=(v:Record<string,string>)=>v.doubledBitesEnabled==='Oui'
 ?chopLines(v.doubledBites).filter(x=>cocktailSelection(v).includes(x)):[];
export function activeServiceValues(values:Record<string,string>,tasting=false,fallbackFormula?:string){
 const v={...withLegacyDrinkOptions(values)};
 if(nightBarSelected(v))v.nightBar='Oui';
 else if(v.nightInterview==='Non')delete v.nightBar;
 delete v.cocktailSoftProvided;
 for(const label of Object.keys(serviceDependencies))if(!serviceFieldVisible(label,values,tasting,fallbackFormula))delete v[label];
 if(!serviceFieldVisible('starterOptionEnabled',values,tasting,fallbackFormula))delete v.starterOptionEnabled;
 if(tasting)delete v.amuseOptionEnabled;
 if(chopLines(v.extraFountains).some(isChampenoiseFountain)){
  if(!v.champenoiseFlavour){const inferred=inferredChampenoiseFlavour(v);if(inferred)v.champenoiseFlavour=inferred;}
  v.extraFountains=[...new Set(chopLines(v.extraFountains).map(item=>isChampenoiseFountain(item)?champenoiseFountain:item))].join('\n');
 }
 if(tasting)delete v.personalizedFormula;
 // A selected supplement may later become included in the amended base meal.
 // Keep its stored choice, but never count it twice in recaps/production.
 if(v.optionalMain){
  const card=menuSelectionFor('main',v.formula&&v.formula!=='À définir'?v.formula:fallbackFormula||'');
  const included=card.mode==='catalog'?card.groups.flatMap(g=>g.items):[];
  v.optionalMain=chopLines(v.optionalMain).filter(item=>!included.includes(item)&&!chopLines(v.main).includes(item)).join('\n');
 }
 if(v.optionalSides)v.optionalSides=chopLines(v.optionalSides).filter(item=>!chopLines(v.sides).includes(item)).join('\n');
 if(v.doubledBites)v.doubledBites=doubledCocktailSelection(values).join('\n');
 if(Object.hasOwn(values,'childMenus')){delete v.childMenuCount;delete v.childMenuDetails;}
 if(v.dessertByCouple!=='Oui')delete v.dessertByCouple;
 return v;
}
