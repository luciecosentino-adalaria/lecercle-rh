'use client';
import {useId, useState, type FormEvent} from 'react';
import {dietCountOrder,dietNumber,dietTotal,dietTotals,guestFoodRowLimit,type Diet,type DietCounts,type DietaryGuest,type AllergyGuest,type GuestFood} from '../../lib/book-details';
import {alternativeMealOptions} from '../../lib/menu-selections';
type AllergyRow=AllergyGuest&{key:string};
type DietRows=Record<number,{firstName:string;table:string;meal?:string}>;
const empty={firstName:'',table:'',meal:''};

function initialDietRows(value:GuestFood[]){
 return Object.fromEntries(dietCountOrder.map(diet=>{
  const items=value.filter((r):r is DietaryGuest=>r.kind==='diet'&&r.diet===diet);
  const slots:DietRows={};
  for(const r of items)if(r.slot&&!slots[r.slot])slots[r.slot]=r;
  let next=1;
  for(const r of items)if(!r.slot||slots[r.slot]!==r){while(slots[next])next++;slots[next++]=r;}
  return [diet,slots];
 })) as Record<Diet,DietRows>;
}

export default function GuestFoodEditor({value,values,onDirty,onSave,disabled}:{value:GuestFood[];values:Record<string,string>;onDirty:(dirty:boolean)=>void;onSave:(rows:unknown[],counts?:DietCounts)=>Promise<boolean>;disabled:boolean}){
 const uid=useId();
 const [details,setDetails]=useState(()=>initialDietRows(value));
 const [counts,setCounts]=useState(()=>dietTotals(values,value));
 const [allergies,setAllergies]=useState<AllergyRow[]>(()=>value.filter((r):r is AllergyGuest=>r.kind==='allergy').map((r,i)=>({...r,key:'allergy-'+i})));
 const [pages,setPages]=useState<Partial<Record<Diet,number>>>({});
 const [dietDirty,setDietDirty]=useState(false);
 const [dirty,setDirty]=useState(false),[error,setError]=useState('');
 const mark=()=>{setDirty(true);onDirty(true);setError('');};
 const editAllergy=(key:string,patch:Partial<AllergyRow>)=>{setAllergies(items=>items.map(r=>r.key===key?{...r,...patch}:r));mark()};
 function submit(e:FormEvent){
  e.preventDefault();
  if(dietCountOrder.some(diet=>counts[diet]!==''&&dietNumber(counts[diet])===undefined)||dietTotal(counts)>2000){setError('Renseigner un effectif entier de 0 à 2 000, au total.');return;}
  const affected=dietCountOrder.flatMap(diet=>Object.entries(details[diet]).filter(([slot,r])=>Number(slot)>(dietNumber(counts[diet])??0)&&(r.firstName.trim()||r.table.trim()||r.meal?.trim())));
  if(affected.length&&!confirm('Cette baisse supprime '+affected.length+' ligne(s) déjà renseignée(s). Confirmer le retrait ?'))return;
  const rows:GuestFood[]=dietCountOrder.flatMap(diet=>Object.entries(details[diet]).flatMap(([slot,r])=>Number(slot)<=(dietNumber(counts[diet])??0)&&(r.firstName.trim()||r.table.trim()||r.meal?.trim())?[{...r,kind:'diet' as const,diet,slot:Number(slot)}]:[]));
  if(rows.some(r=>!r.firstName.trim()&&(r.kind!=='diet'||!!r.table.trim()||!r.meal?.trim()))){setError('Indiquer un prénom sur chaque ligne où une table est renseignée. Les lignes vides peuvent être complétées plus tard.');return;}
  rows.push(...allergies.map(({key,...row})=>row));
  if(rows.length>guestFoodRowLimit){setError('Au maximum '+guestFoodRowLimit+' convives nominatifs, allergies comprises.');return;}
  const output=dietDirty?rows:[...value.filter(row=>row.kind==='diet'),...rows.filter(row=>row.kind==='allergy')];
  void onSave(output,dietDirty?counts:undefined).then(saved=>{if(saved){setDetails(initialDietRows(output));setDirty(false);setDietDirty(false);onDirty(false);}});
 }
 const pageSize=50;
 return <form onSubmit={submit}>
  <p>Les prénoms et les tables restent réservés aux responsables du dossier. Vous pouvez choisir le plat avant de connaître le prénom. Les lignes vides peuvent être complétées plus tard.</p>
  <fieldset className="pc-bites"><legend>Repas alternatifs</legend>
   <div className="pc-grid">{dietCountOrder.map(diet=>{
    const prefix=uid+'-'+diet,total=dietNumber(counts[diet])??0;
    const page=Math.min(pages[diet]??0,Math.max(0,Math.ceil(total/pageSize)-1));
    const begin=page*pageSize,end=Math.min(total,begin+pageSize);
    return <fieldset key={diet} className="pc-food-guest pc-wide">
     <legend>{diet}</legend>
     <label className="pc-field" htmlFor={prefix+'-count'}>Nombre · {diet}<input id={prefix+'-count'} type="number" step={1} min={0} max={2000} value={counts[diet]} disabled={disabled} onChange={e=>{const amount=e.target.value;setCounts(previous=>({...previous,[diet]:amount}));setPages(previous=>({...previous,[diet]:0}));setDietDirty(true);mark()}}/></label>
     {Array.from({length:Math.max(0,end-begin)},(_,i)=>{
      const slot=begin+i+1,key=prefix+'-'+slot,detail=details[diet][slot]??empty;
      const edit=(patch:Partial<typeof empty>)=>{setDetails(previous=>({...previous,[diet]:{...previous[diet],[slot]:{...(previous[diet][slot]??empty),...patch}}}));setDietDirty(true);mark()};
      return <fieldset className="pc-food-guest" key={slot}><legend>Convive {slot}</legend><div className="pc-grid">
       <label htmlFor={key+'-name'}>Prénom<input id={key+'-name'} maxLength={60} value={detail.firstName} onChange={e=>edit({firstName:e.target.value})} disabled={disabled}/></label>
       <label htmlFor={key+'-table'}>Table<input id={key+'-table'} maxLength={30} value={detail.table} onChange={e=>edit({table:e.target.value})} disabled={disabled}/></label>
       {alternativeMealOptions(diet).length?<label htmlFor={key+'-meal'}>Plat de remplacement
        <select id={key+'-meal'} value={detail.meal||''} onChange={e=>edit({meal:e.target.value})} disabled={disabled}>
         <option value="">À préciser…</option>
         {alternativeMealOptions(diet).map(meal=><option key={meal}>{meal}</option>)}
         {!!detail.meal&&!alternativeMealOptions(diet).includes(detail.meal)&&<option>{detail.meal}</option>}
        </select></label>:<label htmlFor={key+'-meal'}>Plat de remplacement (à valider avec Le Cercle)
         <input id={key+'-meal'} maxLength={230} value={detail.meal||''} onChange={e=>edit({meal:e.target.value})} disabled={disabled} placeholder="Plat et adaptation convenus"/>
         <small>La carte ne garantit pas de certification {diet.toLowerCase()}.</small>
        </label>}
      </div></fieldset>;
     })}
     {total>pageSize&&<div className="pc-actions">
      <button type="button" disabled={!page} onClick={()=>setPages(previous=>({...previous,[diet]:page-1}))}>Précédents</button>
      <span>{begin+1} à {end} sur {total}</span>
      <button type="button" disabled={end>=total} onClick={()=>setPages(previous=>({...previous,[diet]:page+1}))}>Suivants</button>
     </div>}
    </fieldset>;
   })}</div>
   <p role="status">Total des repas de remplacement : <strong>{dietTotal(counts)}</strong>. Compter chaque convive dans un seul régime. Les allergies ne sont pas ajoutées à ce total.</p>
  </fieldset>
  <fieldset className="pc-bites"><legend>Allergies alimentaires</legend>
   {allergies.map((r,i)=>{
    const prefix=uid+'-'+r.key;
    return <fieldset className="pc-food-guest" key={r.key}><legend>Allergie {i+1}</legend><div className="pc-grid">
     <label htmlFor={prefix+'-name'}>Prénom<input id={prefix+'-name'} required maxLength={60} value={r.firstName} onChange={e=>editAllergy(r.key,{firstName:e.target.value})} disabled={disabled}/></label>
     <label htmlFor={prefix+'-table'}>Table<input id={prefix+'-table'} maxLength={30} value={r.table} onChange={e=>editAllergy(r.key,{table:e.target.value})} disabled={disabled}/></label>
     <label htmlFor={prefix+'-allergen'}>Allergène<input id={prefix+'-allergen'} required maxLength={90} value={r.allergen} onChange={e=>editAllergy(r.key,{allergen:e.target.value})} disabled={disabled}/></label>
     <label htmlFor={prefix+'-details'}>Précisions utiles au service<input id={prefix+'-details'} maxLength={320} value={r.details} onChange={e=>editAllergy(r.key,{details:e.target.value})} disabled={disabled}/></label>
    </div><button type="button" className="pc-inline" disabled={disabled} onClick={()=>{setAllergies(items=>items.filter(x=>x.key!==r.key));mark()}}>Retirer la ligne {i+1}</button></fieldset>;
   })}
   <button type="button" disabled={disabled||allergies.length>=guestFoodRowLimit} onClick={()=>{setAllergies(items=>[...items,{...empty,kind:'allergy',allergen:'',details:'',key:crypto.randomUUID()}]);mark()}}>Ajouter une allergie</button>
  </fieldset>
  {error&&<p role="alert" className="pc-alert">{error}</p>}
  <button type="submit" className="pc-primary" disabled={disabled||!dirty}>Enregistrer les régimes et allergies</button>
 </form>;
}
