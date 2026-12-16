import {missionHoursLabel,type Event,type Mission} from '../lib/model';
import {logisticsDates,partitionMissions} from '../lib/logistics';

type Props={event:Event;missions:Mission[];person:string;today:string;ready:boolean;busy:boolean;canSchedule:boolean;act:(a:{type:'join'|'leave'|'confirm';mission:string;person:string})=>unknown;canWithdraw:(m:Mission)=>boolean;withdraw:(m:Mission)=>void};
const displayDay=(date:string)=>new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));

export default function PrestationMissions({event,missions,person,today,ready,busy,canSchedule,act,canWithdraw,withdraw}:Props){
 const {prep,logistics,service}=partitionMissions(missions);
 const phases=new Map(logisticsDates(event).map(x=>[x.date,x.phase]));
 const section=(title:string,rows:Mission[],isLogistics=false)=>rows.length>0&&<div role="group" aria-label={title}>
  <h3>{title}</h3>
  {rows.map(m=>{
   const mine=m.people.find(p=>p.person===person),confirmed=m.people.filter(p=>p.status==='confirmed').length;
   const date=displayDay(m.date);
   const detail=isLogistics?phases.get(m.date)||m.role:m.role;
   return <div className="openrow" key={m.id}><div>
    <strong>{detail} · {date} · {missionHoursLabel(m)}</strong>
    <small>{m.people.length?m.people.map(p=>p.person+(p.status==='pending'?' (en attente)':'')).join(', '):'Équipe à constituer'} · {confirmed}/{m.capacity} confirmés</small>
   </div>
    {mine?<button onClick={()=>act({type:'leave',mission:m.id,person})} disabled={!ready||busy}>Me désinscrire</button>:
    <button disabled={!ready||busy||m.date<today||confirmed>=m.capacity} aria-label={'Rejoindre : '+detail+' · '+date} onClick={()=>act({type:'join',mission:m.id,person})}>Rejoindre</button>}
    {canWithdraw(m)&&<button type="button" disabled={!ready||busy} onClick={()=>withdraw(m)}>Retirer cette mise en place</button>}
    {canSchedule&&m.people.filter(p=>p.status==='pending').map(p=><button key={p.person} disabled={busy} onClick={()=>act({type:'confirm',mission:m.id,person:p.person})}>Confirmer {p.person.split(' ')[0]}</button>)}
   </div>;
  })}
 </div>;
 return <>{section('Mise en place au Labo',prep)}{section('Service et autres missions',service)}{section('Logistique avant / après',logistics,true)}</>;
}
