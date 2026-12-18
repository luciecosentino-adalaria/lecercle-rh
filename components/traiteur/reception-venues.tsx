'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {venueFields,venueNameKey,type ReceptionVenue} from '../../lib/reception-venues';
import DossierClientPhoto from './dossier-client-photo';

type Summary={id:string;name:string};
type Reply={error?:string;canEdit?:boolean;venues?:Summary[];venue?:ReceptionVenue|null;linkedVenueId?:string|null};
const endpoint='/api/traiteur/lieux';
const message=(error:unknown)=>error instanceof Error?error.message:'Le répertoire des lieux est indisponible.';
async function request(path='',options:RequestInit={}){
 const response=await fetch(endpoint+path,{cache:'no-store',credentials:'same-origin',...options});
 const data=await response.json() as Reply;
 if(!response.ok)throw Error(data.error||'Le répertoire des lieux est indisponible.');
 return data;
}
function Photos({venue,editable=false}:{venue:ReceptionVenue;editable?:boolean}){
 return <>{venue.zones.length>0&&<div className="pc-venue-photos">
  <h3>Photos des zones</h3>
  {venue.zones.map(z=><DossierClientPhoto key={venue.id+':'+z.id} title={'Photo · '+z.name} description="" editable={editable}
   source={endpoint+'/photo?lieu='+encodeURIComponent(venue.id)+'&zone='+encodeURIComponent(z.id)}/>)}
 </div>}</>;
}
function Details({venue}:{venue:ReceptionVenue}){
 const [showCode,setShowCode]=useState(false);
 const fields=venueFields.filter(([id])=>id!=='accessCode'&&venue[id]);
 return <section aria-label="Fiche du lieu">
  <h3>{venue.name}</h3>
  {fields.length>0&&<dl className="pc-venue-details">{fields.map(([id,label])=><div key={id}><dt>{label}</dt><dd>{venue[id]}</dd></div>)}</dl>}
  {venue.accessCode&&<div className="pc-actions"><button type="button" aria-expanded={showCode} onClick={()=>setShowCode(v=>!v)}>{showCode?'Masquer':'Afficher'} les clés / le code d’accès</button>{showCode&&<span>{venue.accessCode}</span>}</div>}
  <Photos venue={venue}/>
 </section>;
}
export function DossierReceptionVenue({dossierId,place,selectable,autofill,onSelect}:{dossierId:string;place:string;selectable:boolean;autofill:boolean;onSelect:(place:string)=>Promise<boolean>}){
 const [venues,setVenues]=useState<Summary[]|null>(null),[venue,setVenue]=useState<ReceptionVenue|null>(null);
 const [selected,setSelected]=useState(''),[fault,setFault]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[linked,setLinked]=useState<string|null>(null),[notice,setNotice]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  setFault('');setLoading(true);setVenue(null);setSelected('');
  void Promise.all([
   request('?dossier='+encodeURIComponent(dossierId),{signal:controller.signal}),
   selectable?request('',{signal:controller.signal}):Promise.resolve(null),
  ]).then(([detail,index])=>{if(controller.signal.aborted)return;setVenue(detail.venue??null);setLinked(detail.linkedVenueId??null);setVenues(index?.venues??[]);setSelected(detail.venue?.id??'');})
   .catch(err=>{if(!controller.signal.aborted)setFault(message(err))})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return ()=>controller.abort();
 },[dossierId,place,selectable]);
 const choice=venues?.find(v=>v.id===selected);
 return <>
  <p className="pc-note">Fiche technique interne. Les informations d’accès et les photos ne sont pas incluses dans l’espace des mariés ni dans ses exports.</p>
  {loading&&<p role="status">Recherche du lieu…</p>}
  {fault&&<p role="alert">{fault}</p>}
  {notice&&<p role="status">{notice}</p>}
  {!loading&&!fault&&!venue&&<p>{place?'Aucune fiche répertoriée pour « '+place+' ».':'Aucun lieu de réception renseigné.'}</p>}
  {selectable&&!!venues?.length&&<form className="pc-actions" onSubmit={async e=>{
   e.preventDefault();if(!choice||busy)return;setBusy(true);setFault('');setNotice('');
   try{
    if(autofill&&venueNameKey(choice.name)!==venueNameKey(place)&&!await onSelect(choice.name)){setSelected(venue?.id??'');return;}
    const params=new URLSearchParams({dossier:dossierId,lieu:choice.id,...(linked?{lien:linked}:{})});
    const result=await request('?'+params,{method:'PATCH'});
    setVenue(result.venue??null);setLinked(result.linkedVenueId??null);
    if(!autofill)setNotice('Fiche du lieu associée. Le lieu du planning reste inchangé.');
   }
   catch(err){setFault(message(err))}finally{setBusy(false)}
  }}>
   <label className="pc-field">Choisir un lieu existant
    <select value={selected} onChange={e=>setSelected(e.target.value)} disabled={busy}>
     <option value="">Choisir…</option>{venues.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
    </select>
   </label>
   <button type="submit" disabled={busy||!choice||choice.id===linked}>Utiliser ce lieu</button>
  </form>}
  {!autofill&&place&&!loading&&!fault&&<p className="pc-note">Lieu actuel du dossier : {place}. Associer une fiche ne modifie pas cette information.</p>}
  {venue&&<Details key={venue.id} venue={venue}/>}
  <a href="/traiteur/lieux">Ouvrir le répertoire des lieux</a>
 </>;
}

const emptyVenue=()=>({
 id:'',name:'',revision:0,address:'',manager:'',technical:'',truck:'',power:'',waste:'',accessCode:'',
 zones:[],
}) as ReceptionVenue;
export default function ReceptionVenues(){
 const [items,setItems]=useState<Summary[]|null>(null),[selected,setSelected]=useState(''),[canEdit,setCanEdit]=useState(false);
 const [venue,setVenue]=useState<ReceptionVenue|null>(null),[draft,setDraft]=useState<ReceptionVenue|null>(null);
 const [notice,setNotice]=useState(''),[fault,setFault]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false);
 const dirty=JSON.stringify(venue)!==JSON.stringify(draft);
 useEffect(()=>{
  const controller=new AbortController();
  void request('',{signal:controller.signal}).then(response=>{
   if(controller.signal.aborted)return;setItems(response.venues??[]);setCanEdit(!!response.canEdit);
  }).catch(err=>{if(!controller.signal.aborted)setFault(message(err))});
  return ()=>controller.abort();
 },[]);
 useEffect(()=>{
  if(!selected)return;
  const controller=new AbortController();
  setLoading(true);setFault('');setVenue(null);setDraft(null);
  void request('?id='+encodeURIComponent(selected),{signal:controller.signal}).then(response=>{
   if(controller.signal.aborted)return;
   if(!response.venue)throw Error('Lieu introuvable.');
   setVenue(response.venue);setDraft(response.venue);setCanEdit(!!response.canEdit);
  }).catch(err=>{if(!controller.signal.aborted)setFault(message(err))}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return ()=>controller.abort();
 },[selected]);
 useEffect(()=>{
  if(!dirty)return;
  const beforeUnload=(e:BeforeUnloadEvent)=>{e.preventDefault();};
  window.addEventListener('beforeunload',beforeUnload);
  return ()=>window.removeEventListener('beforeunload',beforeUnload);
 },[dirty]);
 const select=(id:string)=>{
  if(id===selected&&id)return;
  if(dirty&&!window.confirm('Quitter la fiche sans enregistrer ?'))return;
  setNotice('');setFault('');setSelected(id);setVenue(null);setDraft(null);setLoading(!!id);
 };
 const edit=(patch:Partial<ReceptionVenue>)=>setDraft(d=>d?{...d,...patch}:d);
 async function save(e:FormEvent){
  e.preventDefault();if(!draft||busy)return;
  const {id,...fields}=draft;
  setBusy(true);setFault('');setNotice('');
  try{
   const response=await request('',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,...(id?{id}:{})})});
   const saved=response.venue;if(!saved)throw Error('Enregistrement non confirmé.');
   setVenue(saved);setDraft(saved);setSelected(saved.id);
   setItems(list=>[...(list??[]).filter(v=>v.id!==saved.id),{id:saved.id,name:saved.name}].sort((a,b)=>a.name.localeCompare(b.name,'fr')));
   setNotice('Fiche du lieu enregistrée.');
  }catch(error){setFault(message(error))}
  finally{setBusy(false)}
 }
 return <main className="pc pc-staff">
  <div className="pc-banner"><div className="pc-brand"><img src="/traiteur-marque/le-cercle.png" alt="Le Cercle-Project" width="56" height="56"/><span aria-hidden="true">LE CERCLE-PROJECT</span></div>
   <nav aria-label="Espaces du Cercle"><a href="/traiteur">Espace expérience culinaire</a><a href="/traiteur/lieux" aria-current="page">Lieux de réception</a><a href="/">Espace Équipe</a></nav>
  </div>
  <div className="pc-container">
   <div className="pc-hero"><p>LE CERCLE-PROJECT · TRAITEUR</p><h1>Lieux de réception</h1><p>Le répertoire privé des lieux, des zones et de leurs contraintes techniques.</p></div>
   {fault&&<p role="alert">{fault}</p>}
   {notice&&<p role="status">{notice}</p>}
   {items===null&&!fault&&<p role="status">Ouverture du répertoire…</p>}
   {items&&<section className="pc-card">
    <h2>Choisir une fiche</h2>
    <div className="pc-actions"><label className="pc-field">Lieu de réception<select value={selected} onChange={e=>select(e.target.value)} disabled={busy}>
     <option value="">Choisir…</option>{items.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
    </select></label>
    {canEdit&&<button type="button" disabled={busy} onClick={()=>{
     if(dirty&&!window.confirm('Ouvrir une nouvelle fiche sans enregistrer les changements ?'))return;
     setNotice('');setFault('');setSelected('');setVenue(null);setLoading(false);setDraft(emptyVenue());
    }}>Nouveau lieu</button>}</div>
    {!items.length&&<p>Aucune fiche créée.</p>}
   </section>}
   {loading&&<p role="status">Ouverture de la fiche du lieu…</p>}
   {canEdit&&draft&&<section className="pc-card"><h2>{draft.id?'Modifier le lieu':'Nouveau lieu'}</h2>
    <form onSubmit={save} autoComplete="off">
     <fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
     <div className="pc-grid">
      <label className="pc-field">Nom du lieu<input value={draft.name} onChange={e=>edit({name:e.target.value})} readOnly={!!draft.id} required maxLength={160}/></label>
      {venueFields.map(([key,label])=><label key={key} className={'pc-field'+(['technical','truck','waste','power'].includes(key)?' full':'')}>{label}
       {['technical','truck','waste','power'].includes(key)?<textarea rows={2} maxLength={900} value={draft[key]} onChange={e=>edit({[key]:e.target.value})}/>:
        <input type={key==='accessCode'?'password':'text'} autoComplete={key==='accessCode'?'new-password':undefined} maxLength={key==='accessCode'?160:900} value={draft[key]} onChange={e=>edit({[key]:e.target.value})}/>}
      </label>)}
     </div>
     <h3>Zones du lieu</h3>
     <p className="pc-note">Ajoute par exemple Cocktail, Repas, Cérémonie, Photos ou Office. Enregistre les zones avant d’ajouter leurs photos.</p>
     {draft.zones.map(z=><div key={z.id} className="pc-actions">
      <label className="pc-field">Nom de la zone<input required maxLength={90} value={z.name} onChange={e=>edit({zones:draft.zones.map(x=>x.id===z.id?{...x,name:e.target.value}:x)})}/></label>
      <button type="button" onClick={()=>{if(!venue?.zones.some(x=>x.id===z.id)||window.confirm('Retirer cette zone et sa photo lors de l’enregistrement ?'))edit({zones:draft.zones.filter(x=>x.id!==z.id)});}}>Retirer la zone</button>
     </div>)}
     <div className="pc-actions">
      <button type="button" disabled={draft.zones.length>=15} onClick={()=>edit({zones:[...draft.zones,{id:crypto.randomUUID(),name:''}]})}>Ajouter une zone</button>
      <button type="submit" className="pc-primary" disabled={!dirty}>Enregistrer la fiche</button>
     </div>
     </fieldset>
    </form>
    {venue&&<Photos venue={venue} editable/>}
   </section>}
   {!canEdit&&venue&&<section className="pc-card"><Details key={venue.id} venue={venue}/></section>}
  </div>
 </main>;
}
