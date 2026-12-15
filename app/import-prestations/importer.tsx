'use client';
import {useEffect,useState} from 'react';
type Row={source:string;name:string;date:string;change:'add'|'same'|'enrich'|'review';note?:string};
type Result={stamp:string;decisions:Row[];candidates:string[];kept:string[];historical:number;applied:boolean;error?:string};
const names={add:'À ajouter',same:'Déjà présente',enrich:'À compléter',review:'À vérifier'};
export default function Importer(){
 const [isReady,ready]=useState(false),[busy,working]=useState(false),[items,rows]=useState<unknown>(null),[res,result]=useState<Result|null>(null),[error,fail]=useState(''),[clean,setClean]=useState(true);
 useEffect(()=>{fetch('/api/import-prestations',{cache:'no-store'}).then(x=>{ready(x.ok);if(!x.ok)fail('Connexion Responsable requise.')}).catch(()=>fail('Connexion indisponible.'));},[]);
 const [demo,selectDemo]=useState(false);
 const run=async(mode:'preview'|'apply')=>{
  if(busy||(!items&&!demo)||!isReady)return;
  working(true);fail('');
  try{
   const r=await fetch('/api/import-prestations',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({mode,rows:items,clean,archiveDemos:demo,stamp:res?.stamp})});
   const v=await r.json() as Result;if(!r.ok)throw Error(v.error||'Import impossible.');result(v);
  }catch(e){fail(e instanceof Error?e.message:'Import impossible.');result(null)}finally{working(false)}
 };
 return <main className="content" style={{margin:'0 auto',maxWidth:1040,width:'100%'}}>
  <a href="/">← Retour au site Équipe</a><h1 style={{marginTop:16}}>Importer les prestations</h1>
  <p>Seules les prestations à venir sont importées, à la date de Paris. Aucun atelier, compte ou billet n’est modifié.</p>
  {error&&<p role="alert" className="notice">{error}</p>}
  {isReady&&<section className="panel">
   <label className="actions"><input type="checkbox" checked={demo} disabled={busy} onChange={e=>{selectDemo(e.target.checked);result(null);fail('')}}/> Archiver seulement les trois prestations de démonstration et conserver leurs données dans les archives</label>
   {!demo&&<><label className="field">Fichier JSON privé préparé à partir du calendrier<input type="file" accept=".json,application/json" disabled={busy} onChange={async e=>{
    const f=e.target.files?.[0];result(null);rows(null);fail('');if(!f)return;
    try{if(f.size>150000)throw Error('Fichier trop volumineux.');rows(JSON.parse(await f.text()))}catch(err){fail(err instanceof Error?err.message:'Fichier illisible.')}
   }}/></label>
   <label className="actions"><input type="checkbox" checked={clean} disabled={busy} onChange={e=>{setClean(e.target.checked);result(null)}}/> Archiver uniquement les prestations fictives dont les données sont intactes</label></>}
   <div className="actions" style={{marginTop:14}}><button type="button" className="primary" disabled={(!items&&!demo)||busy} onClick={()=>void run('preview')}>Prévisualiser sans rien modifier</button>
    {res&&!res.applied&&<button type="button" disabled={busy} onClick={()=>{if(confirm(demo?'Archiver uniquement les démos indiquées dans cet aperçu ?':'Appliquer cet aperçu au planning Équipe ? Les lignes à vérifier ne seront pas importées.'))void run('apply')}}>{demo?'Archiver les démos indiquées':'Appliquer l’import'}</button>}</div>
  </section>}
  {res&&<section className="panel" style={{marginTop:20}}>
   <h2>{res.applied?'Import appliqué':'Aperçu de l’import'}</h2>
   <p>{Object.entries(names).map(([k,label])=>label+' : '+res.decisions.filter(a=>a.change===k).length).join(' · ')}</p>
   <p>{res.historical?res.historical+' ligne(s) historique(s) non importée(s). ':''}{res.candidates.length} prestation(s) de démo {res.applied?'archivée(s)':'à archiver'}. {res.kept.length?res.kept.length+' exemple(s) protégés et conservés.':''}</p>
   <ul>{res.candidates.map(x=><li key={x}>{x}</li>)}</ul>
   <div className="scroll"><table><thead><tr><th>Date</th><th>Prestation</th><th>Décision</th><th>Référence source</th></tr></thead><tbody>
    {res.decisions.filter(x=>x.change!=='same').map(x=><tr key={x.source}><td>{x.date}</td><td>{x.name}</td><td>{names[x.change]}{x.note?' · '+x.note:''}</td><td>{x.source}</td></tr>)}
   </tbody></table></div>
  </section>}
 </main>
}
