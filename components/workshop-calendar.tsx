'use client';
import {useState, type ReactNode} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import type {Workshop} from '../lib/model';
import './workshop-calendar.css';

const dateLabel=(date:string)=>new Date(date+'T12:00Z').toLocaleDateString('fr-FR',{dateStyle:'full',timeZone:'Europe/Paris'});
export default function WorkshopCalendar({items,today,time,render}:{items:Workshop[],today:string,time:string,render:(item:Workshop)=>ReactNode}){
 const [archive,setArchive]=useState(false);
 const [focus,setFocus]=useState('');
 const [selection,select]=useState('');
 const sorted=[...items].sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
 const isPast=(w:Workshop)=>w.date<today||(w.date===today&&w.end<=time);
 const past=sorted.filter(isPast),next=sorted.filter(w=>!isPast(w));
 const latest=past.at(-1)?.date.slice(0,7)??today.slice(0,7);
 const month=focus||latest;
 const [y,m]=month.split('-').map(Number);
 const offset=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
 const length=new Date(Date.UTC(y,m,0)).getUTCDate();
 const rows=past.filter(w=>w.date.startsWith(month+'-'));
 const active=rows.filter(w=>w.date===selection);
 function move(value:string){if(value){setFocus(value);select('')}}
 const shift=(n:number)=>move(new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7));
 return <section className="workshop-history">
  <div className="actions">
   <button aria-pressed={!archive} onClick={()=>setArchive(false)}>En cours et à venir ({next.length})</button>
   <button aria-pressed={archive} onClick={()=>setArchive(true)}>Ateliers passés ({past.length})</button>
  </div>
  {!archive?<div className="list">{next.map(render)}{!next.length&&<p className="empty">Aucun atelier à venir.</p>}</div>:
  <div className="panel">
   <div className="toolbar">
    <h2 aria-live="polite">{new Date(month+'-01T12:00Z').toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</h2>
    <div className="actions">
     <button aria-label="Mois précédent" onClick={()=>shift(-1)}><ChevronLeft size={18}/></button>
     <input type="month" aria-label="Mois des ateliers passés" value={month} onChange={e=>move(e.target.value)}/>
     <button aria-label="Mois suivant" disabled={month>=today.slice(0,7)} onClick={()=>shift(1)}><ChevronRight size={18}/></button>
     <button onClick={()=>move(latest)}>Dernier mois actif</button>
    </div>
   </div>
   <div className="workshop-days">
    {['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(day=><strong key={day}>{day}</strong>)}
    {Array.from({length:offset},(_,i)=><span key={'pad'+i}/>)}
    {Array.from({length},(_,i)=>{
     const date=month+'-'+String(i+1).padStart(2,'0');
     const day=rows.filter(w=>w.date===date);
     const label=day.map(w=>w.start+' '+w.name).join(', ');
     return <button key={date} disabled={!day.length} title={label} aria-label={dateLabel(date)+' '+label} aria-pressed={date===selection} onClick={()=>select(date)}>
      <b>{i+1}</b>{day.length>0&&<><span>{day.length}</span><small>{day[0].name}{day.length>1?' +'+(day.length-1):''}</small></>}
     </button>
    })}
   </div>
   <div className="list" aria-live="polite">{active.length?<><h3>{dateLabel(selection)}</h3>{active.map(render)}</>:<p className="sub">{rows.length?'Sélectionne un jour marqué pour ouvrir les ateliers.':'Aucun atelier passé ce mois-ci.'}</p>}</div>
  </div>}
 </section>
}
