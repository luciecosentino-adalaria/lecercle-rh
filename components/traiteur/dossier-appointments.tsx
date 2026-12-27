'use client';
import {useEffect,useRef,useState} from 'react';
import {appointmentTypes,compareAppointments,type AppointmentKind,type DossierAppointments,type ManagementCalendar} from '../../lib/dossier-appointments';

import {formatPaymentEuros} from '../../lib/dossier-payments';
import './dossier-appointments.css';

const endpoint='/api/traiteur/rendez-vous';
const formatDate=(date:string)=>date.split('-').reverse().join('/');
type Snapshot={version:number;appointments:DossierAppointments};
async function read<T>(res:Response):Promise<T>{
 const value=await res.json() as T&{error?:string};
 if(!res.ok)throw Error(value.error||'Planning des rendez-vous indisponible.');
 return value;
}
export function DossierAppointmentsEditor({dossierId,onChange}:{dossierId:string;onChange:()=>void}){
 const url=endpoint+'?dossier='+encodeURIComponent(dossierId);
 const [data,setData]=useState<Snapshot>(),[draft,setDraft]=useState<DossierAppointments>();
 const [reload,setReload]=useState(0),[saving,setSaving]=useState(false),[error,setError]=useState(''),[note,setNote]=useState('');
 const mutation=useRef<AbortController|null>(null);
 useEffect(()=>{
  const request=new AbortController();
  setData(undefined);setDraft(undefined);setError('');setNote('');
  fetch(url,{cache:'no-store',signal:request.signal}).then(read<Snapshot>).then(value=>{
   if(request.signal.aborted)return;
   setData(value);setDraft(value.appointments);
  }).catch((e:Error)=>{if(!request.signal.aborted)setError(e.message)});
  return()=>{request.abort();mutation.current?.abort();mutation.current=null;};
 },[url,reload]);
 function update(kind:AppointmentKind,field:'date'|'time',value:string){
  setDraft(previous=>previous&&({...previous,[kind]:field==='date'&&!value?{date:'',time:''}:{...previous[kind],[field]:value}}));
  setNote('');
 }
 async function save(){
  if(!data||!draft||mutation.current)return;
  const controller=new AbortController();mutation.current=controller;
  setSaving(true);setError('');setNote('');
  try{
   const next=await read<Snapshot>(await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:controller.signal,body:JSON.stringify({version:data.version,appointments:draft})}));
   if(controller.signal.aborted)return;
   setData(next);setDraft(next.appointments);
   setNote('Rendez-vous enregistrés dans le planning interne.');
   onChange();
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Échec de l’enregistrement.')}
  finally{if(!controller.signal.aborted){mutation.current=null;setSaving(false)}}
 }
 const changed=!!draft&&!!data&&appointmentTypes.some(kind=>draft[kind.id].date!==data.appointments[kind.id].date||draft[kind.id].time!==data.appointments[kind.id].time);
 return <section className="pc-card" id="pc-client-appointments" aria-labelledby="pc-client-appointments-title">
  <h3 id="pc-client-appointments-title">Rendez-vous du dossier</h3>
  <p>Planning interne. Sans heure, le rendez-vous apparaît sur la journée entière. Aucune invitation n’est envoyée.</p>
  {error&&<div role="alert"><p>{error}</p><button type="button" disabled={saving} onClick={()=>{if(!changed||window.confirm('Abandonner la saisie non enregistrée et recharger ?'))setReload(n=>n+1)}}>Recharger</button></div>}
  {note&&<p role="status">{note}</p>}
  {!draft&&!error&&<p role="status">Chargement…</p>}
  {draft&&<form onSubmit={e=>{e.preventDefault();void save();}}>
   <div className="pc-grid">{appointmentTypes.map(kind=><fieldset className="pc-time-pair" key={kind.id}>
    <legend>{kind.label}</legend><div className="pc-grid">
     <label className="pc-field">Date <input aria-label={'Date du rendez-vous '+kind.label} type="date" min="2000-01-01" max="2099-12-31" value={draft[kind.id].date} disabled={saving} onChange={e=>update(kind.id,'date',e.target.value)}/></label>
     <label className="pc-field">Heure (facultative) <input aria-label={'Heure du rendez-vous '+kind.label} type="time" value={draft[kind.id].time} disabled={saving||!draft[kind.id].date} onChange={e=>update(kind.id,'time',e.target.value)}/></label>
    </div>
   </fieldset>)}</div>
   <button type="submit" className="pc-primary" disabled={saving||!changed}>{saving?'Enregistrement…':'Enregistrer les rendez-vous'}</button>
  </form>}
 </section>;
}
const googleCalendarSetup='https://calendar.google.com/calendar/r/settings/addbyurl';
function CalendarSubscription(){
 const url='/api/traiteur/calendrier-abonnement';
 type Subscription={active:boolean;url?:string;mode?:'detaille'};
 const [detailed,setDetailed]=useState(false);
 const [data,setData]=useState<Subscription>(),[error,setError]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{
  const request=new AbortController();
  fetch(url,{cache:'no-store',signal:request.signal}).then(read<Subscription>).then(value=>{if(!request.signal.aborted)setData(value);})
   .catch((e:Error)=>{if(!request.signal.aborted)setError(e.message)});
  return()=>request.abort();
 },[reload]);
 async function update(action:'activer'|'renouveler'|'revoquer'){
  if(busy)return;
  const warning=action==='revoquer'
   ?'Révoquer le lien ? Google Agenda ne pourra plus le mettre à jour. Les événements déjà importés peuvent rester visibles.'
   :(action==='renouveler'?'L’ancien lien cessera de fonctionner et devra être remplacé dans Google Agenda. ':'')
    +(detailed?'Le nouveau lien affichera les prénoms confirmés et les montants des paiements. Toute personne en possession du lien pourra les lire. Continuer ?':'Créer un nouveau lien discret ?');
  if((action!=='activer'||detailed)&&!window.confirm(warning))return;
  setBusy(true);setError('');setNote('');
  try{
   const next=await read<Subscription>(await fetch(url+'?action='+action+(action==='revoquer'?'':'&mode='+(detailed?'detaille':'discret')),{method:'POST',cache:'no-store',credentials:'same-origin'}));
   setData(next);if(!next.active)setNote('Lien révoqué.');
  }catch(e){setError(e instanceof Error?e.message:'Échec de la modification.')}
  finally{setBusy(false)}
 }
 async function copy(){
  if(!data?.url)return;
  try{await navigator.clipboard.writeText(data.url);setNote('Lien copié.')}catch{setNote('Sélectionne et copie le lien dans le champ ci-dessous.')}
 }
 return <section className="pc-card" aria-label="Abonnement Google Agenda">
  <h3>Abonnement Google Agenda</h3>
  <p>Les changements dans Book apparaîtront aux prochaines actualisations, au rythme de Google. Aucun nom de famille ni lien vers les dossiers ne figure dans le flux.</p>
  <details>
   <summary>Configurer sur Android / Samsung</summary>
   <ol>
    <li>Copie le lien privé ci-dessous. Ouvre Google Agenda sur ordinateur avec le même compte Google que sur le téléphone.</li>
    <li>Va dans « Autres agendas » → « À partir de l’URL », colle le lien et ajoute l’agenda. Google prévoit cette étape sur ordinateur, pas dans l’application Android.</li>
    <li>Sur le Samsung, ouvre l’application Google Agenda avec le même compte, puis coche le nouvel agenda dans le menu s’il est masqué.</li>
   </ol>
   <div className="pc-actions"><a href={googleCalendarSetup} target="_blank" rel="noopener noreferrer">Ouvrir « À partir de l’URL » dans Google Agenda</a></div>
   <img src="/google-agenda-configuration-qr.svg" width={132} height={132} alt="QR code de la page publique « À partir de l’URL » de Google Agenda"/>
   <p>Le QR ouvre uniquement la page de réglages Google. Il ne contient pas le lien privé et ne crée pas l’abonnement.</p>
  </details>
  <p>Garde le lien privé : toute personne qui le possède peut lire ce calendrier. Si tu as déjà importé le fichier .ics, masque ou supprime le calendrier d’import pour éviter les doublons.</p>
  {error&&<div role="alert"><p>{error}</p><button type="button" disabled={busy} onClick={()=>{setError('');setReload(n=>n+1)}}>Vérifier l’état de l’abonnement</button></div>}
  {note&&<p role="status">{note}</p>}
  {data&&<fieldset>
   <legend>Informations dans le nouveau lien</legend>
   <label><input type="radio" name="gestion-feed-mode" checked={!detailed} disabled={busy} onChange={()=>setDetailed(false)}/> Discret : types et dates uniquement</label>
   <label><input type="radio" name="gestion-feed-mode" checked={detailed} disabled={busy} onChange={()=>setDetailed(true)}/> Détaillé : prénoms confirmés et montants des paiements</label>
   {detailed&&<p>À ajouter uniquement dans un agenda privé. Les prénoms non confirmés ou ambigus ne sont pas affichés.</p>}
  </fieldset>}
  {data?.active&&<p>Lien actif : <strong>{data.mode==='detaille'?'détaillé':'discret'}</strong>.</p>}
  {data&&<div className="pc-actions">{data.active?<>
   <button type="button" disabled={busy} onClick={()=>void update('renouveler')}>Renouveler le lien</button>
   <button type="button" disabled={busy} onClick={()=>void update('revoquer')}>Révoquer le lien</button>
  </>:<button type="button" disabled={busy} onClick={()=>void update('activer')}>Créer le lien d’abonnement</button>}</div>}
  {data?.active&&<p>{data.url?'Copie le lien maintenant : il ne sera plus affiché à la fermeture du panneau.':'Le lien est actif. Si tu ne l’as plus, renouvelle-le puis remplace l’adresse dans Google Agenda.'}</p>}
  {data?.url&&<div className="pc-actions"><label className="pc-field">Lien privé d’abonnement <input readOnly value={data.url} onFocus={e=>e.target.select()}/></label>
   <button type="button" disabled={busy} onClick={()=>void copy()}>Copier le lien</button></div>}
 </section>;
}
function monthStart(month:string,offset=0){
 const day=new Date(month+'-01T12:00:00Z');day.setUTCMonth(day.getUTCMonth()+offset);return day;
}
const monthLabel=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'});
const dayLabel=new Intl.DateTimeFormat('fr-FR',{dateStyle:'full',timeZone:'UTC'});
const parisMonth=()=>new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',timeZone:'Europe/Paris'}).format(new Date()).slice(0,7);
export function AppointmentsOverview({refreshKey,onOpen}:{refreshKey:number;onOpen:(dossierId:string,type:'road'|'payments')=>void}){
 const [open,setOpen]=useState(false),[data,setData]=useState<ManagementCalendar>(),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const [month,setMonth]=useState(parisMonth),[selected,setSelected]=useState('');
 useEffect(()=>{
  if(!open)return;
  const request=new AbortController();
  setError('');setData(undefined);
  fetch(endpoint+'?vue=planning',{cache:'no-store',signal:request.signal}).then(read<ManagementCalendar>).then(value=>{
   if(!request.signal.aborted)setData(value);
  }).catch((e:Error)=>{if(!request.signal.aborted)setError(e.message)});
  return()=>request.abort();
 },[open,reload,refreshKey]);
 const appointments=(data?.appointments??[]).filter(row=>row.date.startsWith(month)).sort(compareAppointments);
 const payments=(data?.payments??[]).filter(row=>row.date.startsWith(month));
 const counts=new Map<string,{rdv:number;payments:number}>();
 function countDay(date:string,type:'rdv'|'payments'){
  const count=counts.get(date)??{rdv:0,payments:0};count[type]++;counts.set(date,count);
 }
 for(const row of appointments)countDay(row.date,'rdv');
 for(const row of payments)countDay(row.date,'payments');
 const day=monthStart(month),nDays=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth()+1,0)).getUTCDate();
 const days=[...Array<null>((day.getUTCDay()+6)%7).fill(null),...Array.from({length:nDays},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))];
 const allRows=[
  ...appointments.map(row=>({date:row.date,time:row.time,kind:'rdv' as const,dossierId:row.dossierId,title:row.title,key:'rdv-'+row.kind+'-'+row.dossierId,label:'Rendez-vous '+appointmentTypes.find(kind=>kind.id===row.kind)?.label,amount:''})),
  ...payments.map(row=>({date:row.date,time:'',kind:'payment' as const,dossierId:row.dossierId,title:row.title,key:'payment-'+row.id+'-'+row.dossierId,label:row.label,amount:formatPaymentEuros(row.amountCents)})),
 ].filter(row=>!selected||row.date===selected).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.title.localeCompare(b.title,'fr'));
 function navigate(offset:number){setMonth(monthStart(month,offset).toISOString().slice(0,7));setSelected('')}
 return <section className="pc-card" aria-label="Calendrier gestion">
  <button type="button" aria-expanded={open} aria-controls="pc-appointment-planning" onClick={()=>setOpen(!open)}>Calendrier gestion</button>
  <div id="pc-appointment-planning" hidden={!open}>
   <h2>Calendrier gestion</h2>
   <p>Rendez-vous Roadbook et Expérience culinaire, et paiements attendus. Horaires de Paris.</p>
   <div className="pc-actions">{data&&<a href={endpoint+'?vue=planning&format=ics'} download="Le-Cercle-Calendrier-Gestion-Prive.ics">Télécharger le calendrier privé (.ics)</a>}
    <button type="button" onClick={()=>setReload(n=>n+1)}>Actualiser le calendrier</button></div>
   <p>Importe le fichier dans un agenda Google privé. Il reprend toutes les dates connues au moment du téléchargement ; il ne se met pas à jour automatiquement après import.</p>
   {open&&<CalendarSubscription/>}
   {error&&<p role="alert">{error}</p>}
   {!data&&!error&&<p role="status">Chargement…</p>}
   {data&&<>
    {(data.undatedPayments>0||data.missingQuotes>0)&&<p className="pc-note">{data.undatedPayments>0&&<>{data.undatedPayments} échéance(s) sans date, non exportée(s). </>}{data.missingQuotes>0&&<>{data.missingQuotes} dossier(s) signé(s) sans montant de devis. </>}Retrouve-les dans les paiements attendus.</p>}
    <div className="pc-actions pc-gestion-navigation">
     <button type="button" onClick={()=>navigate(-1)} aria-label="Mois précédent">‹</button>
     <b aria-live="polite">{monthLabel.format(day)}</b>
     <button type="button" onClick={()=>navigate(1)} aria-label="Mois suivant">›</button>
     <button type="button" onClick={()=>{setMonth(data.today.slice(0,7));setSelected('')}}>Aujourd’hui</button>
    </div>
    <div className="pc-gestion-calendar" aria-label={'Calendrier de '+monthLabel.format(day)}>
     {['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(name=><span className="pc-gestion-weekday" key={name}>{name}</span>)}
     {days.map((date,i)=>date?<button key={date} type="button" className="pc-gestion-day" aria-pressed={selected===date} aria-current={date===data.today?'date':undefined}
      aria-label={dayLabel.format(new Date(date+'T12:00:00Z'))+' : '+(counts.get(date)?.rdv||0)+' rendez-vous, '+(counts.get(date)?.payments||0)+' paiements'}
      onClick={()=>setSelected(selected===date?'':date)}>
      <b>{Number(date.slice(8))}</b>
      {!!counts.get(date)?.rdv&&<small className="pc-gestion-rdv">{counts.get(date)!.rdv} RDV</small>}
      {!!counts.get(date)?.payments&&<small className="pc-gestion-payment">{counts.get(date)!.payments} paiem.</small>}
     </button>:<span key={'blank'+i}/>)}
    </div>
    <div className="pc-actions"><h3>{selected?'Le '+dayLabel.format(new Date(selected+'T12:00:00Z')):'Rendez-vous et paiements du mois'}</h3>{selected&&<button type="button" onClick={()=>setSelected('')}>Voir tout le mois</button>}</div>
    {!allRows.length?<p>Aucun rendez-vous ni paiement attendu pour cette période.</p>:<div className="pc-payment-table" style={{overflowX:'auto'}}><table>
     <thead><tr><th scope="col">Date</th><th scope="col">Heure</th><th scope="col">Événement</th><th scope="col">Dossier</th><th scope="col">Montant TTC</th></tr></thead>
     <tbody>{allRows.map(row=><tr key={row.key}>
      <td><time dateTime={row.date}>{formatDate(row.date)}</time></td><td>{row.time||(row.kind==='rdv'?'Journée entière':'—')}</td>
      <td className={row.kind==='rdv'?'pc-gestion-rdv':'pc-gestion-payment'}>{row.label}</td>
      <td><button type="button" className="pc-inline" onClick={()=>onOpen(row.dossierId,row.kind==='rdv'?'road':'payments')}>{row.title}</button></td>
      <td>{row.amount||'—'}</td>
     </tr>)}</tbody>
    </table></div>}
   </>}
  </div>
 </section>;
}
