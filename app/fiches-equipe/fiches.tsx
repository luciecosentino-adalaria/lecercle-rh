'use client';
import {useEffect,useState} from 'react';
import type {Fiche} from '../../lib/fiches-equipe';
import {blankFiche,FicheEditor} from './editor';
import './fiche-print.css';
type Result={version:number;items?:Fiche[];canImport:boolean;editedId?:string;stamp?:string;preview?:{title:string;category:string;page:number}[];error?:string};
const ownership="Propriété de Le Cercle Project. Usage exclusivement réservé aux activités de Le Cercle Project.";
const simple=(x:string)=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export default function Fiches(){
 const [items,setItems]=useState<Fiche[]>([]),[loaded,setLoaded]=useState(false),[can,setCan]=useState(false),[query,setQuery]=useState(''),[category,setCategory]=useState(''),[open,setOpen]=useState(''),[file,setFile]=useState<unknown>(null),[preview,setPreview]=useState<Result|null>(null),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[notice,note]=useState('');
 const [draft,setDraft]=useState<Fiche>(),[version,setVersion]=useState(0),[historical,setHistorical]=useState(false);
 useEffect(()=>{const params=new URLSearchParams(location.search);setOpen(params.get('id')||'');setHistorical(params.has('version'));fetch('/api/fiches-equipe?version='+Number(params.get('version')),{cache:'no-store'}).then(async r=>{const x=await r.json() as Result;if(!r.ok)throw Error(x.error);setItems(x.items??[]);setVersion(x.version);setCan(x.canImport&&!params.has('version'));if(params.has('id')&&!x.items?.some(i=>i.id===params.get('id')))setErr('Cette version de fiche est introuvable.');setLoaded(true)}).catch(e=>setErr(e.message||'Fiches indisponibles.'));},[]);
 useEffect(()=>{if(open&&loaded)document.getElementById('fiche-active')?.scrollIntoView()},[open,loaded]);
 const run=async(mode:'preview'|'apply')=>{
  if(busy||!file)return;setBusy(true);setErr('');note('');
  try{const r=await fetch('/api/fiches-equipe',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({mode,items:file,stamp:preview?.stamp})});const j=await r.json() as Result;if(!r.ok)throw Error(j.error||'Import impossible.');if(mode==='preview')setPreview(j);else{setItems(j.items??[]);setVersion(j.version);setPreview(null);setFile(null);note('Bibliothèque importée.');}}
  catch(e){setErr(e instanceof Error?e.message:'Import impossible.');setPreview(null);}finally{setBusy(false)}
 };
 const save=async()=>{
  if(!draft||busy)return;
  setBusy(true);setErr('');note('');
  try{
   const r=await fetch('/api/fiches-equipe',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({mode:'edit',version,id:draft.id||null,fiche:draft})});
   const j=await r.json() as Result;if(!r.ok||!j.editedId)throw Error(j.error||'Enregistrement impossible.');
   setItems(j.items??[]);setVersion(j.version);setOpen(j.editedId);setDraft(undefined);setPreview(null);note('Fiche enregistrée. La version précédente est conservée.');
  }catch(e){setErr(e instanceof Error?e.message:'Enregistrement impossible.');}finally{setBusy(false)}
 };
 useEffect(()=>{
  if(!draft)return;
  const guard=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
  addEventListener('beforeunload',guard);
  return()=>removeEventListener('beforeunload',guard);
 },[!!draft]);
 useEffect(()=>{if(draft)document.querySelector('.fiche-catalog form')?.scrollIntoView({block:'start'});},[draft?.id]);
 const selected=items.find(i=>i.id===open),cats=[...new Set(items.map(x=>x.category))].sort();
 const list=items.filter(x=>(!category||x.category===category)&&simple([x.title,...x.ingredients.map(y=>y.name)].join(' ')).includes(simple(query)));
 return <main className="content fiche-catalog" style={{margin:'0 auto',maxWidth:1040,width:'100%'}}>
  <a href="/">← Retour au site Équipe</a><h1 style={{marginTop:16}}>Fiches techniques du Cercle</h1>
  <p>Les quantités et consignes sont reprises des fiches de l’équipe, sans recalcul automatique ni coût de revient.</p>
  {err&&<p role="alert" className="notice">{err}</p>}{notice&&<p role="status">{notice}</p>}
  {loaded&&<>
   <div className="toolbar">{can&&!draft&&<button type="button" className="primary" onClick={()=>{setErr('');note('');setDraft(blankFiche());}}>Créer une fiche</button>}<input type="search" aria-label="Chercher une fiche ou un ingrédient" placeholder="Chercher une fiche ou un ingrédient" value={query} onChange={e=>setQuery(e.target.value)}/>
    <label>Catégorie <select value={category} disabled={!!draft} onChange={e=>{setCategory(e.target.value);setOpen('')}}><option value="">Toutes</option>{cats.map(x=><option key={x}>{x}</option>)}</select></label></div>
   {!items.length&&<p>Aucune fiche du classeur n’a encore été importée.</p>}
   {!!items.length&&<p>{list.length} fiche(s)</p>}
   <div className="grid2">{list.map(x=><button type="button" className="panel recipe" key={x.id} aria-pressed={x.id===open} disabled={!!draft} onClick={()=>setOpen(x.id)}><h2>{x.title}</h2><p>{x.category} · {x.id.startsWith('xlsx-')?'onglet':'page'} {x.page}</p></button>)}</div>
   {selected&&!draft&&<section id="fiche-active" className="panel fiche-paper" style={{marginTop:20}}>
    <header className="fiche-paper-brand"><img src="/traiteur-marque/le-cercle.png" width={76} height={76} alt="Le Cercle Project"/><span>FICHE TECHNIQUE</span></header>
    <div className="actions fiche-no-print">{can&&<button type="button" className="primary" onClick={()=>{setErr('');note('');setDraft(selected);}}>Modifier la fiche</button>}<button type="button" onClick={()=>window.print()}>Imprimer la fiche</button></div>
    <h2>{selected.title}</h2><p>{[selected.yield&&'Rendement : '+selected.yield,selected.prepTime&&'Temps : '+selected.prepTime].filter(Boolean).join(' · ')}</p>
    {!!selected.reviewNotes.length&&<div className="notice"><strong>À confirmer dans la fiche source.</strong><ul>{selected.reviewNotes.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
    <div className="scroll"><table><thead><tr><th>Ingrédient</th><th>Quantité</th><th>Unité</th><th>Commentaire</th></tr></thead><tbody>
     {selected.ingredients.map((x,i)=>x.type==='section'?<tr key={i}><th colSpan={4}>{x.name}</th></tr>:<tr key={i}><td>{x.name}</td><td>{x.quantity||'—'}</td><td>{x.unit||'—'}</td><td>{x.comment}{x.homemade&&<><br/><strong>Fait maison</strong> · {items.some(f=>f.id===x.recipeId)?<a href={'/fiches-equipe?id='+encodeURIComponent(x.recipeId!)+(historical?'&version='+version:'')}>{items.find(f=>f.id===x.recipeId)?.title}</a>:'Recette à créer ou à lier'}</>}</td></tr>)}</tbody></table></div>
    <h3 style={{marginTop:20}}>Étapes</h3><ol>{selected.steps.map((x,i)=><li key={i}>{x.kind==='section'?<strong>{x.text}</strong>:x.text}</li>)}</ol>
    {!!selected.ovenNotes.length&&<><h3>Cuisson</h3><ul>{selected.ovenNotes.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
    <p>{selected.id.startsWith('manuel-')?'Fiche créée dans Le Cercle.':selected.id.startsWith('xlsx-')?'Source initiale : classeur Excel, onglet '+selected.page+'.':'Source initiale : classeur des fiches techniques, page '+selected.page+'.'}</p>
    <footer className="fiche-ownership">{ownership}</footer>
   </section>}
   {draft&&<FicheEditor draft={draft} items={items} busy={busy} setDraft={setDraft} onSave={()=>void save()} onCancel={()=>{if(confirm('Quitter la fiche sans enregistrer ?')){setErr('');setDraft(undefined);}}}/>}
   {can&&!draft&&<section className="panel" style={{marginTop:22}}><h2>Importer des fiches</h2><p>Le fichier reste dans l’espace Équipe. Les anciennes versions sont conservées en interne.</p>
    <label className="field">Fichier JSON privé<input type="file" accept=".json,application/json" disabled={busy} onChange={async e=>{const f=e.target.files?.[0];setFile(null);setPreview(null);setErr('');if(f)try{if(f.size>200000)throw Error('Fichier trop volumineux.');setFile(JSON.parse(await f.text()))}catch(x){setErr(x instanceof Error?x.message:'Fichier invalide.')}}}/></label>
    <div className="actions"><button disabled={busy||!file} onClick={()=>void run('preview')}>Prévisualiser</button>
    {preview?.stamp&&<button className="primary" disabled={busy} onClick={()=>{if(confirm('Installer cette version de la bibliothèque ?'))void run('apply')}}>Installer {preview.preview?.length} fiches</button>}</div>
    {!!preview?.preview?.length&&<ul>{preview.preview.map((x,i)=><li key={i}>{x.title} · p. {x.page}</li>)}</ul>}
   </section>}
  </>}
 </main>;
}
