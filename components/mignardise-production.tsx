'use client';
import {useEffect,useState} from 'react';
import type {MignardiseLine} from '../lib/mignardise-production';
type Item={id:string;title:string;category:string;portion:string};
type Dossier={id:string;eventId:string;rev:number;name:string;date:string;covered:string[];lines:MignardiseLine[];legacy:string};
type Data={events:Dossier[];items:Item[];version:number};

export default function MignardiseProduction({onSaved}:{onSaved:()=>void}){
 const [data,setData]=useState<Data>(),[eventId,setEventId]=useState(''),[lines,setLines]=useState<MignardiseLine[]>([]),[query,setQuery]=useState(''),[error,setError]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const d=data?.events.find(x=>x.id===eventId);
 async function load(){
  setError('');setStatus('');setBusy(true);
  try{
   const r=await fetch('/api/production-mignardises',{cache:'no-store'}),x=await r.json() as Data&{error?:string};
   if(!r.ok)throw Error(x.error);
   setData(x);const chosen=x.events.find(x=>x.id===eventId)??x.events[0];
   setEventId(chosen?.id??'');setLines(chosen?.lines??[]);
  }catch(e){setError(e instanceof Error?e.message:'Mignardises indisponibles.')}finally{setBusy(false)}
 }
 useEffect(()=>{void load()},[]);
 function select(id:string){
  setEventId(id);setLines(data?.events.find(x=>x.id===id)?.lines??[]);setError('');setStatus('');
 }
 async function save(){
  if(!d)return;
  setBusy(true);setError('');setStatus('');
  try{
   const r=await fetch('/api/production-mignardises',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:d.id,rev:d.rev,lines})});
   const x=await r.json() as {error?:string;rev:number;lines:MignardiseLine[]};if(!r.ok)throw Error(x.error);
   setData(old=>old&&({...old,events:old.events.map(e=>e.id===d.id?{...e,rev:x.rev,lines:x.lines}:e)}));
   setLines(x.lines);setStatus('Enregistré : production et liste de courses actualisées.');onSaved();
  }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.')}finally{setBusy(false)}
 }
 const normalized=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const found=data?.items.filter(item=>normalized(item.title+' '+item.category).includes(normalized(query))).sort((a,b)=>a.title.localeCompare(b.title,'fr'))??[];
 return <section className="panel">
  <h2>Assortiment de mignardises · cuisine</h2>
  <p>Après le GO, choisir les fiches à réaliser et indiquer les quantités. Les ingrédients s’ajoutent à la liste de courses de la prestation.</p>
  {error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
  <button type="button" disabled={busy} onClick={()=>void load()}>Actualiser les prestations</button>
  {!d&&<p>{busy?'Chargement…':'Aucun assortiment validé au GO.'}</p>}
  {d&&<>
   <label>Prestation <select value={eventId} disabled={busy} onChange={e=>select(e.target.value)}>{data!.events.map(e=><option key={e.id} value={e.id}>{e.name} · {e.date.split('-').reverse().join('/')}</option>)}</select></label>
   {d.legacy&&<p style={{whiteSpace:'pre-line'}}><strong>Ancienne indication client, à vérifier (pas intégrée automatiquement) :</strong><br/>{d.legacy}</p>}
   <label>Rechercher une fiche du catalogue <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Macaron, financier…"/></label>
   <div style={{maxHeight:280,overflowY:'auto',display:'grid',gap:6,margin:'12px 0'}}>
    {!found.length&&<p>Aucune fiche correspondante.</p>}
    {found.map(f=>{
     const covered=d.covered.includes(f.id);
     return <label key={f.id}><input type="checkbox" checked={covered||lines.some(p=>p.recipe===f.id)} disabled={busy||covered} onChange={e=>setLines(old=>e.target.checked?[...old,{recipe:f.id,label:f.title,catalogVersion:data!.version,quantity:0,unit:''}]:old.filter(p=>p.recipe!==f.id))}/> {f.title} <small>{covered?'Déjà inclus au GO':f.category+(f.portion?' · rendement : '+f.portion:'')}</small></label>;
    })}
   </div>
   {lines.length>0&&<div className="scroll"><table><thead><tr><th>Fiche cochée</th><th>Quantité</th><th>Unité</th><th/></tr></thead><tbody>
    {lines.map(line=>{
     const covered=d.covered.includes(line.recipe);
     return <tr key={line.recipe}><td><a href={'/fiches-equipe?id='+encodeURIComponent(line.recipe)+'&version='+line.catalogVersion}>{line.label}</a>{covered&&<small> · déjà au GO, non compté en plus</small>}</td><td><input aria-label={'Quantité · '+line.label} type="number" min="0.001" step="any" value={line.quantity||''} disabled={busy||covered} onChange={e=>setLines(old=>old.map(p=>p.recipe===line.recipe?{...p,quantity:Number(e.target.value)}:p))}/></td><td><input aria-label={'Unité · '+line.label} value={line.unit} placeholder="pièces, kg…" disabled={busy||covered} onChange={e=>setLines(old=>old.map(p=>p.recipe===line.recipe?{...p,unit:e.target.value}:p))}/></td><td><button type="button" disabled={busy} onClick={()=>setLines(old=>old.filter(p=>p.recipe!==line.recipe))}>Retirer</button></td></tr>
    })}
   </tbody></table></div>}
   <button type="button" disabled={busy||lines.some(p=>!p.quantity||!p.unit.trim())} onClick={()=>void save()}>Enregistrer les mignardises</button>
   {' '}<a href={'/liste-courses?prestation='+encodeURIComponent(d.eventId)}>Voir la liste de courses</a>
  </>}
 </section>
}
