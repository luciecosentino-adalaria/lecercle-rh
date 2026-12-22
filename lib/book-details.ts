export const bookStages = ['mairie','ceremony','photo','welcome','cocktail','stationTime','dinner','starterTime','mainTime','cheeseTime','cakeTime','dance','night','brunchTime'] as const;
export type BookStage = typeof bookStages[number];
export const isBookStage = (id:string):id is BookStage => (bookStages as readonly string[]).includes(id);
export function bookHours(values:Record<string,string>, id:string, french=false) {
 const begin=values[id]||'', end=values[id+'End']||'';
 const time=(v:string)=>french?v.replace(':',' h '):v;
 if (!end) return time(begin);
 const overnight=begin&&end<begin?' (J+1)':'';
 return begin?`${time(begin)} – ${time(end)}${overnight}`:`Fin : ${time(end)}`;
}

export const chouxDessert='Pièce montée de choux et nougatine';
export const chouxFlavours=['Vanille','Chocolat','Praliné','Passion','Framboise'] as const;
export const maxChouxFlavours=2;
export const isChouxDessert=(value:string)=>value.split(/\r?\n/).some(line=>/pi[eè]ces? mont[eé]es?/.test(line.toLowerCase())&&!/macaron/.test(line.toLowerCase()));
export const hasCakeInspiration=(value:string)=>/(?:^|\b)(?:layer|nude|wedding)[\s-]+cakes?\b/i.test(value);
export const chouxText=(values:Record<string,string>)=>isChouxDessert(values.dessert||'')?values.chouxFlavours||'':'';
export function canonicalChouxFlavours(value:string,previous=''){
 const choices=[...new Set(value.split('\n').map(s=>s.trim()).filter(Boolean))];
 if(choices.some(choice=>!(chouxFlavours as readonly string[]).includes(choice)))throw new Error('Choisir les arômes de choux proposés.');
 const old=new Set(previous.split('\n').map(s=>s.trim()).filter(Boolean));
 // Ne pas effacer d’office les anciens choix ; permettre de les réduire.
 if(choices.length>maxChouxFlavours&&!choices.every(choice=>old.has(choice)))throw new Error('Choisir deux arômes de choux maximum.');
 return chouxFlavours.filter(choice=>choices.includes(choice)).join('\n');
}

export const dietTypes=['Halal','Casher','Végétarien','Végan'] as const;
export const guestFoodRowLimit=80;
type Diet = typeof dietTypes[number];
export type DietaryGuest = {kind:'diet'; firstName:string; table:string; diet:Diet};
export type AllergyGuest = {kind:'allergy'; firstName:string; table:string; allergen:string; details:string};
export type GuestFood = DietaryGuest | AllergyGuest;
export function validateGuestFood(value:unknown):GuestFood[]{
 const fail=()=>{throw new Error('Vérifier les lignes : prénom et régime ou allergène sont nécessaires. La table et les précisions peuvent être complétées ensuite.')};
 const clean=(value:unknown,max:number):string=>typeof value==='string'&&value.length<=max&&!/[\x00-\x1f\x7f]/.test(value)?value.trim():fail();
 if(!Array.isArray(value)||value.length>guestFoodRowLimit)throw new Error('Le tableau accepte au maximum '+guestFoodRowLimit+' lignes.');
 return value.map((row):GuestFood=>{
  if(!row||typeof row!=='object')return fail();
  const firstName=clean(row.firstName,60),table=clean(row.table,30);
  if(!firstName)return fail();
  if(row.kind==='diet'&&dietTypes.includes(row.diet))return {kind:'diet',firstName,table,diet:row.diet};
  if(row.kind==='allergy'){
   const allergen=clean(row.allergen,90),details=clean(row.details,320);
   if(allergen)return {kind:'allergy',firstName,table,allergen,details};
  }
  return fail();
 });
}
