'use client';
import {useEffect,useState} from 'react';
import {mignardiseOptions,kitchenMignardiseChoices,mignardiseOptionForLine,unlinkedRecipe,unlinkedMignardise,type MignardiseLine} from '../lib/mignardise-production';
type Item={id:string;title:string;category:string;portion:string};
type Dossier={id:string;eventId:string;rev:number;name:string;date:string;covered:string[];lines:MignardiseLine[];legacy:string};
type Data={events:Dossier[];items:Item[];version:number};

export default function MignardiseProduction({onSaved}:{onSaved:()=>void}){
 const [data,setData]=useState<Data>(),[eventId,setEventId]=useState(''),[lines,setLines]=useState<MignardiseLine[]>([]),[error,setError]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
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
 const choices=kitchenMignardiseChoices({items:data?.items??[]});
 const newLine=(choice:typeof choices[number]):MignardiseLine=>{
  const option=mignardiseOptions.find(o=>o.id===choice.id)!;
  const fiche=data?.items.find(f=>f.id===choice.recipe);
  return {recipe:fiche?.id??unlinkedRecipe(option),catalogVersion:fiche?data!.version:0,label:fiche?.title??choice.label,quantity:0,unit:''};
 };
 return <section className="panel">
  <h2>Assortiment de mignardises · cuisine</h2>
  <p>Après le GO, choisir les fiches à réaliser et indiquer les quantités. Les ingrédients s’ajoutent à la liste de courses de la prestation.</p>
  {error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
  <button type="button" disabled={busy} onClick={()=>void load()}>Actualiser les prestations</button>
  {!d&&<p>{busy?'Chargement…':'Aucun assortiment validé au GO.'}</p>}
  {d&&<>
   <label>Prestation <select value={eventId} disabled={busy} onChange={e=>select(e.target.value)}>{data!.events.map(e=><option key={e.id} value={e.id}>{e.name} · {e.date.split('-').reverse().join('/')}</option>)}</select></label>
   {d.legacy&&<p style={{whiteSpace:'pre-line'}}><strong>Ancienne indication client, à vérifier (pas intégrée automatiquement) :</strong><br/>{d.legacy}</p>}
   <fieldset style={{display:'grid',gap:8,margin:'12px 0'}}><legend>Les six choix de l’assortiment</legend>
    {choices.map(choice=>{
     const existing=lines.filter(line=>mignardiseOptionForLine(line)?.id===choice.id);
     const covered=(!!choice.recipe&&d.covered.includes(choice.recipe))||existing.some(line=>d.covered.includes(line.recipe));
     const fiche=data!.items.find(f=>f.id===choice.recipe);
     return <div key={choice.id}>
      <label><input type="checkbox" checked={covered||existing.length>0} disabled={busy||covered} onChange={e=>setLines(old=>e.target.checked?[...old,newLine(choice)]:old.filter(line=>mignardiseOptionForLine(line)?.id!==choice.id))}/> {choice.label} <small>{covered?'Déjà inclus au GO':fiche?(fiche.portion?'Rendement : '+fiche.portion:'Fiche disponible'):choice.ambiguous?'Plusieurs fiches possibles · association à vérifier':'Fiche manquante · ingrédients à compléter'}</small></label>
      {fiche&&existing.length===1&&unlinkedMignardise(existing[0].recipe)&&!covered&&<button type="button" disabled={busy} onClick={()=>setLines(old=>old.map(p=>p.recipe===existing[0].recipe?{...p,recipe:fiche.id,label:fiche.title,catalogVersion:data!.version}:p))}>Associer la fiche disponible</button>}
     </div>;
    })}
   </fieldset>
   {lines.some(line=>!mignardiseOptionForLine(line))&&<p><small>Les choix antérieurs hors assortiment restent dans le tableau et ne sont pas supprimés automatiquement.</small></p>}
   {lines.some(line=>unlinkedMignardise(line.recipe))&&<p role="status">Les choix sans fiche sont enregistrables dans le plan de production. La liste de courses les signalera comme restant à compléter ; aucun ingrédient n’est inventé.</p>}
   {lines.length>0&&<div className="scroll"><table><thead><tr><th>Fiche cochée</th><th>Quantité</th><th>Unité</th><th/></tr></thead><tbody>
    {lines.map(line=>{
     const covered=d.covered.includes(line.recipe);
     return <tr key={line.recipe}><td>{unlinkedMignardise(line.recipe)?<>{line.label} <small>· Fiche à relier</small></>:<a href={'/fiches-equipe?id='+encodeURIComponent(line.recipe)+'&version='+line.catalogVersion}>{line.label}</a>}{covered&&<small> · déjà au GO, non compté en plus</small>}</td><td><input aria-label={'Quantité · '+line.label} type="number" min="0.001" step="any" value={line.quantity||''} disabled={busy||covered} onChange={e=>setLines(old=>old.map(p=>p.recipe===line.recipe?{...p,quantity:Number(e.target.value)}:p))}/></td><td><input aria-label={'Unité · '+line.label} value={line.unit} placeholder="pièces, kg…" disabled={busy||covered} onChange={e=>setLines(old=>old.map(p=>p.recipe===line.recipe?{...p,unit:e.target.value}:p))}/></td><td><button type="button" disabled={busy} onClick={()=>setLines(old=>old.filter(p=>p.recipe!==line.recipe))}>Retirer</button></td></tr>
    })}
   </tbody></table></div>}
   <button type="button" disabled={busy||lines.some(p=>!p.quantity||!p.unit.trim())} onClick={()=>void save()}>Enregistrer les mignardises</button>
   {' '}<a href={'/liste-courses?prestation='+encodeURIComponent(d.eventId)}>Voir la liste de courses</a>
  </>}
 </section>
}
