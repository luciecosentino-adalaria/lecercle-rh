'use client';
import {useState} from 'react';
import {eventDates,isLaboBirthday,missionHoursLabel,type State} from '../lib/model';
const monthFmt=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'});
const dayFmt=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const labels=['Lun.','Mar.','Mer.','Jeu.','Ven.','Sam.','Dim.'];
const parisMonth=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit'}).format(new Date());
const iso=(d:Date)=>d.toISOString().slice(0,10);
function shiftMonth(month:string,inc:number){const [y,m]=month.split('-').map(Number);return iso(new Date(Date.UTC(y,m-1+inc,1))).slice(0,7);}
function monthDays(month:string){const [y,m]=month.split('-').map(Number);const first=new Date(Date.UTC(y,m-1,1));const offset=(first.getUTCDay()+6)%7;const count=new Date(Date.UTC(y,m,0)).getUTCDate();return Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>i<offset||i>=offset+count?null:new Date(Date.UTC(y,m-1,i-offset+1)));}
type Entry={id:string;kind:'event'|'workshop'|'option'|'shift';title:string;detail:string};
export default function PlanningMonth({state,person}:{state:State;person:string}){
 const [month,setMonth]=useState(parisMonth);const [agenda,setAgenda]=useState(false);
 const byDay=new Map<string,Entry[]>();
 const add=(date:string,entry:Entry)=>{if(!date.startsWith(month+'-'))return;const rows=byDay.get(date)??[];rows.push(entry);byDay.set(date,rows);};
 const waiting=new Map((state.portalOptions??[]).filter(o=>o.eventId).map(o=>[o.eventId,o]));
 const eventNames=new Map(state.events.map(e=>[e.id,e.name]));
 state.events.forEach(e=>eventDates(e).forEach(d=>add(d,{id:'event-'+e.id,kind:isLaboBirthday(e)?'workshop':waiting.has(e.id)?'option':'event',title:e.name,detail:[isLaboBirthday(e)?'Atelier anniversaire · '+(e.laboBirthdayAllDay?'journée entière':e.serviceHours||'horaires à confirmer'):state.portalTastings?.[e.id]?(waiting.has(e.id)?'Dégustation à planifier':'Dégustation offerte'):waiting.has(e.id)?'En cours de signature · pour information':state.portalStages?.[e.id]==='signed'?'Signé · équipe à constituer':state.portalStages?.[e.id]==='ready'?'Ordonnancement OK':'Prestation', e.place, e.formula, e.guestLabel|| (e.guests? e.guests+' convives':''), !isLaboBirthday(e)&&e.serviceHours].filter(Boolean).join(' · ')})));
 state.workshops.forEach(w=>add(w.date,{id:'workshop-'+w.id,kind:'workshop',title:w.name,detail:'Atelier · '+w.start+'–'+w.end+(w.place?' · '+w.place:'')}));
 (state.portalOptions??[]).filter(o=>!o.eventId).forEach(o=>add(o.date,{id:'option-'+o.id,kind:'option',title:o.name,detail:o.tasting?'Dégustation à planifier':'En cours de signature · pour information'}));
 state.missions.filter(m=>m.people.some(p=>p.person===person&&p.status==='confirmed')).forEach(m=>add(m.date,{id:'shift-'+m.id,kind:'shift',title:m.role+(eventNames.get(m.event)?' · '+eventNames.get(m.event):''),detail:'Ma mission confirmée · '+missionHoursLabel(m)}));
 const days=monthDays(month);
 const activeDays=days.filter((d):d is Date=>d!==null&&byDay.has(iso(d)));
 const list=(d:Date)=><ul>{(byDay.get(iso(d))??[]).map(x=><li className={'pm-entry '+x.kind} key={x.id}><strong>{x.title}</strong><small>{x.detail}</small></li>)}</ul>;
 return <section className="pm" aria-label="Planning mensuel">
  <div className="toolbar"><h2 aria-live="polite" style={{textTransform:'capitalize'}}>{monthFmt.format(new Date(month+'-01T12:00:00Z'))}</h2><div className="actions"><button type="button" aria-label="Mois précédent" onClick={()=>setMonth(m=>shiftMonth(m,-1))}>‹</button><button type="button" onClick={()=>setMonth(parisMonth())}>Ce mois-ci</button><button type="button" aria-label="Mois suivant" onClick={()=>setMonth(m=>shiftMonth(m,1))}>›</button><button type="button" className={agenda?'primary':''} aria-pressed={agenda} onClick={()=>setAgenda(v=>!v)}>{agenda?'Afficher la grille':'Afficher la liste'}</button></div></div>
  <ul className="pm-legend" aria-label="Légende"><li className="event">Prestation planifiée</li><li className="workshop">Atelier</li><li className="shift">Ma mission confirmée</li><li className="option" >En cours de signature</li></ul>
  {agenda?<div className="pm-agenda">{activeDays.length?activeDays.map(d=><div key={iso(d)} className="pm-day"><h3>{dayFmt.format(d)}</h3>{list(d)}</div>):<p className="empty">Aucun événement pour ce mois.</p>}</div>:<div className="pm-scroll" tabIndex={0} aria-label="Grille du calendrier, défilable horizontalement"><div className="pm-grid">{labels.map(label=><strong className="pm-weekday" key={label}>{label}</strong>)}{days.map((d,i)=>d?<div className="pm-day" key={iso(d)}><h3 aria-label={dayFmt.format(d)}>{d.getUTCDate()}</h3>{list(d)}</div>:<div className="pm-day pm-outside" key={'outside-'+i} aria-hidden="true"/>)}</div></div>}
  <style>{'.pm-scroll{overflow:auto;border:1px solid #e4e9ec;border-radius:12px;background:white}.pm-grid{display:grid;grid-template-columns:repeat(7,minmax(120px,1fr));min-width:840px}.pm-weekday{padding:10px;text-align:center;background:#f3f5f6}.pm-day{min-height:100px;padding:8px;min-width:0;border-top:1px solid #e4e9ec;border-right:1px solid #e4e9ec}.pm-agenda .pm-day{min-height:auto;border-right:0}.pm-outside{background:#f7f8f8}.pm-day h3{margin:0 0 7px}.pm-day ul,.pm-legend{list-style:none;padding:0;margin:0}.pm-entry,.pm-legend li{border-radius:5px;border-left:3px solid transparent;padding:5px 7px;overflow-wrap:anywhere}.pm-day .pm-entry{margin-bottom:5px;font-size:12px}.pm-entry strong,.pm-entry small{display:block}.pm-entry small{margin-top:3px;line-height:1.35}.pm-legend{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;font-size:12px}.pm .event{background:#f7ecd0;border-color:#927120}.pm .workshop{background:#deeff9;border-color:#2b6893}.pm .shift{background:#e8f4e9;border-color:#32804e}.pm .option{background:#edf0f2;border-color:#66717c}.pm .toolbar{flex-wrap:wrap;gap:12px}.pm-scroll:focus-visible{outline:2px solid #285f7d;outline-offset:3px}'}</style>
 </section>;
}
