export const bookStages = ['mairie','ceremony','photo','welcome','cocktail','stationTime','dinner','starterTime','mainTime','cheeseTime','cakeTime','dance','night','brunchTime','snackBarTime','cocktailDrinks','stationTime2','stationTime3','amuseTime','trouNormandTime'] as const;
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
export const entremetsDessert='Entremets';
export const dessertBar='Bar à desserts : un entremets et deux desserts individuels';
export const dessertOptionLabel=(item:string)=>item===dessertBar?'Bar à desserts : 1 entremets + 2 desserts individuels':item;
export const isEntremetsDessert=(value:string)=>value.split(/\r?\n/).some(item=>item.trim().toLowerCase()===entremetsDessert.toLowerCase());
export const isMacaronDessert=(value:string)=>value.split(/\r?\n/).some(line=>/(?:pi[eè]ces? mont[eé]es?|pyramides?).*macarons?/i.test(line));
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
export type Diet = typeof dietTypes[number];
export const dietCountFields={
 'Végétarien':'vegetarianMenuCount','Végan':'veganMenuCount','Halal':'halalMenuCount','Casher':'kosherMenuCount',
} as const satisfies Record<Diet,string>;
export const dietCountOrder=['Végétarien','Végan','Halal','Casher'] as const;
export type DietCounts=Record<Diet,string>;
export const dietNumber=(v:string|undefined)=>typeof v==='string'&&/^\d{1,4}$/.test(v)&&Number(v)<=2000?Number(v):undefined;
export function dietTotals(values:Record<string,string>,guests:readonly GuestFood[]=[]):DietCounts{
 return Object.fromEntries(dietCountOrder.map(diet=>{
  const rows=guests.filter((row):row is DietaryGuest=>row.kind==='diet'&&row.diet===diet);
  const existing=dietNumber(values[dietCountFields[diet]]);
  const amount=Math.max(existing??0,rows.length,...rows.map(row=>row.slot??0));
  return [diet,existing!==undefined||amount?String(amount):''];
 })) as DietCounts;
}
export function dietTotal(counts:DietCounts){return dietCountOrder.reduce((n,diet)=>n+(dietNumber(counts[diet])??0),0);}
export function readDietCounts(input:unknown):DietCounts{
 if(typeof input!=='object'||!input||Array.isArray(input))throw new Error('Effectifs des régimes invalides.');
 const obj=input as Record<string,unknown>;
 const rows=dietCountOrder.map(diet=>{
  const raw=obj[diet];
  if(typeof raw!=='string'||(raw!==''&&dietNumber(raw)===undefined))throw new Error('Renseigner de 0 à 2 000 convives par régime.');
  return [diet,String(dietNumber(raw)??0)];
 });
 const counts=Object.fromEntries(rows) as DietCounts;
 if(dietTotal(counts)>2000)throw new Error('Le nombre total de repas spéciaux ne peut pas dépasser 2 000.');
 return counts;
}
export type DietaryGuest = {kind:'diet'; firstName:string; table:string; diet:Diet; slot?:number; meal?:string};
export type AllergyGuest = {kind:'allergy'; firstName:string; table:string; allergen:string; details:string};
export type GuestFood = DietaryGuest | AllergyGuest;
export function validateGuestFood(value:unknown):GuestFood[]{
 const fail=()=>{throw new Error('Vérifier les lignes : prénom et régime ou allergène sont nécessaires. La table et les précisions peuvent être complétées ensuite.')};
 const clean=(value:unknown,max:number):string=>typeof value==='string'&&value.length<=max&&!/[\x00-\x1f\x7f]/.test(value)?value.trim():fail();
 if(!Array.isArray(value)||value.length>guestFoodRowLimit)throw new Error('Le tableau accepte au maximum '+guestFoodRowLimit+' lignes.');
 return value.map((row):GuestFood=>{
  if(!row||typeof row!=='object')return fail();
  const firstName=clean(row.firstName,60),table=clean(row.table,30);
  if(row.kind==='diet'&&dietTypes.includes(row.diet)){
   if(row.slot!==undefined&&(!Number.isInteger(row.slot)||row.slot<1||row.slot>2000))return fail();
   const meal=row.meal===undefined?'':clean(row.meal,230);
   if(!firstName&&(!meal||!row.slot||table))return fail();
   return {kind:'diet',firstName,table,diet:row.diet,...(row.slot===undefined?{}:{slot:row.slot}),...(meal?{meal}:{})};
  }
  if(!firstName)return fail();
  if(row.kind==='allergy'){
   const allergen=clean(row.allergen,90),details=clean(row.details,320);
   if(allergen)return {kind:'allergy',firstName,table,allergen,details};
  }
  return fail();
 });
}

/** Aggregated kitchen summary, without guest names or table numbers. */
export function alternativeMealSummary(guests:readonly GuestFood[]=[],values:Record<string,string>={}){
 if(values.dietInterview==='Non')return '';
 const counts=new Map<string,number>();
 for(const guest of guests)if(guest.kind==='diet'&&guest.meal){
  const key=guest.diet+' · '+guest.meal+(['Halal','Casher'].includes(guest.diet)?' (à confirmer)':'');
  counts.set(key,(counts.get(key)??0)+1);
 }
 return [...counts].map(([key,n])=>n+' × '+key).join(' ; ');
}
