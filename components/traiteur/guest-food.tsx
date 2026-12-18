'use client';
import {useId, useState, type FormEvent} from 'react';
import {dietTypes, guestFoodRowLimit, type GuestFood} from '../../lib/book-details';
type Row = {key:string; kind:GuestFood['kind']; firstName:string; table:string; diet:string; allergen:string; details:string};
const empty = (key:string,kind:Row['kind']):Row=>({key,kind,firstName:'',table:'',diet:'',allergen:'',details:''});

export default function GuestFoodEditor({value,onDirty,onSave,disabled}:{value:GuestFood[];onDirty:(dirty:boolean)=>void;onSave:(rows:unknown[])=>Promise<boolean>;disabled:boolean}){
 const uid=useId();
 const [rows,setRows]=useState<Row[]>(()=>value.map((r,i)=>({...empty('initial-'+i,r.kind),...r})));
 const [dirty,setDirty]=useState(false);
 const update=(next:Row[])=>{setRows(next);setDirty(true);onDirty(true)};
 const edit=(key:string,patch:Partial<Row>)=>update(rows.map(r=>r.key===key?{...r,...patch}:r));
 async function submit(e:FormEvent){
  e.preventDefault();
  const saved=await onSave(rows.map(({kind,firstName,table,diet,allergen,details})=>kind==='diet'?{kind,firstName,table,diet}:{kind,firstName,table,allergen,details}));
  if(saved){setDirty(false);onDirty(false)}
 }
 return <form onSubmit={submit}>
  <p>Réservé aux personnes qui gèrent ce dossier. Ces lignes ne figurent pas dans l’espace mariés ni dans le PDF client. Renseignez seulement le prénom et les informations utiles au service.</p>
  {(['diet','allergy'] as const).map(kind=><fieldset key={kind} className="pc-bites">
   <legend>{kind==='diet'?'Spécificités alimentaires':'Allergies alimentaires'}</legend>
   {rows.filter(r=>r.kind===kind).map((r,i)=>{
    const prefix=uid+'-'+r.key;
    return <fieldset className="pc-food-guest" key={r.key}>
     <legend>{kind==='diet'?'Régime':'Allergie'} {i+1}</legend>
     <div className="pc-grid">
      <label htmlFor={prefix+'-name'}>Prénom<input id={prefix+'-name'} required maxLength={60} value={r.firstName} onChange={e=>edit(r.key,{firstName:e.target.value})} disabled={disabled}/></label>
      <label htmlFor={prefix+'-table'}>N° de table<input id={prefix+'-table'} maxLength={30} value={r.table} onChange={e=>edit(r.key,{table:e.target.value})} disabled={disabled}/></label>
      {kind==='diet'?<label htmlFor={prefix+'-diet'}>Régime<select id={prefix+'-diet'} required value={r.diet} onChange={e=>edit(r.key,{diet:e.target.value})} disabled={disabled}><option value="">Choisir…</option>{dietTypes.map(d=><option key={d}>{d}</option>)}</select></label>:<>
       <label htmlFor={prefix+'-allergen'}>Allergène<input id={prefix+'-allergen'} required maxLength={90} value={r.allergen} onChange={e=>edit(r.key,{allergen:e.target.value})} disabled={disabled}/></label>
       <label htmlFor={prefix+'-details'}>Précisions utiles au service<input id={prefix+'-details'} maxLength={320} value={r.details} onChange={e=>edit(r.key,{details:e.target.value})} disabled={disabled}/></label>
      </>}
     </div>
     <button type="button" className="pc-inline" disabled={disabled} onClick={()=>update(rows.filter(x=>x.key!==r.key))}>Retirer la ligne {i+1}</button>
    </fieldset>;
   })}
   <button type="button" disabled={disabled||rows.length>=guestFoodRowLimit} onClick={()=>update([...rows,empty(crypto.randomUUID(),kind)])}>{kind==='diet'?'Ajouter un régime':'Ajouter une allergie'}</button>
  </fieldset>)}
  <button type="submit" className="pc-primary" disabled={disabled||!dirty}>Enregistrer les spécificités et allergies</button>
 </form>;
}
