import {env} from 'cloudflare:workers';
import type {Fiche} from './fiches-equipe';
import {buildShoppingList,type ShoppingPlanLine} from './shopping-list';

export async function shoppingListForPlan(plan: readonly ShoppingPlanLine[]) {
 const versions = [...new Set(plan.flatMap(line =>
  !line.purchased && Number.isSafeInteger(line.catalogVersion) && line.catalogVersion!>0 ? [line.catalogVersion!] : []
 ))];
 const catalogues = new Map<number, Fiche[]>();
 if(versions.length){
  const marks = versions.map(()=>'?').join(',');
  const rows = await env.DB.prepare('SELECT version,payload FROM fiches_equipe_catalog WHERE version IN ('+marks+')').bind(...versions).all<{version:number;payload:string}>();
  for(const row of rows.results)catalogues.set(row.version,JSON.parse(row.payload) as Fiche[]);
 }
 return buildShoppingList(plan,catalogues);
}
