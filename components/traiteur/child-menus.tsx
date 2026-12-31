'use client';
import {useId,useState} from 'react';
import {childAgeBands,childMealChoices,childMenuEditor,childMenuKey,childMenuTotal,formatChildMenus,readChildMenus,setChildMenuPortions} from '../../lib/child-menus.ts';

export default function ChildMenus({value,oldCount,oldNote,disabled,onChange}:{
 value:string;oldCount?:string;oldNote?:string;disabled:boolean;onChange:(value:string)=>void;
}){
 const rows=readChildMenus(value);
 const total=childMenuTotal(rows);
 const baseId=useId();
 const source=childMenuEditor(rows);
 const [draft,setDraft]=useState<{base:string;meal:string;counts:[string,string]}|null>(null);
 const {meal,counts}=draft?.base===value?draft:source;
 const changeDraft=(changes:Partial<{meal:string;counts:[string,string]}>)=>setDraft({base:value,meal,counts,...changes});
 const [error,setError]=useState('');
 const selectMeal=(selected:string)=>{
  changeDraft({meal:selected});
  setError('');
 };
 function savePortions(){
  try{
   onChange(formatChildMenus(setChildMenuPortions(rows,meal,counts)));
   setDraft(null);
   setError('');
  }catch(e){setError((e as Error).message);}
 }
 return <fieldset className="pc-bites pc-wide pc-child-menus">
  <legend>Menus enfants</legend>
  {!!(oldCount||oldNote)&&<p className="pc-cocktail-note">Saisie précédente, conservée pour référence : {[
   oldCount&&oldCount+' menu'+(oldCount==='1'?'':'s'),oldNote
  ].filter(Boolean).join(' · ')}</p>}
  {source.mixed&&<p role="alert" className="pc-alert">Plusieurs menus sont enregistrés dans l’ancienne saisie : choisissez le menu définitif et renseignez les nombres à conserver pour les deux tranches. Les anciennes lignes restent visibles tant que vous n’enregistrez pas.</p>}
  {!disabled&&<>
   <div className="pc-grid">
    <div className="pc-field full"><label htmlFor={baseId+'-menu'}>Menu enfant</label><select id={baseId+'-menu'} value={meal} onChange={e=>selectMeal(e.target.value)}><option value="">Choisir…</option>{childMealChoices.map(x=><option key={x}>{x}</option>)}</select></div>
    {childAgeBands.map((age,i)=><div className="pc-field" key={age}>
     <label htmlFor={baseId+'-'+i}>Nombre de portions · {age}</label>
     <input id={baseId+'-'+i} type="number" min="0" max="2000" step="1" inputMode="numeric" value={counts[i]} onChange={e=>{const n=e.target.value;changeDraft({counts:i===0?[n,counts[1]]:[counts[0],n]});}}/>
    </div>)}
   </div>
   {error&&<p role="alert" className="pc-alert">{error}</p>}
   <p className="pc-cocktail-note">Un seul menu pour les deux tranches d’âge. Enregistrer remplace les anciennes lignes ; saisir 0 pour supprimer les portions d’une tranche.</p>
   <div className="pc-actions"><button type="button" disabled={!meal||(!counts.some(Boolean)&&(source.mixed||!rows.length))} onClick={savePortions}>Enregistrer les portions</button></div>
  </>}
  {childAgeBands.map(age=>{
   const matching=rows.filter(row=>row.age===age),count=childMenuTotal(matching);
   return <div key={age}><p><strong>{age} : {count} portion{count===1?'':'s'}</strong></p>
    {!!matching.length&&<ul className="pc-child-rows">{matching.map(row=><li key={childMenuKey(row)}>
     <span>{row.meal} <strong>× {row.quantity}</strong></span>

    </li>)}</ul>}
   </div>;
  })}
  <p role="status">Total : {total} menu{total===1?'':'s'} enfant{total===1?'':'s'}</p>
 </fieldset>;
}
