'use client';
import {useEffect,useRef,useState} from 'react';
import {paymentSchedule,paymentAmounts,formatPaymentEuros,type PaymentState} from '../../lib/dossier-payments';

type Snapshot={version:number;payments:PaymentState;eventDate:string;hasSignature:boolean;today:string};
const format=(date:string)=>date.split('-').reverse().join('/');
export function DossierPayments({dossierId}:{dossierId:string}){
 const url='/api/traiteur/payments?dossier='+encodeURIComponent(dossierId);
 const [data,setData]=useState<Snapshot>(),[error,setError]=useState(''),[note,setNote]=useState('');
 const [busy,setBusy]=useState(true),[reload,setReload]=useState(0);
 const [dates,setDates]=useState<Record<string,string>>({}),[signature,setSignature]=useState('');
 const inFlight=useRef(false),mutation=useRef<AbortController|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  setBusy(true);setError('');setData(undefined);
  fetch(url,{cache:'no-store',signal:controller.signal}).then(async r=>{
   const value=await r.json() as Snapshot&{error?:string};if(!r.ok)throw Error(value.error);
   setData(value);setDates({});setSignature(value.payments.signatureDate||'');
  }).catch((e:Error)=>{if(!controller.signal.aborted)setError(e.message||'Paiements indisponibles.')}).finally(()=>{if(!controller.signal.aborted)setBusy(false)});
  return()=>{controller.abort();mutation.current?.abort();inFlight.current=false};
 },[url,reload]);
 async function act(action:Record<string,string>){
  if(!data||inFlight.current)return;
  inFlight.current=true;const c=new AbortController();mutation.current=c;
  setBusy(true);setError('');setNote('');
  try{
   const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:data.version,action}),signal:c.signal});
   const next=await r.json() as Snapshot&{error?:string};
   if(!r.ok)throw Error(next.error);
   setData(next);setNote(action.type==='revoke'?'Marquage « reçu » annulé.':action.type==='signature'?'Date de signature mise à jour.':'Paiement marqué reçu.');
   if(action.type==='receive'||action.type==='revoke')setDates(old=>({...old,[action.id]:''}));
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'Échec de l’enregistrement.')}
  finally{if(!c.signal.aborted){inFlight.current=false;setBusy(false)}}
 }
 const amounts=paymentAmounts(data?.payments.quoteCents);
 const rows=data?paymentSchedule(data.payments,data.eventDate,data.today,data.hasSignature):[];
 return <div className="pc-card">
  <h3>Suivi des paiements</h3>
  <p>Suivi interne. Les montants sont calculés sur le devis, pas sur les virements reçus. Aucun paiement ni message n’est envoyé.</p>
  {error&&<div role="alert"><p>{error}</p><button type="button" disabled={busy} onClick={()=>{setNote('');setReload(x=>x+1)}}>Recharger</button></div>}
  {busy&&!data&&<p role="status">Chargement…</p>}
  {note&&<p role="status">{note}</p>}
  {data&&<>
   {data.payments.quoteCents!==undefined&&<p><strong>Devis TTC : {formatPaymentEuros(data.payments.quoteCents)}</strong></p>}
   <p><strong>{rows.filter(x=>x.receipt).length}/3 reçus</strong> · {rows.filter(x=>x.status==='En retard').length} en retard · {rows.filter(x=>x.status==='À vérifier').length} à vérifier</p>
   <div className="pc-note">
    <label>Date réelle de signature <input type="date" value={signature} min="2000-01-01" max={data.today} disabled={busy||!data.hasSignature} onChange={e=>setSignature(e.target.value)}/></label>
    {' '}<button type="button" disabled={busy||!data.hasSignature||signature===(data.payments.signatureDate||'')} onClick={()=>void act({type:'signature',date:signature})}>Enregistrer la date</button>
    <p>{!data.hasSignature?'Le dossier doit d’abord être marqué signé dans Validation.':!data.payments.signatureDate?'Vérifie la date sur le devis signé : le jour de saisie n’est pas utilisé.':'Date renseignée à partir du devis signé.'}</p>
   </div>
   {rows.map(x=><section className="pc-note" key={x.id} aria-label={x.share+' % '+x.label}>
    <h4>{x.share} % · {x.label}{amounts&&' · '+formatPaymentEuros(amounts[x.id])}</h4>
    <p><strong>{x.status}</strong> · {x.due?'Échéance '+format(x.due):'Échéance à renseigner'}</p>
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
