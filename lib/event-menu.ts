/** Fields in service order. A dependent choice can be kept for later edits without
 * appearing in the customer's recap or in production when its parent is off. */
export const serviceChoiceOptions:Partial<Record<string,readonly string[]>>={
 cocktailWine:['Oui','Non'], extraBitesEnabled:['Oui','Non'], doubledBitesEnabled:['Oui','Non'],
 dinnerWine:['Oui','Non'], dinnerWater:['Oui','Non'], cheeseWine:['Oui','Non'],
 cocktailChampagne:['Non','Champagne','Crémant','Prosecco','Autre'],
 dessertChampagne:['Non','Champagne','Crémant','Prosecco','Autre'],
 dinnerWineSupplier:['Le Cercle','Les mariés'], dinnerWaterSupplier:['Le Cercle','Les mariés'],
 welcomeLemonadeStyle:['Classique','Version limonade'],cocktailLemonadeStyle:['Classique','Version limonade'],
 nightBar:['Oui','Non'], nightService:['Autonome','Serveur'], nightAlcoholSupplier:['Les mariés','Le Cercle'],
};
export const serviceSections=[
 {title:'Formule du devis',ids:['formula','customTitle','customDetails']},
 {title:'Welcomer · accueil',ids:['welcomeFountains','welcomeLemonadeStyle','welcomeTeaFlavour','welcomeOther']},
 {title:'Cocktail',ids:['bites','extraBitesEnabled','extraBites','doubledBitesEnabled','doubledBites','station','cocktailWine','wineColours','cocktailWineProvided','soft','cocktailSoftProvided','cocktailSoftChoices','cocktailJuiceFlavours','cocktailSoftOther','wine','extraFountains','cocktailLemonadeStyle','drinkOptions','cocktailChampagne','cocktailChampagneOther']},
 {title:'Repas',ids:['starter','main','sides','childMenuCount','childMenuDetails','vegetarianMenuCount','veganMenuCount','allergyGuestCount','dinnerWine','dinnerWineSupplier','dinnerWineColours','dinnerWater','dinnerWaterSupplier']},
 {title:'Fromage',ids:['cheese','cheeseWine']},
 {title:'Dessert',ids:['dessertByCouple','dessert','dessertFlavour','chouxFlavours','dessertChampagne','dessertChampagneOther']},
 {title:'Bar de nuit',ids:['nightBar','nightService','nightAlcoholSupplier']},
 {title:'Brunch et précisions',ids:['brunch','portions','diet']},
] as const;
export const serviceFields=serviceSections.flatMap(s=>[...s.ids]);
export const serviceDependencies:Record<string,string[]>={
 welcomeTeaFlavour:['welcomeFountains'],welcomeLemonadeStyle:['welcomeFountains'],cocktailLemonadeStyle:['soft','extraFountains'],extraBites:['extraBitesEnabled'],
 doubledBites:['doubledBitesEnabled','extraBitesEnabled','extraBites','bites'],
 cocktailSoftChoices:['cocktailSoftProvided'],cocktailJuiceFlavours:['cocktailSoftProvided','cocktailSoftChoices'],cocktailSoftOther:['cocktailSoftProvided','cocktailSoftChoices'],
 wineColours:['cocktailWine'],cocktailWineProvided:['cocktailWine'],cocktailChampagneOther:['cocktailChampagne'],
 dinnerWineSupplier:['dinnerWine'],dinnerWineColours:['dinnerWine'],dinnerWaterSupplier:['dinnerWater'],
 dessertChampagneOther:['dessertChampagne'],nightService:['nightBar'],nightAlcoholSupplier:['nightBar'],
};
export const chopLines=(value='')=>[...new Set(value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];

// Keep former labels (for example « jarre citronnade ») usable without rewriting records.
const hasLemonade=(value:string|undefined)=>chopLines(value).some(line=>/^(?:(?:fontaine|jarre)(?: de)?\s+)?citronnades?\b/i.test(line));
export function serviceFieldVisible(field:string,v:Record<string,string>){
 switch(field){
  case 'cocktailSoftChoices':return v.cocktailSoftProvided==='Oui';
  case 'cocktailJuiceFlavours':return v.cocktailSoftProvided==='Oui'&&chopLines(v.cocktailSoftChoices).includes('Jus de fruits');
  case 'cocktailSoftOther':return v.cocktailSoftProvided==='Oui'&&chopLines(v.cocktailSoftChoices).includes('Autres');
  case 'welcomeLemonadeStyle':return hasLemonade(v.welcomeFountains);
  case 'cocktailLemonadeStyle':return hasLemonade(v.soft)||hasLemonade(v.extraFountains);
  case 'welcomeTeaFlavour':return chopLines(v.welcomeFountains).includes('Thé glacé');
  case 'extraBites':return v.extraBitesEnabled==='Oui';
  case 'doubledBites':return v.doubledBitesEnabled==='Oui';
  case 'wineColours':case 'cocktailWineProvided':return v.cocktailWine==='Oui';
  case 'cocktailChampagneOther':return v.cocktailChampagne==='Autre';
  case 'dessertChampagneOther':return v.dessertChampagne==='Autre';
  case 'dinnerWineSupplier':case 'dinnerWineColours':return v.dinnerWine==='Oui';
  case 'dinnerWaterSupplier':return v.dinnerWater==='Oui';
  case 'nightService':case 'nightAlcoholSupplier':return v.nightBar==='Oui';
  default:return true;
 }
}
export const cocktailSelection=(v:Record<string,string>)=>[...new Set([
 ...chopLines(v.bites),...(v.extraBitesEnabled==='Oui'?chopLines(v.extraBites):[]),
])];
export const doubledCocktailSelection=(v:Record<string,string>)=>v.doubledBitesEnabled==='Oui'
 ?chopLines(v.doubledBites).filter(x=>cocktailSelection(v).includes(x)):[];
export function activeServiceValues(values:Record<string,string>){
 const v={...values};
 for(const label of Object.keys(serviceDependencies))if(!serviceFieldVisible(label,values))delete v[label];
 if(v.doubledBites)v.doubledBites=doubledCocktailSelection(values).join('\n');
 if(v.dessertByCouple!=='Oui')delete v.dessertByCouple;
 return v;
}
