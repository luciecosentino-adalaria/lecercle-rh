import {env} from 'cloudflare:workers';
import type {Fiche} from './fiches-equipe';
export async function catalog(){
 const r=await env.DB.prepare('SELECT version,payload FROM fiches_equipe_catalog ORDER BY version DESC LIMIT 1').first<{version:number;payload:string}>();
 if(!r)throw Error('Catalogue absent.');
 return {version:r.version,items:JSON.parse(r.payload) as Fiche[]};
}
