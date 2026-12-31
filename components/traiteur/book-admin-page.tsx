'use client';
import {useEffect,useState,type ReactNode} from 'react';
import BookAdminTabs from './book-admin-tabs';
import './portal.css';
import './book-admin.css';
export function BookAdminPage({active,children}:{active:'performance'|'documents';children:(data:unknown,reload:()=>void)=>ReactNode}){
 const [data,setData]=useState<unknown>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 useEffect(()=>{let mounted=true;setError('');
  fetch('/api/traiteur/'+active,{cache:'no-store'}).then(async r=>{const x=await r.json();if(!r.ok)throw Error((x as {error?:string}).error||'Accès indisponible.');if(mounted)setData(x)}).catch(e=>{if(mounted){setData(null);setError(e.message||'Accès indisponible.')}});
  return()=>{mounted=false};
 },[active,revision]);
 return <main className="pc pc-staff"><div className="pc-banner"><div className="pc-brand"><img src="/traiteur-marque/le-cercle.png" alt="Le Cercle-Project" width="56" height="56"/><span>LE CERCLE-PROJECT</span></div><nav><a href="/geoffroy">Administration Traiteur</a><a href="/">Espace équipe</a></nav></div>
 <div className="pc-container"><div className="pc-hero"><p>LE CERCLE-PROJECT · TRAITEUR</p><h1>{active==='performance'?'Performance':'Documents à partager'}</h1></div>
 {error?<section className="pc-card"><p role="alert">{error}</p><a href="/geoffroy">Retour à l’administration</a></section>:data===null?<p role="status">Chargement…</p>:<><BookAdminTabs active={active}/>{children(data,()=>setRevision(r=>r+1))}</>}</div></main>
}
