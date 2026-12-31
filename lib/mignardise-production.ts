import type {Dossier,PortalState} from './portal.ts';
import type {Fiche} from './fiches-equipe.ts';
import type {ShoppingPlanLine} from './shopping-list.ts';

export type MignardiseLine=ShoppingPlanLine&{recipe:string;catalogVersion:number};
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
 const seen=new Set<string>(),covered=baseRecipeIds(d);
 return raw.map(line=>{
  if(!line||typeof line!=='object'||typeof line.recipe!=='string'||seen.has(line.recipe))throw Error('Chaque fiche ne peut figurer qu’une fois.');
  seen.add(line.recipe);
  if(!Number.isFinite(line.quantity)||line.quantity<=0||line.quantity>1e7||typeof line.unit!=='string'||!line.unit.trim()||line.unit.trim().length>80)throw Error('Indiquer une quantité et une unité valides pour chaque fiche.');
  const old=d.mignardisePlan?.find(p=>p.recipe===line.recipe&&p.catalogVersion===line.catalogVersion);
  // Keep the exact pinned fiche for an existing selection, even if the current catalogue changed.
  const fiche=catalog.items.find(f=>f.id===line.recipe&&line.catalogVersion===catalog.version);
  if(!old&&!fiche)throw Error('Fiche inconnue ou catalogue modifié. Actualiser le catalogue.');
  const result={recipe:line.recipe,catalogVersion:line.catalogVersion,label:old?.label??fiche!.title,quantity:line.quantity,unit:line.unit.trim()};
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
