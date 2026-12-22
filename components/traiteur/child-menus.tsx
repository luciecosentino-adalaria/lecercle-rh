'use client';
import {useId,useState} from 'react';
import {childAgeBands,childMealChoices,childMenuKey,childMenuTotal,formatChildMenus,parseChildMenuRow,readChildMenus,type ChildMenuRow} from '../../lib/child-menus.ts';

export default function ChildMenus({value,oldCount,oldNote,disabled,onChange}:{
 value:string;oldCount?:string;oldNote?:string;disabled:boolean;onChange:(value:string)=>void;
}){
 const rows=readChildMenus(value);
 const baseId=useId();
 const [age,setAge]=useState(''),[meal,setMeal]=useState(''),[count,setCount]=useState('');
 const [editing,setEditing]=useState(''),[error,setError]=useState('');
 const reset=()=>{setAge('');setMeal('');setCount('');setEditing('');setError('');};
 const selectRow=(row:ChildMenuRow)=>{setAge(row.age);setMeal(row.meal);setCount(String(row.quantity));setEditing(childMenuKey(row));setError('');};
 function saveRow(){
  try{
   const row=parseChildMenuRow(age,meal,count);
   const other=rows.filter(x=>childMenuKey(x)!==editing);
   if(other.some(x=>childMenuKey(x)===childMenuKey(row)))throw Error('Cette tranche d’âge et ce menu sont déjà saisis. Modifie le nombre de la ligne existante.');
   const next=editing?rows.map(x=>childMenuKey(x)===editing?row:x):[...rows,row];
   const stored=formatChildMenus(next);
   readChildMenus(stored);
   onChange(stored);reset();
  }catch(e){setError((e as Error).message);}
 }
 return <fieldset className="pc-bites pc-wide pc-child-menus">
  <legend>Menus enfants</legend>
  {!!(oldCount||oldNote)&&<p className="pc-cocktail-note">Saisie précédente, conservée pour référence : {[
   oldCount&&oldCount+' menu'+(oldCount==='1'?'':'s'),oldNote
  ].filter(Boolean).join(' · ')}</p>}
  {rows.length>0&&<>
   <ul className="pc-child-rows">{rows.map(row=><li key={childMenuKey(row)}>
    <span>{childMenuKey(row)} <strong>× {row.quantity}</strong></span>
    {!disabled&&<span className="pc-actions"><button type="button" className="pc-inline" aria-label={'Modifier '+childMenuKey(row)} onClick={()=>selectRow(row)}>Modifier</button><button type="button" className="pc-inline" aria-label={'Retirer '+childMenuKey(row)} onClick={()=>{onChange(formatChildMenus(rows.filter(x=>childMenuKey(x)!==childMenuKey(row))));if(editing===childMenuKey(row))reset();}}>Retirer</button></span>}
   </li>)}</ul>
   <p role="status">Total : {childMenuTotal(rows)} menu{childMenuTotal(rows)===1?'':'s'} enfant{childMenuTotal(rows)===1?'':'s'}</p>
  </>}
  {!disabled&&<>
   <div className="pc-grid">
    <div className="pc-field"><label htmlFor={baseId+'-age'}>Tranche d’âge</label><select id={baseId+'-age'} value={age} onChange={e=>setAge(e.target.value)}><option value="">Choisir…</option>{childAgeBands.map(x=><option key={x}>{x}</option>)}</select></div>
    <div className="pc-field"><label htmlFor={baseId+'-menu'}>Menu enfant</label><select id={baseId+'-menu'} value={meal} onChange={e=>setMeal(e.target.value)}><option value="">Choisir…</option>{childMealChoices.map(x=><option key={x}>{x}</option>)}</select></div>
    <div className="pc-field"><label htmlFor={baseId+'-count'}>Nombre de portions</label><input id={baseId+'-count'} type="number" min="1" max="2000" step="1" inputMode="numeric" value={count} onChange={e=>setCount(e.target.value)}/></div>
   </div>
   {error&&<p role="alert" className="pc-alert">{error}</p>}
   <div className="pc-actions"><button type="button" disabled={!age||!meal||!count} onClick={saveRow}>{editing?'Modifier la ligne':'Ajouter ce menu'}</button>{editing&&<button type="button" onClick={reset}>Annuler</button>}</div>
  </>}
 </fieldset>;
}
