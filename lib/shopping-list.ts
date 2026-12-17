import type {Fiche} from './fiches-equipe';

export type ShoppingPlanLine = {
 label: string;
 unit: string;
 quantity: number;
 recipe?: string;
 catalogVersion?: number;
 purchased?: boolean;
};

type Amount = {label: string; quantity: number; unit: string};
type Review = {piece: string; item: string; detail: string};
export type ShoppingList = {ingredients: Amount[]; purchases: Amount[]; review: Review[]};

const aliases: Record<string, [string, number]> = {
 g:['g',1], gr:['g',1], gramme:['g',1], grammes:['g',1], kg:['g',1000], kilogramme:['g',1000], kilogrammes:['g',1000],
 ml:['ml',1], cl:['ml',10], dl:['ml',100], l:['ml',1000], litre:['ml',1000], litres:['ml',1000],
 piece:['pièces',1], pieces:['pièces',1], portion:['portions',1], portions:['portions',1],
 personne:['portions',1], personnes:['portions',1], convive:['portions',1], convives:['portions',1],
 bouchee:['pièces',1], bouchees:['pièces',1], 'pieces cocktail':['pièces',1],
 fontaine:['fontaines',1], fontaines:['fontaines',1], plaque:['plaques',1], plaques:['plaques',1],
 verrine:['verrines',1], verrines:['verrines',1], botte:['bottes',1], bottes:['bottes',1],
 feuille:['feuilles',1], feuilles:['feuilles',1], gousse:['gousses',1], gousses:['gousses',1],
 brin:['brins',1], brins:['brins',1], cas:['c. à soupe',1], 'c. a soupe':['c. à soupe',1],
 cac:['c. à café',1], 'c. a cafe':['c. à café',1],
};

const key = (value: string) => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
const unit = (value: string) => Object.hasOwn(aliases,key(value)) ? aliases[key(value)] : undefined;
const digits = /^\d+(?:[.,]\d+)?$/;
function positive(value: string) {
 const text=value.trim();
 if(!digits.test(text))return;
 const result=Number(text.replace(',','.'));
 if(Number.isFinite(result)&&result>0)return result;
}

function readYield(raw: string) {
 const parts=raw.trim().match(/^(\d+(?:[.,]\d+)?)\s*([\p{L}. ]+)$/u);
 if (!parts) return;
 const quantity=positive(parts[1]), measure=unit(parts[2]);
 if (quantity&&measure&&Number.isFinite(quantity*measure[1]))return {quantity:quantity*measure[1],unit:measure[0]};
}

export function buildShoppingList(plan: readonly ShoppingPlanLine[], versions: ReadonlyMap<number, readonly Fiche[]>): ShoppingList {
 const ingredients=new Map<string,Amount>(), purchases=new Map<string,Amount>();
 const review: Review[]=[];
 const catalogue=new Map([...versions].map(([version,fiches])=>[version,new Map(fiches.map(fiche=>[fiche.id,fiche]))]));
 const add=(bucket: Map<string,Amount>,label:string,quantity:number,measure:string)=>{
  const id=key(label)+'\0'+measure;
  const line=bucket.get(id);
  if(line)line.quantity+=quantity;
  else bucket.set(id,{label,quantity,unit:measure});
 };

 for(const line of plan){
  const piece=line.label;
  const flag=(item: string,detail: string)=>review.push({piece,item,detail});
  if(!Number.isFinite(line.quantity)||line.quantity<=0||!line.unit.trim()){
   flag(piece,'Quantité de la ligne ou unité à renseigner.');
   continue;
  }
  const measure=unit(line.unit);
  if(line.purchased){
   add(purchases,piece,line.quantity*(measure?.[1]??1),measure?.[0]??line.unit.trim());
   continue;
  }
  const recipes=catalogue.get(line.catalogVersion??0);
  const fiche=recipes?.get(line.recipe??'');
  if(!fiche||!recipes){
   flag(piece,'Version de fiche introuvable. Vérifier la fiche du plan.');
   continue;
  }

  let visited=0;
  let limitReported=false;
  const expand=(recipe:Fiche,quantity:number,measure:[string,number]|undefined,requestedUnit:string,parents:string[])=>{
   if(++visited>500||parents.length>=20){
    if(!limitReported)flag(recipe.title,'Sous-recettes trop nombreuses ou trop imbriquées. Vérifier le détail.');
    limitReported=true;
    return;
   }
   if(parents.includes(recipe.id)){
    flag(recipe.title,'Boucle entre les sous-recettes.');
    return;
   }
   const batch=readYield(recipe.yield);
   if(!batch||!measure||batch.unit!==measure[0]){
    flag(recipe.title,'Rendement « '+(recipe.yield||'non renseigné')+' » à vérifier pour '+quantity+' '+requestedUnit+'.');
    return;
   }
   const factor=quantity*measure[1]/batch.quantity;
   if(!Number.isFinite(factor)||factor<=0){
    flag(recipe.title,'Facteur de conversion à vérifier.');
    return;
   }
   for(const ingredient of recipe.ingredients){
    if(ingredient.type==='section')continue;
    const value=positive(ingredient.quantity), ingredientUnit=unit(ingredient.unit);
    const scaled=value===undefined?undefined:value*factor;
    if(scaled===undefined||!ingredientUnit||!Number.isFinite(scaled*ingredientUnit[1])||scaled<=0){
     flag(ingredient.name,'Dosage de la fiche « '+recipe.title+' » à vérifier ('+[ingredient.quantity,ingredient.unit].filter(Boolean).join(' ')+').');
     continue;
    }
    if(ingredient.homemade){
     const linked=recipes.get(ingredient.recipeId??'');
     if(linked)expand(linked,scaled,ingredientUnit,ingredient.unit,[...parents,recipe.id]);
     else flag(ingredient.name,'Associer la fiche de cette préparation maison.');
    }else{
     add(ingredients,ingredient.name,scaled*ingredientUnit[1],ingredientUnit[0]);
    }
   }
  };
  expand(fiche,line.quantity,measure,line.unit,[]);
 }
 const sorted=(items: Map<string,Amount>)=>[...items.values()].map(item=>{
  if(item.quantity>=1000&&['g','ml'].includes(item.unit))return {...item,quantity:item.quantity/1000,unit:item.unit==='g'?'kg':'L'};
  return item;
 }).sort((a,b)=>a.label.localeCompare(b.label,'fr'));
 return {ingredients:sorted(ingredients),purchases:sorted(purchases),review};
}
