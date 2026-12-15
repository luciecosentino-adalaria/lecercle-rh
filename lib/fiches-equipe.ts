export type Fiche={id:string;page:number;title:string;category:string;yield:string;prepTime:string;ingredients:{type:string;name:string;quantity:string;unit:string;comment:string}[];steps:{kind:string;text:string}[];ovenNotes:string[];reviewNotes:string[]};

const clean=(v:unknown,n:number)=>{const s=typeof v==='string'?v.normalize('NFC').trim():typeof v==='number'?String(v):'';if(s.length>n||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s))throw Error('Texte technique trop long ou invalide.');return s;};
const arr=(v:unknown,max:number):any[]=>{if(!Array.isArray(v)||v.length>max)throw Error('Liste technique invalide.');return v;};
export function cleanFiches(value:unknown):Fiche[]{
 const ids=new Set<string>();
 const source=Array.isArray(value)?value:[];if(!source.length||source.length>150)throw Error('Le fichier doit contenir de 1 à 150 fiches.');
 return source.map(raw=>{
  if(!raw||typeof raw!=='object')throw Error('Fiche invalide.');
  const id=clean(raw.id,80),title=clean(raw.title,150);
  if(!/^[a-z0-9-]+$/.test(id)||ids.has(id)||!title||!Number.isInteger(raw.page)||raw.page<1||raw.page>300)throw Error('Identifiant, titre ou page invalide.');
  ids.add(id);
  const ingredients=arr(raw.ingredients,100).map(i=>({type:i?.type==='section'?'section':'ingredient',name:clean(i?.name,250),quantity:clean(i?.quantity,80),unit:clean(i?.unit,90),comment:clean(i?.comment,450)})).filter(i=>i.name);
  const steps=arr(raw.steps,100).map(i=>typeof i==='string'?{kind:'step',text:clean(i,1000)}:{kind:(i?.kind??i?.type)==='section'?'section':'step',text:clean(i?.text??i?.instruction,1000)}).filter(i=>i.text);
  if(!ingredients.length||!steps.length)throw Error('Une fiche ne contient pas les ingrédients et les étapes : '+title);
  return {id,page:raw.page,title,category:clean(raw.category,90)||'Fiches techniques',yield:clean(raw.yield,130),prepTime:clean(raw.prepTime,130),ingredients,steps,
   ovenNotes:arr(raw.ovenNotes&&!Array.isArray(raw.ovenNotes)?raw.ovenNotes.lines??[]:raw.ovenNotes??[],25).map(x=>clean(x,700)).filter(Boolean),reviewNotes:arr(raw.reviewNotes??[],25).map(x=>clean(x,700)).filter(Boolean)};
 });
}
