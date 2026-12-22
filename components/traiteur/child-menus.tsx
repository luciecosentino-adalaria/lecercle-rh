'use client';
import {useId,useState} from 'react';
import {childAgeBands,childMealChoices,childMenuKey,childMenuTotal,formatChildMenus,readChildMenus,setChildMenuPortions} from '../../lib/child-menus.ts';

export default function ChildMenus({value,oldCount,oldNote,disabled,onChange}:{
 value:string;oldCount?:string;oldNote?:string;disabled:boolean;onChange:(value:string)=>void;
}){
 const rows=readChildMenus(value);
 const total=childMenuTotal(rows);
 const baseId=useId();
 const [meal,setMeal]=useState(''),[counts,setCounts]=useState<[string,string]>(['','']);
 const [error,setError]=useState('');
 const selectMeal=(selected:string)=>{
  setMeal(selected);
  setCounts(childAgeBands.map(age=>String(rows.find(row=>row.age===age&&row.meal===selected)?.quantity??'')) as [string,string]);
  setError('');
 };
 function savePortions(){
  try{
   onChange(formatChildMenus(setChildMenuPortions(rows,meal,counts)));
   setError('');
  }catch(e){setError((e as Error).message);}
 }
 return <fieldset className="pc-bites pc-wide pc-child-menus">
  <legend>Menus enfants</legend>
  {!!(oldCount||oldNote)&&<p className="pc-cocktail-note">Saisie précédente, conservée pour référence : {[
   oldCount&&oldCount+' menu'+(oldCount==='1'?'':'s'),oldNote
  ].filter(Boolean).join(' · ')}</p>}
  {!disabled&&<>
   <div className="pc-grid">
    <div className="pc-field full"><label htmlFor={baseId+'-menu'}>Menu enfant</label><select id={baseId+'-menu'} value={meal} onChange={e=>selectMeal(e.target.value)}><option value="">Choisir…</option>{childMealChoices.map(x=><option key={x}>{x}</option>)}</select></div>
    {childAgeBands.map((age,i)=><div className="pc-field" key={age}>
     <label htmlFor={baseId+'-'+i}>Nombre de portions · {age}</label>
     <input id={baseId+'-'+i} type="number" min="0" max="2000" step="1" inputMode="numeric" value={counts[i]} onChange={e=>{const n=e.target.value;setCounts(previous=>i===0?[n,previous[1]]:[previous[0],n]);}}/>
    </div>)}
   </div>
   {error&&<p role="alert" className="pc-alert">{error}</p>}
   <div className="pc-actions"><button type="button" disabled={!meal||(!counts.some(Boolean)&&!rows.some(row=>row.meal===meal))} onClick={savePortions}>Enregistrer les portions</button></div>
  </>}
  {childAgeBands.map(age=>{
   const matching=rows.filter(row=>row.age===age),count=childMenuTotal(matching);
   return <div key={age}><p><strong>{age} : {count} portion{count===1?'':'s'}</strong></p>
    {!!matching.length&&<ul className="pc-child-rows">{matching.map(row=><li key={childMenuKey(row)}>
     <span>{row.meal} <strong>× {row.quantity}</strong></span>
     {!disabled&&<span className="pc-actions"><button type="button" className="pc-inline" aria-label={'Modifier '+childMenuKey(row)} onClick={()=>selectMeal(row.meal)}>Modifier</button><button type="button" className="pc-inline" aria-label={'Retirer '+childMenuKey(row)} onClick={()=>{onChange(formatChildMenus(rows.filter(x=>childMenuKey(x)!==childMenuKey(row))));if(row.meal===meal)setCounts(previous=>row.age===childAgeBands[0]?['',previous[1]]:[previous[0],'']);}}>Retirer</button></span>}
    </li>)}</ul>}
   </div>;
  })}
  <p role="status">Total : {total} menu{total===1?'':'s'} enfant{total===1?'':'s'}</p>
 </fieldset>;
}
