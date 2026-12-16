export type BackupKind='roadbook'|'culinary';
const slugs=new Set(['osmose','symbiose','fusion','infini','flora','gaia','eden','brasero-starter','brasero-premium','brasero-haut-de-gamme','welcome-party','bars-a-food','brunch-banquet','brunch-party','brunch-banquet-party','plateau-grazing']);
const slug=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export function backupFormula(d:{values:Record<string,string>;planningSource?:{formula?:string}}){
 const value=d.values.formula?.trim();
 return value&&value!=='À définir'?value:d.planningSource?.formula?.trim()||value||'À définir';
}
export function backupTemplateKey(kind:BackupKind,formula:string,gaiaVariant?:string){
 if(kind==='roadbook')return 'roadbook';
 const key=slug(formula);
 if(key==='gaia'&&gaiaVariant!==undefined)return gaiaVariant==='symbiose'?'symbiose':gaiaVariant==='vegetale'?'gaia':'culinary-generic';
 return slugs.has(key)?key:'culinary-generic';
}
