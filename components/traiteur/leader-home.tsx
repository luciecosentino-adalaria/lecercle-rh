'use client';
import {useEffect,useState} from 'react';
import type {LeaderHomeSnapshot} from '../../lib/leader-home';
const parisMonth=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit'}).format(new Date());
const monthName=(month:string)=>new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));
const dateLabel=(date:string)=>new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
function shiftMonth(month:string,n:number){const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);}
export default function LeaderHome(){
 const [snapshot,setSnapshot]=useState<(LeaderHomeSnapshot&{displayName:string})|null>(null),[error,setError]=useState(''),[month,setMonth]=useState(parisMonth),[tab,setTab]=useState<'calendar'|'culinary'>('calendar'),[selected,setSelected]=useState('');
 useEffect(()=>{const abort=new AbortController();fetch('/api/leader-home',{cache:'no-store',signal:abort.signal}).then(async r=>{if(r.status===401){window.location.replace('/');return;}const data=await r.json() as LeaderHomeSnapshot&{displayName:string;error?:string};if(!r.ok)throw Error(data.error||'Accès indisponible.');setSnapshot(data);}).catch(e=>{if(!abort.signal.aborted)setError(String(e.message||e));});return ()=>abort.abort()},[]);
 const daySet=[...new Set((snapshot?.prestations??[]).flatMap(x=>x.dates.filter(d=>d.startsWith(month))))].sort();
 const experiences=snapshot?.experiences??[];
 const experience=experiences.find(x=>x.id===selected);
 function open(id:string){setSelected(id);setTab('culinary');}
 return <main className="pc pc-staff">
  <div className="pc-banner"><div className="pc-brand"><img src="/traiteur-marque/le-cercle.png" alt="Le Cercle-Project" width="56" height="56"/><span aria-hidden="true">LE CERCLE-PROJECT</span></div>
   {snapshot&&<nav aria-label="Leader Home"><a href="/leader-home" aria-current="page">Leader Home</a><a href="/leader-home/lieux">Lieux de réception</a><button type="button" onClick={async()=>{await fetch('/api/logout',{method:'POST'});window.location.replace('/')}}>Se déconnecter</button></nav>}</div>
  <div className="pc-container">
   <div className="pc-hero"><p>LE CERCLE-PROJECT · LEADER HOME</p><h1>{snapshot?'Bienvenue '+snapshot.displayName:'Leader Home'}</h1><p>Calendrier des prestations, expérience culinaire en consultation et fiches des lieux modifiables.</p></div>
   {error&&<p role="alert">{error} <a href="/">Retour à la connexion</a></p>}
   {!snapshot&&!error&&<p role="status">Chargement…</p>}
   {snapshot&&<>
    <div className="pc-actions"><button type="button" aria-pressed={tab==='calendar'} onClick={()=>setTab('calendar')}>Calendrier des prestations</button><button type="button" aria-pressed={tab==='culinary'} onClick={()=>setTab('culinary')}>Expérience culinaire</button><a href="/leader-home/lieux">Modifier les lieux</a></div>
    {tab==='calendar'?<section className="pc-card"><h2>Calendrier des prestations</h2><div className="pc-actions"><button type="button" onClick={()=>setMonth(m=>shiftMonth(m,-1))} aria-label="Mois précédent">‹</button><strong>{monthName(month)}</strong><button type="button" onClick={()=>setMonth(m=>shiftMonth(m,1))} aria-label="Mois suivant">›</button><button type="button" onClick={()=>setMonth(parisMonth())}>Aujourd’hui</button></div>
    {daySet.length?daySet.map(date=><div key={date}><h3>{dateLabel(date)}</h3><ul>{snapshot.prestations.filter(x=>x.dates.includes(date)).map(x=><li key={x.id}><strong>{x.title}</strong> · {x.place||'Lieu à préciser'} · {x.status} {experiences.some(e=>e.id===x.id)&&<button type="button" onClick={()=>open(x.id)}>Voir l’expérience culinaire</button>}</li>)}</ul></div>):<p>Aucune prestation prévue ce mois-ci.</p>}</section>:
    <section className="pc-card"><h2>Expérience culinaire · lecture seule</h2><label>Prestation <select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choisir une prestation</option>{experiences.map(x=><option key={x.id} value={x.id}>{x.dates[0]||'Sans date'} · {x.title}</option>)}</select></label>
    {experience&&<><h3>{experience.title}</h3><p>{experience.place||'Lieu à préciser'} · {experience.dates.map(dateLabel).join(' / ')}</p>{experience.fields.length?<dl>{experience.fields.map(f=><div key={f.label} style={{padding:'0.4rem 0',borderBottom:'1px solid #ddd'}}><dt><strong>{f.label}</strong></dt><dd style={{whiteSpace:'pre-wrap',marginLeft:0}}>{f.value}</dd></div>)}</dl>:<p>Les choix culinaires ne sont pas encore renseignés.</p>}</>}</section>}
   </>}
  </div>
 </main>
}
