'use client';
import {useState} from 'react';
import {calendarEntries,monthDays,parisDay,shiftMonth,type CalendarEntry} from '../lib/prestation-calendar';
import './prestation-calendar.css';

const monthFmt=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'});
const dayFmt=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const weekdays=['Lun.','Mar.','Mer.','Jeu.','Ven.','Sam.','Dim.'];
export default function PrestationCalendar({entries,selected,onSelect,controls,visibleMonth,onMonthChange}:{entries:CalendarEntry[];selected?:string;onSelect:(id:string)=>void;controls:string;visibleMonth?:string;onMonthChange?:(month:string)=>void}){
 const today=parisDay();
 const [localMonth,setLocalMonth]=useState(()=>parisDay().slice(0,7));
 const month=visibleMonth??localMonth;
 const setMonth=onMonthChange??setLocalMonth;
 const byDay=calendarEntries(entries,month);
 const monthLabel=monthFmt.format(new Date(month+'-01T12:00:00Z'));
 const formatDay=(d:string)=>dayFmt.format(new Date(d+'T12:00:00Z'));
 const buttons=(day:string)=>(byDay.get(day)??[]).map(x=><button type="button" className={'presta-cal-entry'+(x.option?' is-option':'')} key={x.id} aria-controls={controls} aria-pressed={x.id===selected} title={x.title} onClick={()=>onSelect(x.id)}><span>{x.title}</span></button>);
 return <div className="presta-cal" aria-label="Calendrier des prestations">
  <div className="presta-cal-controls">
   <button type="button" aria-label="Mois précédent" onClick={()=>setMonth(shiftMonth(month,-1))}>‹</button>
   <h3 aria-live="polite">{monthLabel}</h3>
   <button type="button" aria-label="Mois suivant" onClick={()=>setMonth(shiftMonth(month,1))}>›</button>
   <button type="button" onClick={()=>setMonth(parisDay().slice(0,7))}>Ce mois-ci</button>
  </div>
  {!byDay.size&&<p>Aucune prestation ce mois-ci.</p>}
  <div className="presta-cal-grid">{weekdays.map(d=><span className="presta-cal-weekday" key={d}>{d}</span>)}{monthDays(month).map((day,i)=>day?<div key={day} className={'presta-cal-day'+(day===today?' is-today':'')} role="group" aria-label={formatDay(day)}><time dateTime={day} aria-current={day===today?'date':undefined}>{Number(day.slice(-2))}</time>{buttons(day)}</div>:<div key={'blank-'+i} aria-hidden="true"/>)}</div>
  <div className="presta-cal-agenda">{[...byDay.keys()].sort().map(day=><section key={day}><h4>{formatDay(day)}</h4>{buttons(day)}</section>)}</div>
 </div>;
}
