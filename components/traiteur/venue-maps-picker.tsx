'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {venueTerm,type VenueSuggestion} from '../../lib/google-venue';

type Props={enabled:boolean;value?:string;disabled?:boolean;onSelect:(id:string)=>void|Promise<unknown>};
export default function VenueMapsPicker({enabled,value,disabled,onSelect}:Props){
 const input=useId(),status=useId();
 const [typed,setTyped]=useState(''),[results,setResults]=useState<VenueSuggestion[]|null>(null);
 const [searching,setSearching]=useState(false),[saving,setSaving]=useState(false),[issue,setIssue]=useState('');
 const searchRequest=useRef<AbortController|null>(null);
 useEffect(()=>()=>{searchRequest.current?.abort()},[]);
 const term=venueTerm(typed);
 async function search(){
  if(!enabled||disabled||!term||searchRequest.current)return;
  const controller=new AbortController();searchRequest.current=controller;setSearching(true);setIssue('');setResults(null);
  try{
   const response=await fetch('/api/traiteur/places',{method:'POST',credentials:'same-origin',cache:'no-store',signal:controller.signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({query:term})});
   const data=await response.json() as {suggestions?:VenueSuggestion[];error?:string};
   if(!response.ok)throw Error(data.error||'Recherche indisponible.');
   if(!controller.signal.aborted)setResults(data.suggestions??[]);
  }catch(error){if(!controller.signal.aborted)setIssue(error instanceof Error?error.message:'Recherche indisponible.')}
  finally{if(!controller.signal.aborted){searchRequest.current=null;setSearching(false)}}
 }
 async function select(id:string){
  if(disabled||saving)return;
  setSaving(true);setIssue('');
  try{
   const ok=await onSelect(id);
   if(ok!==false){setResults(null);setTyped('')}
   else setIssue('Repère non enregistré. Recharge le dossier si nécessaire.');
  }catch{setIssue('Repère non enregistré.')}
  finally{setSaving(false)}
 }
 return <div className="pc-field pc-wide">
  {value&&<small>Repère Google Maps sélectionné. Le texte du lieu n’a pas été modifié. <button type="button" disabled={disabled||saving} onClick={()=>void select('')}>Retirer le repère</button></small>}
  {!enabled?<small>Recherche Google Maps non activée. La saisie du lieu reste disponible.</small>:<details>
   <summary>Rechercher et sélectionner le lieu sur Google Maps</summary>
   <div className="pc-actions">
    <label className="pc-field" htmlFor={input}>Lieu à chercher<input id={input} type="search" autoComplete="off" maxLength={120} value={typed}
     disabled={disabled||searching||saving} aria-describedby={status}
     onChange={e=>{setTyped(e.currentTarget.value);setResults(null);setIssue('')}}
     onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void search()}}}/></label>
    <button type="button" disabled={!term||disabled||searching||saving} onClick={()=>void search()}>{searching?'Recherche…':'Rechercher'}</button>
   </div>
   <p id={status} className="pc-note">Saisis uniquement le lieu et éventuellement sa commune, pas les noms des clients (3 caractères minimum). Le choix du repère ne remplace jamais le lieu enregistré.</p>
   {issue&&<p role="alert">{issue}</p>}
   {results?.length===0&&<p role="status">Aucun lieu trouvé. Essaie avec une commune ou garde la saisie manuelle.</p>}
   {!!results?.length&&<div aria-label="Suggestions Google Maps" style={{border:'1px solid #c5c5c5',borderRadius:8,padding:12,background:'#fff',color:'#1f1f1f'}}>
    <ul>{results.map(r=><li key={r.id}><button type="button" disabled={disabled||saving} onClick={()=>void select(r.id)}>{r.label}</button></li>)}</ul>
    <small translate="no" style={{color:'#5e5e5e',whiteSpace:'nowrap',fontSize:13,fontWeight:400,fontStyle:'normal',letterSpacing:'normal',fontFamily:'Roboto, sans-serif'}}>Google Maps</small>
   </div>}
  </details>}
  {value&&!enabled&&issue&&<p role="alert">{issue}</p>}
 </div>;
}
