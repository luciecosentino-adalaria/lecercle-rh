'use client';
import {useEffect,useRef,useState} from 'react';
import {paymentSchedule,paymentAmounts,formatPaymentEuros,parseQuoteCents,paymentInputValue,paymentQuoteLocks,validPaymentDate,type PaymentState} from '../../lib/dossier-payments';

type Snapshot={version:number;payments:PaymentState;eventDate:string;hasSignature:boolean;today:string};
const format=(date:string)=>date.split('-').reverse().join('/');
export function DossierPayments({dossierId,onChange}:{dossierId:string;onChange?:()=>void}){
 const url='/api/traiteur/payments?dossier='+encodeURIComponent(dossierId);
 const [data,setData]=useState<Snapshot>(),[error,setError]=useState(''),[note,setNote]=useState('');
 const [busy,setBusy]=useState(true),[reload,setReload]=useState(0);
 const [dates,setDates]=useState<Record<string,string>>({}),[signature,setSignature]=useState('');
 const [estimate,setEstimate]=useState(''),[finalQuote,setFinalQuote]=useState(''),[amountError,setAmountError]=useState('');
 const inFlight=useRef(false),mutation=useRef<AbortController|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  setBusy(true);setError('');setData(undefined);
  fetch(url,{cache:'no-store',signal:controller.signal}).then(async r=>{
   const value=await r.json() as Snapshot&{error?:string};if(!r.ok)throw Error(value.error);
   setData(value);setDates({});setSignature(value.payments.signatureDate||'');setEstimate(paymentInputValue(value.payments.quoteCents));setFinalQuote(paymentInputValue(value.payments.finalQuoteCents));setAmountError('');
  }).catch((e:Error)=>{if(!controller.signal.aborted)setError(e.message||'Paiements indisponibles.')}).finally(()=>{if(!controller.signal.aborted)setBusy(false)});
  return()=>{controller.abort();mutation.current?.abort();inFlight.current=false};
 },[url,reload]);
 async function act(action:{type:string;id?:string;date?:string;cents?:number|null}){
  if(!data||inFlight.current)return;
  inFlight.current=true;const c=new AbortController();mutation.current=c;
  setBusy(true);setError('');setNote('');
  try{
   const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:data.version,action}),signal:c.signal});
   const next=await r.json() as Snapshot&{error?:string};
   if(!r.ok)throw Error(next.error);
   setData(next);setNote(action.type==='revoke'?'Marquage « reçu » annulé.':action.type==='signature'?'Date de signature mise à jour.':action.type==='quote'?'Devis initial enregistré.':action.type==='finalQuote'?'Solde recalculé.':'Paiement marqué reçu.');
   if(action.type==='quote')setEstimate(paymentInputValue(next.payments.quoteCents));
   if(action.type==='finalQuote')setFinalQuote(paymentInputValue(next.payments.finalQuoteCents));
   const id=action.id;
   if(id&&(action.type==='receive'||action.type==='revoke'))setDates(old=>({...old,[id]:''}));
   onChange?.();
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'Échec de l’enregistrement.')}
  finally{if(!c.signal.aborted){inFlight.current=false;setBusy(false)}}
 }
 function saveAmount(type:'quote'|'finalQuote',value:string){
  const cents=parseQuoteCents(value);
  if(cents===undefined){setAmountError('Saisis un montant en euros avec deux décimales au maximum.');return}
  if(cents===null&&!window.confirm(type==='quote'?'Effacer le montant du devis initial ?':'Effacer le total réel et revenir au solde estimé ?'))return;
  setAmountError('');void act({type,cents});
 }
 const amounts=paymentAmounts(data?.payments.quoteCents,data?.payments.finalQuoteCents);
 const locks=data?paymentQuoteLocks(data.payments):{estimate:true,final:true};
 const isFinal=data?.payments.finalQuoteCents!==undefined;
 const rows=data?paymentSchedule(data.payments,data.eventDate,data.today,data.hasSignature):[];
 return <div className="pc-card">
  <h3>Suivi des paiements</h3>
  <p>Suivi interne. Aucun paiement ni message n’est envoyé.</p>
  {error&&<div role="alert"><p>{error}</p><button type="button" disabled={busy} onClick={()=>{setNote('');setReload(x=>x+1)}}>Recharger</button></div>}
  {busy&&!data&&<p role="status">Chargement…</p>}
  {note&&<p role="status">{note}</p>}
  {data&&<>
   <section className="pc-note" aria-label="Date de l’événement et calcul des échéances">
    <strong>Date de l’événement : </strong>{validPaymentDate(data.eventDate)?<time dateTime={data.eventDate}>{format(data.eventDate)}</time>:'À préciser'}
    <p>{validPaymentDate(data.eventDate)?'Les échéances J−60 et J−30 sont calculées en jours calendaires à partir de cette date.':'Impossible de calculer J−60 et J−30 sans la date de l’événement. Vérifie la date dans le Roadbook ou le planning lié.'}</p>
   </section>
   <section className="pc-note" aria-label="Montants du devis">
    <form className="pc-payment-quote" onSubmit={e=>{e.preventDefault();saveAmount('quote',estimate)}}>
     <label>Montant estimé du premier devis (TTC) <input inputMode="decimal" maxLength={14} placeholder="Ex. 10 000,00" value={estimate} disabled={busy||locks.estimate} onChange={e=>{setEstimate(e.target.value);setAmountError('')}}/></label>
     <button type="submit" disabled={busy||locks.estimate||estimate===paymentInputValue(data.payments.quoteCents)}>Enregistrer le devis initial</button>
    </form>
    <p>{locks.estimate?'Le devis initial est figé : un acompte est déjà marqué reçu ou le montant réel est renseigné.':'Ce montant calcule les échéances à 30 %, 40 % et 30 %.'}</p>
    <form className="pc-payment-quote" onSubmit={e=>{e.preventDefault();saveAmount('finalQuote',finalQuote)}}>
     <label>Montant final réel (TTC) <input inputMode="decimal" maxLength={14} placeholder="À renseigner à la fin" value={finalQuote} disabled={busy||locks.final} onChange={e=>{setFinalQuote(e.target.value);setAmountError('')}}/></label>
     <button type="submit" disabled={busy||locks.final||finalQuote===paymentInputValue(data.payments.finalQuoteCents)}>Enregistrer le montant final</button>
    </form>
    <p>{data.payments.quoteCents===undefined?'Enregistre d’abord le devis initial.':data.payments.received.j30?'Le solde est marqué reçu. Vérifie-le avant de modifier le montant final.':'Le montant final recalcule uniquement le solde : total réel moins les deux premiers acomptes.'}</p>
    {amountError&&<p role="alert">{amountError}</p>}
   </section>
   <p><strong>{rows.filter(x=>x.receipt).length}/3 reçus</strong> · {rows.filter(x=>x.status==='En retard'&&!(x.id==='j30'&&isFinal&&amounts?.j30===0)).length} en retard · {rows.filter(x=>x.status==='À vérifier'&&!(x.id==='j30'&&isFinal&&amounts?.j30===0&&!amounts.creditCents)).length} à vérifier</p>
   <div className="pc-note">
    <label>Date réelle de signature <input type="date" value={signature} min="2000-01-01" max={data.today} disabled={busy||!data.hasSignature} onChange={e=>setSignature(e.target.value)}/></label>
    {' '}<button type="button" disabled={busy||!data.hasSignature||signature===(data.payments.signatureDate||'')} onClick={()=>void act({type:'signature',date:signature})}>Enregistrer la date</button>
    <p>{!data.hasSignature?'Le dossier doit d’abord être marqué signé dans Validation.':!data.payments.signatureDate?'Vérifie la date sur le devis signé : le jour de saisie n’est pas utilisé.':'Date renseignée à partir du devis signé.'}</p>
   </div>
   {rows.map(x=><section className="pc-note" key={x.id} aria-label={x.share+' % '+x.label}>
    <h4>{x.id==='j30'&&isFinal?'Solde ajusté':x.share+' %'} · {x.label}{amounts&&' · '+formatPaymentEuros(amounts[x.id])}</h4>
    <p><strong>{x.id==='j30'&&isFinal&&amounts?.j30===0&&!x.receipt?(amounts.creditCents?'Écart à régulariser':'Aucun solde à encaisser'):x.status}</strong> · {x.due?'Échéance '+format(x.due):x.id==='signature'?'Date de signature à renseigner':'Échéance non calculée'}</p>
    {x.id==='j30'&&!!amounts?.creditCents&&<p>Les deux premiers acomptes prévus dépassent le total réel de {formatPaymentEuros(amounts.creditCents)}. Vérifie les encaissements avant toute régularisation.</p>}
    {x.beforeSignature&&<p>Cette échéance théorique précède la signature réelle ; à vérifier sans modification automatique.</p>}
    {x.receipt
     ?<><p>{x.receipt.date?'Reçu le '+format(x.receipt.date):'Date de réception non renseignée.'}</p>
      <button type="button" disabled={busy} onClick={()=>{if(confirm('Annuler le marquage reçu de cette échéance ? Cette action ne rembourse rien.'))void act({type:'revoke',id:x.id})}}>Annuler le marquage reçu</button></>
     :<><label>Date de réception (facultative) <input type="date" min="2000-01-01" max={data.today} value={dates[x.id]||''} disabled={busy} onChange={e=>setDates(old=>({...old,[x.id]:e.target.value}))}/></label>
      {' '}<button type="button" disabled={busy} onClick={()=>void act({type:'receive',id:x.id,date:dates[x.id]||''})}>Marquer reçu</button></>}
   </section>)}
  </>}
 </div>;
}
