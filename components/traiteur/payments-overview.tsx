'use client';
import {useEffect,useRef,useState} from 'react';
import {formatPaymentEuros,paymentMonthlyForecast,paymentOverviewCells,paymentSteps,paymentQuoteLocks,paymentWarningDays,parseQuoteCents,validPaymentDate,type PaymentState} from '../../lib/dossier-payments';
import {expectedPaymentsIcs,outstandingPayments} from '../../lib/payment-expected-calendar';
type Cell=ReturnType<typeof paymentOverviewCells>[number];
type Row={id:string;version:number;title:string;eventDate:string;signed:boolean;quoteCents?:number;finalQuoteCents?:number;quoteLocked:boolean;cells:Cell[]};
type Snapshot={today:string;rows:Row[]};
type PaymentSnapshot={version:number;payments:PaymentState;eventDate:string;hasSignature:boolean;today:string};
type Action={type:'receive';id:Cell['id'];date:string}|{type:'revoke';id:Cell['id']}|{type:'quote';cents:number|null};
const format=(date:string)=>date.split('-').reverse().join('/');
const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const priority=(row:Row)=>row.cells.some(c=>c.tone==='red')?0:row.cells.some(c=>c.tone==='orange')?1:row.cells.some(c=>c.tone==='gray')?2:3;
const monthLabel=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'});
function MonthlyForecast({rows}:{rows:Row[]}){
 const {months,undated,missingQuotes,unsigned}=paymentMonthlyForecast(rows);
 return <section aria-label="Encaissements mensuels">
  <h3>Encaissements mensuels</h3>
  <p>Dossiers signés, regroupés par mois d’échéance. J−60 et J−30 sont calculés à partir de la date de la prestation. Les montants « marqués reçus » sont calculés sur le devis, pas relevés en banque.</p>
  {months.length>0?<div className="pc-payment-scroll pc-payment-monthly" tabIndex={0} role="region" aria-label="Prévisions par mois">
   <table><thead><tr><th scope="col">Mois d’échéance</th><th scope="col">Total prévu</th><th scope="col">Marqué reçu</th><th scope="col">Reste à encaisser</th></tr></thead>
    <tbody>{months.map(m=><tr key={m.month}><th scope="row">{monthLabel.format(new Date(m.month+'-01T00:00:00Z'))}</th><td>{formatPaymentEuros(m.expected)}</td><td>{formatPaymentEuros(m.received)}</td><td><strong>{formatPaymentEuros(m.outstanding)}</strong></td></tr>)}</tbody>
   </table>
  </div>:<p>Aucun acompte avec un montant et une échéance confirmés.</p>}
  {undated.count>0&&<p><strong>{formatPaymentEuros(undated.outstanding)}</strong> restent à encaisser hors calendrier : date manquante ou à vérifier. {formatPaymentEuros(undated.received)} sont déjà marqués reçus hors calendrier.</p>}
  {missingQuotes>0&&<p>Dossiers signés sans montant de devis : <strong>{missingQuotes}</strong>. Ils ne sont pas inclus dans les sommes.</p>}
  {unsigned>0&&<p>Dossiers non signés, hors prévision : <strong>{unsigned}</strong>.</p>}
 </section>;
}
function OutstandingPayments({rows,today,disabled,onOpen}:{rows:Row[];today:string;disabled:boolean;onOpen:(id:string)=>void}){
 const {dated,undated,missingQuotes,datedCents,undatedCents}=outstandingPayments(rows);
 function download(){
  const url=URL.createObjectURL(new Blob([expectedPaymentsIcs(dated)],{type:'text/calendar;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='paiements-attendus-'+today+'.ics';
  document.body.appendChild(link);link.click();link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section aria-label="Paiements attendus">
  <h3>Paiements attendus</h3>
  <p>Échéances non marquées reçues des dossiers signés, toutes prestations confondues.</p>
  <p><strong>{formatPaymentEuros(datedCents+undatedCents)}</strong> à encaisser pour {dated.length+undated.length} échéances renseignées en montant.</p>
  <div className="pc-payment-views"><button type="button" disabled={!dated.length} onClick={download}>Télécharger les échéances iCal (.ics)</button></div>
  <p>À importer dans un agenda privé. Seules les échéances datées sont exportées, sans noms ni montants. Le fichier ne se synchronise pas : pour un nouvel export, remplace le calendrier d’import.</p>
  {dated.length>0?<div className="pc-payment-scroll pc-payment-monthly" tabIndex={0} role="region" aria-label="Échéances attendues par date">
   <table><thead><tr><th scope="col">Échéance</th><th scope="col">Prestation</th><th scope="col">Paiement</th><th scope="col">Montant TTC</th></tr></thead>
    <tbody>{dated.map(row=><tr key={row.dossierId+':'+row.id}><td><time dateTime={row.date}>{format(row.date)}</time>{row.date<today&&<small>En retard</small>}</td><th scope="row"><button type="button" className="pc-inline" disabled={disabled} onClick={()=>onOpen(row.dossierId)}>{row.title}</button></th><td>{row.label}</td><td>{formatPaymentEuros(row.amountCents)}</td></tr>)}</tbody>
    <tfoot><tr><th scope="row" colSpan={3}>Reste à encaisser, avec échéance datée</th><td><strong>{formatPaymentEuros(datedCents)}</strong></td></tr></tfoot>
   </table>
  </div>:<p>Aucun paiement attendu avec une date à exporter.</p>}
  {undated.length>0&&<div className="pc-payment-scroll pc-payment-monthly" tabIndex={0} role="region" aria-label="Paiements attendus sans date confirmée">
   <table><caption>Dates à vérifier, non exportées ({formatPaymentEuros(undatedCents)})</caption><thead><tr><th scope="col">Prestation</th><th scope="col">Paiement</th><th scope="col">Montant TTC</th></tr></thead>
    <tbody>{undated.map(row=><tr key={row.dossierId+':'+row.id}><th scope="row"><button type="button" className="pc-inline" disabled={disabled} onClick={()=>onOpen(row.dossierId)}>{row.title}</button></th><td>{row.label}</td><td>{formatPaymentEuros(row.amountCents)}</td></tr>)}</tbody>
   </table>
  </div>}
  {missingQuotes>0&&<p>Dossiers signés sans montant de devis : <strong>{missingQuotes}</strong>. Ils ne sont pas inclus dans les sommes.</p>}
 </section>;
}
export default function PaymentsOverview({disabled,onOpen,refreshKey}:{disabled:boolean;refreshKey?:number;onOpen:(id:string)=>void}){
 const [open,setOpen]=useState(false),[reload,setReload]=useState(0),[data,setData]=useState<Snapshot>(),[error,setError]=useState('');
 const [saving,setSaving]=useState(false),[writeError,setWriteError]=useState(''),[note,setNote]=useState('');
 const [view,setView]=useState<'installments'|'monthly'|'outstanding'>('installments');
 const [editing,setEditing]=useState<{id:string;value:string}|null>(null),[amountError,setAmountError]=useState('');
 const inFlight=useRef(false);
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('tous');
 useEffect(()=>{
  const requested=new URLSearchParams(location.search).get('paiements');
  if(requested==='mensuel'||requested==='attendus'){
   setOpen(true);setView(requested==='mensuel'?'monthly':'outstanding');
  }
 },[]);
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  setData(undefined);setError('');setWriteError('');setNote('');setEditing(null);setAmountError('');
  fetch('/api/traiteur/payments?vue=ensemble',{cache:'no-store',credentials:'same-origin',signal:controller.signal}).then(async res=>{
   const snapshot=await res.json() as Snapshot&{error?:string};
   if(!res.ok)throw Error(snapshot.error);
   if(!controller.signal.aborted){
    snapshot.rows.sort((a,b)=>priority(a)-priority(b)||(a.eventDate||'9999').localeCompare(b.eventDate||'9999')||a.title.localeCompare(b.title,'fr'));
    setData(snapshot);
   }
  }).catch((e:Error)=>{if(!controller.signal.aborted)setError(e.message||'Paiements indisponibles.')});
  return()=>controller.abort();
 },[open,reload,refreshKey]);
 async function act(row:Row,action:Action){
  if(inFlight.current||writeError)return false;
  inFlight.current=true;setSaving(true);setNote('');
  try{
   const res=await fetch('/api/traiteur/payments?dossier='+encodeURIComponent(row.id),{
    method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({version:row.version,action}),
   });
   const {version,payments,eventDate,hasSignature,today,error:rejection}=await res.json() as PaymentSnapshot&{error?:string};
   if(!res.ok)throw Error(rejection);
   const cells=paymentOverviewCells(payments,eventDate,today,hasSignature);
   setData(old=>old&&({...old,today,rows:old.rows.map(r=>r.id===row.id?{...r,version,eventDate,signed:hasSignature,quoteCents:payments.quoteCents,finalQuoteCents:payments.finalQuoteCents,quoteLocked:paymentQuoteLocks(payments).estimate,cells}:r)}));
   setNote(row.title+' : '+(action.type==='quote'?'montant du devis mis à jour.':action.type==='revoke'?'marquage « reçu » retiré.':'acompte marqué reçu.'));
   return true;
  }catch{
   setWriteError('Impossible de confirmer la mise à jour. Actualise le tableau avant de réessayer.');
   return false;
  }finally{inFlight.current=false;setSaving(false)}
 }
 async function toggle(row:Row,cell:Cell){
  if(inFlight.current||writeError)return;
  if(cell.received&&!window.confirm('Retirer le marquage « reçu » pour '+row.title+' ? Aucun remboursement ne sera effectué.'))return;
  await act(row,cell.received?{type:'revoke',id:cell.id}:{type:'receive',id:cell.id,date:''});
 }
 async function saveQuote(row:Row,value:string){
  const cents=parseQuoteCents(value);
  if(cents===undefined){setAmountError('Saisis un montant en euros avec deux décimales au maximum.');return}
  if(cents===null&&row.quoteCents!==undefined&&!window.confirm('Effacer le montant du devis pour '+row.title+' ? Les marquages « reçu » restent inchangés.'))return;
  if(cents===(row.quoteCents??null)||await act(row,{type:'quote',cents})){
   setEditing(null);setAmountError('');
  }
 }
 const rows=(data?.rows??[]).filter(row=>
  (!query.trim()||normalize(row.title+' '+row.eventDate+' '+format(row.eventDate)).includes(normalize(query.trim())))&&
  (filter==='tous'||row.cells.some(cell=>cell.tone===filter))
 );
 return <section className="pc-card pc-payments-overview">
  <button type="button" aria-expanded={open} disabled={saving} aria-controls="pc-payments-table" onClick={()=>{if(!open){setData(undefined);setError('')}setOpen(!open)}}>Vue d’ensemble des paiements</button>
  <div id="pc-payments-table" hidden={!open}>
   <div className="pc-payment-views" aria-label="Vues des paiements">
    <button type="button" aria-pressed={view==='installments'} disabled={saving} onClick={()=>setView('installments')}>Par prestation</button>
    <button type="button" aria-pressed={view==='outstanding'} disabled={saving} onClick={()=>setView('outstanding')}>Paiements attendus · iCal</button>
    <button type="button" aria-pressed={view==='monthly'} disabled={saving} onClick={()=>setView('monthly')}>Encaissements mensuels</button>
    <button type="button" disabled={saving||(!data&&!error)} onClick={()=>{setData(undefined);setReload(n=>n+1)}}>Actualiser</button>
   </div>
   {note&&<p role="status">{note}</p>}
   {writeError&&<p role="alert">{writeError}</p>}
   {error&&<p role="alert">{error}</p>}
   {!error&&!data&&open&&<p role="status">Chargement des échéances…</p>}
   {data&&view==='outstanding'&&<OutstandingPayments rows={data.rows} today={data.today} disabled={disabled} onOpen={onOpen}/>}
   {data&&view==='monthly'&&<MonthlyForecast rows={data.rows}/>}
   {data&&view==='installments'&&<>
    <p>Vert : reçu ou dans les temps · Orange : échéance dans les {paymentWarningDays} jours · Rouge : en retard · Gris : à vérifier.</p>
    <div className="pc-payment-filters">
     <label>Rechercher une prestation<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nom ou date"/></label>
     <label>Échéances<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="tous">Toutes</option><option value="red">En retard</option><option value="orange">Échéance proche</option><option value="gray">À vérifier</option></select></label>
    </div>
    <p role="status">{rows.length} sur {data.rows.length} prestations · situation au {format(data.today)}</p>
    {rows.length===0?<p>Aucune prestation pour cette recherche.</p>:<div className="pc-payment-scroll" tabIndex={0} role="region" aria-label="Échéances par prestation">
     <table><thead><tr><th scope="col">Prestation</th><th scope="col">Devis initial TTC</th><th scope="col">1er acompte <small>30 % · signature</small></th><th scope="col">2e acompte <small>40 % · J−60</small></th><th scope="col">Solde <small>30 % estimé ou ajusté · J−30</small></th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.id}><th scope="row"><button type="button" className="pc-inline" disabled={disabled} onClick={()=>onOpen(row.id)}>{row.title}</button><small>{validPaymentDate(row.eventDate)?format(row.eventDate):'Date à préciser'}{!row.signed?' · À signer':''}</small></th>
       <td>{editing?.id===row.id?<form className="pc-payment-quote" onSubmit={e=>{e.preventDefault();void saveQuote(row,editing.value)}}>
        <input aria-label={row.title+' : montant du devis TTC en euros'} inputMode="decimal" maxLength={14} placeholder="Ex. 12 000,00" disabled={saving||!!writeError} value={editing.value} onChange={e=>{setEditing({id:row.id,value:e.target.value});setAmountError('')}}/>
        {amountError&&<small role="alert">{amountError}</small>}
        <button type="submit" disabled={saving||!!writeError}>Enregistrer</button>
        <button type="button" className="pc-inline" disabled={saving} onClick={()=>{setEditing(null);setAmountError('')}}>Annuler</button>
       </form>:<><strong>{row.quoteCents===undefined?'Non renseigné':formatPaymentEuros(row.quoteCents)}</strong><small><button type="button" className="pc-inline" disabled={saving||!!writeError||!!editing||row.quoteLocked} aria-label={(row.quoteCents===undefined?'Saisir':'Modifier')+' le montant du devis : '+row.title} onClick={()=>setEditing({id:row.id,value:row.quoteCents===undefined?'':(row.quoteCents/100).toFixed(2).replace('.',',')})}>{row.quoteCents===undefined?'Saisir':row.quoteLocked?'Figé':'Modifier'}</button></small>{row.finalQuoteCents!==undefined&&<small>Final : {formatPaymentEuros(row.finalQuoteCents)}</small>}</>}</td>
       {row.cells.map((cell,index)=><td key={cell.id}><div className={'pc-payment-cell pc-payment-'+cell.tone}>
        {cell.amountCents!==undefined&&<strong className="pc-payment-amount">{formatPaymentEuros(cell.amountCents)}</strong>}
        <span>{cell.label}</span>{!!cell.creditCents&&<small>Écart : {formatPaymentEuros(cell.creditCents)}</small>}{cell.receivedDate&&<small>Reçu le {format(cell.receivedDate)}</small>}{cell.due&&<small>{!cell.dueConfirmed?'Échéance théorique : ':'Échéance : '}{format(cell.due)}</small>}
        <label className="pc-payment-check"><input type="checkbox" checked={cell.received} disabled={saving||!!writeError} aria-label={row.title+' : acompte '+(index+1)+' ('+paymentSteps[index].share+' %), reçu'} onChange={()=>void toggle(row,cell)}/> Reçu</label>
       </div></td>)}
      </tr>)}</tbody>
     </table>
    </div>}
   </>}
  </div>
 </section>;
}
