export const childAgeBands=['3–9 ans','9–14 ans'] as const;
export const childMealChoices=['Menu des adultes en petite portion','Burger-frites','Fish and chips','Nuggets-frites'] as const;
type ChildAge=typeof childAgeBands[number];
type ChildMeal=typeof childMealChoices[number];
export type ChildMenuRow={age:ChildAge;meal:ChildMeal;quantity:number};
export const childMenuKey=(row:ChildMenuRow)=>row.age+' · '+row.meal;
export const formatChildMenus=(rows:readonly ChildMenuRow[])=>rows.map(row=>childMenuKey(row)+' × '+row.quantity).join('\n');
export const childMenuTotal=(rows:readonly ChildMenuRow[])=>rows.reduce((n,row)=>n+row.quantity,0);

export function parseChildMenuRow(age:string,meal:string,count:string):ChildMenuRow {
 if(!(childAgeBands as readonly string[]).includes(age)||!(childMealChoices as readonly string[]).includes(meal)){
  throw Error('Choisir une tranche d’âge et un menu enfant.');
 }
 if(!/^\d{1,4}$/.test(count)||Number(count)<1||Number(count)>2000){
  throw Error('Indiquer un nombre entier de portions compris entre 1 et 2 000.');
 }
 return {age:age as ChildAge,meal:meal as ChildMeal,quantity:Number(count)};
}

export function readChildMenus(value:string):ChildMenuRow[]{
 const lines=value.trim()?value.trim().split(/\r?\n/):[];
 const seen=new Set<string>();
 const rows=lines.map(line=>{
  const match=line.match(/^(.+) · (.+) × (\d{1,4})$/);
  if(!match)throw Error('Ligne de menu enfant invalide.');
  const row=parseChildMenuRow(match[1],match[2],match[3]),key=childMenuKey(row);
  if(seen.has(key))throw Error('Une ligne existe déjà pour ce menu et cette tranche d’âge.');
  seen.add(key);
  return row;
 });
 if(childMenuTotal(rows)>2000)throw Error('Le nombre total de menus enfants ne peut pas dépasser 2 000.');
 return rows;
}

// Legacy mixed choices stay readable, but new choices use one menu for both age bands.
export function childMenuEditor(rows:readonly ChildMenuRow[]){
 const mixed=new Set(rows.map(row=>row.meal)).size>1;
 const meal=mixed?'':rows[0]?.meal??'';
 const counts=childAgeBands.map(age=>mixed?'':String(rows.find(row=>row.age===age)?.quantity??'')) as [string,string];
 return {mixed,meal,counts};
}

export function setChildMenuPortions(_rows:readonly ChildMenuRow[],meal:string,counts:readonly [string,string]){
 if(!(childMealChoices as readonly string[]).includes(meal))throw Error('Choisir un menu enfant.');
 const replacement=childAgeBands.flatMap((age,i)=>{
  const value=counts[i].trim();
  return value===''||value==='0'?[]:[parseChildMenuRow(age,meal,value)];
 });
 return readChildMenus(formatChildMenus(replacement));
}
