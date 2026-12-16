'use client';
import {useEffect,useState} from 'react';
import type {Fiche} from '../../lib/fiches-equipe';
type Result={version:number;items?:Fiche[];canImport:boolean;stamp?:string;preview?:{title:string;category:string;page:number}[];error?:string};
const simple=(x:string)=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export default function Fiches(){
 const [items,setItems]=useState<Fiche[]>([]),[loaded,setLoaded]=useState(false),[can,setCan]=useState(false),[query,setQuery]=useState(''),[category,setCategory]=useState(''),[open,setOpen]=useState(''),[file,setFile]=useState<unknown>(null),[preview,setPreview]=useState<Result|null>(null),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[notice,note]=useState('');
 useEffect(()=>{const params=new URLSearchParams(location.search);setOpen(params.get('id')||'');fetch('/api/fiches-equipe?version='+Number(params.get('version')),{cache:'no-store'}).then(async r=>{const x=await r.json() as Result;if(!r.ok)throw Error(x.error);setItems(x.items??[]);setCan(x.canImport&&!params.has('version'));if(params.has('id')&&!x.items?.some(i=>i.id===params.get('id')))setErr('Cette version de fiche est introuvable.');setLoaded(true)}).catch(e=>setErr(e.message||'Fiches indisponibles.'));},[]);
 useEffect(()=>{if(open&&loaded)document.getElementById('fiche-active')?.scrollIntoView()},[open,loaded]);
 const run=async(mode:'preview'|'apply')=>{
  if(busy||!file)return;setBusy(true);setErr('');note('');
  try{const r=await fetch('/api/fiches-equipe',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({mode,items:file,stamp:preview?.stamp})});const j=await r.json() as Result;if(!r.ok)throw Error(j.error||'Import impossible.');if(mode==='preview')setPreview(j);else{setItems(j.items??[]);setPreview(null);setFile(null);note('Bibliothèque importée.');}}
  catch(e){setErr(e instanceof Error?e.message:'Import impossible.');setPreview(null);}finally{setBusy(false)}
 };
 const selected=items.find(i=>i.id===open),cats=[...new Set(items.map(x=>x.category))].sort();
 const list=items.filter(x=>(!category||x.category===category)&&simple([x.title,...x.ingredients.map(y=>y.name)].join(' ')).includes(simple(query)));
 return <main className="content" style={{margin:'0 auto',maxWidth:1040,width:'100%'}}>
  <a href="/">← Retour au site Équipe</a><h1 style={{marginTop:16}}>Fiches techniques du Cercle</h1>
  <p>Les quantités et consignes sont reprises des fiches de l’équipe, sans recalcul automatique ni coût de revient.</p>
  {err&&<p role="alert" className="notice">{err}</p>}{notice&&<p role="status">{notice}</p>}
  {loaded&&<>
   <div className="toolbar"><input type="search" aria-label="Chercher une fiche ou un ingrédient" placeholder="Chercher une fiche ou un ingrédient" value={query} onChange={e=>setQuery(e.target.value)}/>
    <label>Catégorie <select value={category} onChange={e=>{setCategory(e.target.value);setOpen('')}}><option value="">Toutes</option>{cats.map(x=><option key={x}>{x}</option>)}</select></label></div>
   {!items.length&&<p>Aucune fiche du classeur n’a encore été importée.</p>}
   {!!items.length&&<p>{list.length} fiche(s)</p>}
   <div className="grid2">{list.map(x=><button type="button" className="panel recipe" key={x.id} aria-pressed={x.id===open} onClick={()=>setOpen(x.id)}><h2>{x.title}</h2><p>{x.category} · {x.id.startsWith('xlsx-')?'onglet':'page'} {x.page}</p></button>)}</div>
   {selected&&<section id="fiche-active" className="panel" style={{marginTop:20}}>
    <h2>{selected.title}</h2><p>{[selected.yield&&'Rendement : '+selected.yield,selected.prepTime&&'Temps : '+selected.prepTime].filter(Boolean).join(' · ')}</p>
    {!!selected.reviewNotes.length&&<div className="notice"><strong>À confirmer dans la fiche source.</strong><ul>{selected.reviewNotes.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
    <div className="scroll"><table><thead><tr><th>Ingrédient</th><th>Quantité</th><th>Unité</th><th>Commentaire</th></tr></thead><tbody>
     {selected.ingredients.map((x,i)=>x.type==='section'?<tr key={i}><th colSpan={4}>{x.name}</th></tr>:<tr key={i}><td>{x.name}</td><td>{x.quantity||'—'}</td><td>{x.unit||'—'}</td><td>{x.comment}</td></tr>)}</tbody></table></div>
    <h3 style={{marginTop:20}}>Étapes</h3><ol>{selected.steps.map((x,i)=><li key={i}>{x.kind==='section'?<strong>{x.text}</strong>:x.text}</li>)}</ol>
    {!!selected.ovenNotes.length&&<><h3>Cuisson</h3><ul>{selected.ovenNotes.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
    <p>Source : classeur des fiches techniques, page {selected.page}.</p>
   </section>}
   {can&&<section className="panel" style={{marginTop:22}}><h2>Importer des fiches</h2><p>Le fichier reste dans l’espace Équipe. Les anciennes versions sont conservées en interne.</p>
    <label className="field">Fichier JSON privé<input type="file" accept=".json,application/json" disabled={busy} onChange={async e=>{const f=e.target.files?.[0];setFile(null);setPreview(null);setErr('');if(f)try{if(f.size>200000)throw Error('Fichier trop volumineux.');setFile(JSON.parse(await f.text()))}catch(x){setErr(x instanceof Error?x.message:'Fichier invalide.')}}}/></label>
    <div className="actions"><button disabled={busy||!file} onClick={()=>void run('preview')}>Prévisualiser</button>
    {preview?.stamp&&<button className="primary" disabled={busy} onClick={()=>{if(confirm('Installer cette version de la bibliothèque ?'))void run('apply')}}>Installer {preview.preview?.length} fiches</button>}</div>
    {!!preview?.preview?.length&&<ul>{preview.preview.map((x,i)=><li key={i}>{x.title} · p. {x.page}</li>)}</ul>}
   </section>}
  </>}
 </main>;
}
