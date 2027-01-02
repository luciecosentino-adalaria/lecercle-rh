import type {Dossier,PortalState} from './portal.ts';
import type {Fiche} from './fiches-equipe.ts';
import type {ShoppingPlanLine} from './shopping-list.ts';

export type MignardiseLine=ShoppingPlanLine&{recipe:string;catalogVersion:number};
// A short, fixed kitchen assortment. Normalized exact titles only: never infer a
// pastry from "macaron salé", or silently substitute a vegan brownie for a classic.
export const mignardiseOptions=[
 {id:'macarons',label:'Macarons',titles:['Macaron','Macarons','Macaron sucré','Macarons sucrés']},
 {id:'tigres',label:'Tigrés',titles:['Tigré','Tigrés','Tigré au chocolat','Tigrés au chocolat','Tigrés chocolat','Financier tigré','Financiers tigrés']},
 {id:'madeleines',label:'Madeleines',titles:['Madeleine','Madeleines','Madeleines nature']},
 {id:'brownies',label:'Brownies',titles:['Brownie','Brownies','Brownie chocolat','Brownies chocolat','Brownie au chocolat','Brownies au chocolat']},
 {id:'brownies-vegan',label:'Brownies vegan',titles:['Brownie vegan','Brownies vegan','Brownie végétal','Brownies végétaux','Brownie vegan chocolat','Brownies vegan chocolat','Brownie chocolat vegan','Brownies chocolat vegan']},
 {id:'tiramisu-citron',label:'Tiramisu citron',titles:['Tiramisu citron','Tiramisu au citron','Tiramisu citron meringuée','Tiramisu citron meringué','Tiramisu au citron meringué']},
] as const;
export type MignardiseOption=typeof mignardiseOptions[number];
const normalize=(value:string)=>value.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/\s+/g,' ');
const unlinkedPrefix='mignardise-a-relier-';
export const unlinkedMignardise=(recipe:string|undefined)=>typeof recipe==='string'&&recipe.startsWith(unlinkedPrefix);
export const unlinkedRecipe=(option:MignardiseOption)=>unlinkedPrefix+option.id;
export function mignardiseOptionForTitle(title:string){return mignardiseOptions.find(o=>o.titles.some(t=>normalize(t)===normalize(title)));}
export function kitchenMignardiseChoices(catalog:{items:Pick<Fiche,'id'|'title'>[]}){
 return mignardiseOptions.map(option=>{
  const matches=catalog.items.filter(f=>mignardiseOptionForTitle(f.title)?.id===option.id);
  return {id:option.id,label:option.label,recipe:matches.length===1?matches[0].id:null,ambiguous:matches.length>1};
 });
}
export function mignardiseOptionForLine(line:Pick<MignardiseLine,'recipe'|'label'>){
 return mignardiseOptions.find(o=>unlinkedRecipe(o)===line.recipe)??mignardiseOptionForTitle(line.label);
}
export const mignardiseKitchenRoles=['Responsable','Cuisine','Chef','Chef leader'] as const;
export const kitchenMignardiseEnabled=(d:Dossier)=>d.values.mignardisesEnabled==='Oui';
export const bookedMignardises=(d:Dossier)=>d.status==='confirmed'&&!!d.goAt&&!!d.eventId&&kitchenMignardiseEnabled(d);
export const baseRecipeIds=(d:Dossier)=>new Set((d.productionPlan??[]).flatMap(p=>p.recipe?[p.recipe]:[]));
export function effectiveMignardises(d:Dossier){
 const covered=baseRecipeIds(d);
 return kitchenMignardiseEnabled(d)?(d.mignardisePlan??[]).filter(p=>!covered.has(p.recipe)):[];
}
export function planWithMignardises(d:Dossier){return [...(d.productionPlan??[]),...effectiveMignardises(d)];}
const prefix=(d:Dossier)=>'traiteur-prod-'+d.id+'-mignardise-';
const equal=(a:MignardiseLine,b:MignardiseLine)=>a.recipe===b.recipe&&a.catalogVersion===b.catalogVersion&&a.quantity===b.quantity&&a.unit===b.unit&&a.label===b.label;

export function validateMignardisePlan(d:Dossier,raw:unknown,catalog:{version:number;items:Fiche[]}):MignardiseLine[]{
 if(!Array.isArray(raw)||raw.length>80)throw Error('Sélection de mignardises invalide.');
 const seen=new Set<string>(),chosen=new Map<string,boolean>(),covered=baseRecipeIds(d),options=kitchenMignardiseChoices(catalog);
 return raw.map(line=>{
  if(!line||typeof line!=='object'||typeof line.recipe!=='string'||seen.has(line.recipe))throw Error('Chaque fiche ne peut figurer qu’une fois.');
  seen.add(line.recipe);
  if(!Number.isFinite(line.quantity)||line.quantity<=0||line.quantity>1e7||typeof line.unit!=='string'||!line.unit.trim()||line.unit.trim().length>80)throw Error('Indiquer une quantité et une unité valides pour chaque fiche.');
  const old=d.mignardisePlan?.find(p=>p.recipe===line.recipe&&p.catalogVersion===line.catalogVersion);
  // Retain already pinned historical fiches (including off-list items). New
  // lines must match one of the six options, or be explicitly pending a fiche.
  const fiche=catalog.items.find(f=>f.id===line.recipe&&line.catalogVersion===catalog.version);
  const missing=mignardiseOptions.find(o=>unlinkedRecipe(o)===line.recipe&&line.catalogVersion===0);
  const selected=options.find(o=>o.recipe===fiche?.id);
  if(!old&&!selected&&!missing)throw Error('Fiche inconnue, hors assortiment ou catalogue modifié. Actualiser le catalogue.');
  if(!old&&missing&&options.some(o=>o.id===missing.id&&o.recipe))throw Error('La fiche est désormais disponible. Actualiser le catalogue pour l’associer.');
  const choice=old?mignardiseOptionForLine(old):missing??mignardiseOptions.find(o=>o.id===selected?.id);
  // Multiple previously persisted variants are not rewritten on upgrade. A
  // newly added line cannot duplicate any existing choice.
  if(choice&&chosen.has(choice.id)&&(!old||chosen.get(choice.id)))throw Error('Chaque choix de mignardises ne peut figurer qu’une fois.');
  if(choice)chosen.set(choice.id,!old||chosen.get(choice.id)===true);
  const result={recipe:line.recipe,catalogVersion:line.catalogVersion,label:old?.label??missing?.label??fiche!.title,quantity:line.quantity,unit:line.unit.trim()};
  if(covered.has(result.recipe)&&(!old||!equal(old,result)))throw Error('Cette fiche est déjà incluse au GO : ne pas la compter deux fois.');
  return result;
 });
}

export function syncMignardiseProduction(s:PortalState,d:Dossier,{protectCompleted=false}:{protectCompleted?:boolean}={}){
 const previous=s.production.filter(p=>p.id.startsWith(prefix(d))&&p.event===d.eventId);
 const next=effectiveMignardises(d).map(p=>{
  const id=prefix(d)+p.recipe;
  const old=previous.find(x=>x.id===id);
  const same=old&&old.recipe===p.recipe&&old.catalogVersion===p.catalogVersion&&old.quantity===p.quantity&&old.unit===p.unit&&old.label===p.label;
  return {...p,id,event:d.eventId!,done:same?old.done:false,doneBy:same?old.doneBy:null};
 });
 if(protectCompleted&&previous.some(old=>old.done&&!next.some(p=>p.id===old.id&&p.done)))throw Error('Une préparation est déjà terminée. La décocher dans la production avant de modifier sa quantité ou de la retirer.');
 s.production=[...s.production.filter(p=>!previous.includes(p)),...next];
}
