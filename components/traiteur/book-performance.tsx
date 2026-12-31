'use client';
import {useEffect,useState} from 'react';
import {type PerformanceRow,type Transport,transportCost,transportMap,performanceTotals} from '../../lib/book-performance';
import {formatPaymentEuros} from '../../lib/dossier-payments';
import {BookAdminPage} from './book-admin-page';
const euro=(n?:number)=>n===undefined?'À renseigner':formatPaymentEuros(n);
const fmt=(n:number)=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(n);
function TransportEditor({row,onUpdate}:{row:PerformanceRow;onUpdate:(rows:PerformanceRow[])=>void}){
 const [draft,setDraft]=useState<Transport>(row.transport),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{setDraft(row.transport)},[row.version,row.destination]);
 const cost=transportCost(draft),map=transportMap(draft,row.place,row.address);
 const stale=draft.destination!==row.destination;
 async function save(){
  setError('');setBusy(true);
  try{
   const r=await fetch('/api/traiteur/performance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:row.id,version:row.version,transport:draft})});
   const x=await r.json();if(!r.ok)throw Error((x as {error?:string}).error||'Enregistrement impossible.');onUpdate(x as PerformanceRow[]);
  }catch(e){setError(e instanceof Error?e.message:'Échec de l’enregistrement.')}finally{setBusy(false)}
 }
 return <details className="pc-card"><summary><strong>{row.title}</strong> · {row.date||'Date à préciser'} · {row.signed?'Signé':'En cours de signature'} · {euro(row.transportCents)}</summary>
  <p>{row.formula||'Formule à préciser'} · {row.place||'Lieu à préciser'}{row.address?' · '+row.address:' · adresse à renseigner dans Lieux'}</p>
  <div className="book-summary">{[['Convives',row.guests??'À préciser'],[row.finalQuote?'Devis final':'Devis',euro(row.quoteCents)],['Acomptes reçus',euro(row.receivedCents)],['Frais saisis',euro(row.expensesCents)],['Postes équipe',row.missionSlots??'À préciser'],['Heures validées',row.validatedMinutes===undefined?'À préciser':fmt(row.validatedMinutes/60)+' h']].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
  <h3>Transport prévisionnel</h3>
  {stale&&<p role="alert">Le lieu a changé depuis le dernier relevé. Vérifiez le trajet et réinitialisez les distances et péages avant d’enregistrer. <button onClick={()=>setDraft(d=>({...d,destination:row.destination,km:null,toll:null}))}>Recalculer pour ce lieu</button></p>}
  <form onSubmit={e=>{e.preventDefault();void save()}}><div className="book-transport">
  <label>Départ<input required value={draft.origin} maxLength={240} onChange={e=>setDraft({...draft,origin:e.target.value})}/></label>
  {([['km','Distance aller (km)'],['toll','Péage aller (€)'],['rate','Coût kilométrique (€/km)'],['legs','Nombre total de trajets aller simples (tous véhicules)']] as const).map(([key,label])=><label key={key}>{label}<input type="number" step={key==='legs'?'1':'0.01'} min="0" value={draft[key]??''} onChange={e=>setDraft({...draft,[key]:e.target.value===''?null:Number(e.target.value)})} placeholder="À renseigner"/></label>)}
  </div><p>{map&&<a href={map} target="_blank" rel="noreferrer">Vérifier l’itinéraire sur Google Maps</a>} · Saisir 0 si aucun péage. Un aller-retour compte 2 trajets.</p>
  <p>Estimation transport ({stale?'ancien lieu':'saisie actuelle'}) : <strong>{euro(stale?undefined:cost)}</strong></p>
  <button disabled={busy||stale}>Enregistrer le transport</button>{error&&<p role="alert">{error}</p>}</form>
 </details>
}
function PerformanceContent({initial}:{initial:PerformanceRow[]}){
 const [rows,setRows]=useState(initial),[year,setYear]=useState(''),[signed,setSigned]=useState('all');
 useEffect(()=>setRows(initial),[initial]);
 const years=[...new Set(rows.map(r=>r.date.slice(0,4)).filter(Boolean))].sort();
 const filtered=rows.filter(r=>(!year||r.date.startsWith(year))&&(signed==='all'||r.signed===(signed==='yes'))).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
 const totals=performanceTotals(filtered);
 const item=(label:string,data:{value:number;known:number},money=false,divisor=1)=><div><small>{label}</small><strong>{money?euro(data.known?data.value:undefined):data.known?fmt(data.value/divisor):'—'}</strong><small>{data.known}/{filtered.length} dossiers renseignés</small></div>;
 return <><section className="pc-card"><div className="book-transport"><label>Année<select value={year} onChange={e=>setYear(e.target.value)}><option value="">Toutes</option>{years.map(y=><option key={y}>{y}</option>)}</select></label><label>Signature<select value={signed} onChange={e=>setSigned(e.target.value)}><option value="all">Toutes</option><option value="yes">Signés</option><option value="no">En cours</option></select></label></div>
 <div className="book-summary"><div><small>Prestations</small><strong>{filtered.length}</strong><small>{filtered.filter(r=>r.signed).length} signées</small></div>{item('Convives',totals.guests)}{item('Devis connus (final si disponible)',totals.quotes,true)}{item('Acomptes reçus',totals.received,true)}{item('Transport chiffré',totals.transport,true)}{item('Frais saisis',totals.expenses,true)}{item('Postes équipe',totals.slots)}{item('Heures validées',totals.minutes,false,60)}</div>
 <p className="pc-note">Indicateurs issus des dossiers, devis et pointages. Les données manquantes ne valent pas zéro. Transport prévisionnel à compléter après vérification de l’itinéraire : aucune distance, péage ou tarif estimé automatiquement. Les frais saisis peuvent inclure du transport ; ces deux totaux ne sont pas cumulés. Aucun calcul de marge sans coûts complets.</p></section>
 {filtered.length?filtered.map(r=><TransportEditor key={r.id} row={r} onUpdate={setRows}/>):<p>Aucune prestation pour cette sélection.</p>}</>
}
export default function BookPerformance(){return <BookAdminPage active="performance">{data=><PerformanceContent initial={data as PerformanceRow[]}/>}</BookAdminPage>}
