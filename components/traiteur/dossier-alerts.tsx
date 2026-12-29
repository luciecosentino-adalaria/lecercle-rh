import {dossierAlertDestination,type DossierAlertGroup} from '../../lib/dossier-alerts';

export default function DossierAlerts({screen,groups,tab,onNavigate}:{
 screen:'team'|'admin'|'client';
 groups:DossierAlertGroup[];
 tab:string;
 onNavigate:(tab:DossierAlertGroup['destination'])=>void;
}){
 if(screen==='client'||!groups.length)return null;
 return <section className="pc-dossier-alerts" aria-labelledby="book-dossier-alert-title">
  <h3 id="book-dossier-alert-title">Informations à compléter</h3>
  <ul>{groups.map(group=><li key={group.id}>
   <strong>{group.title} :</strong> {group.items.map(item=>item.label).join(' · ')}
   {tab!==group.destination&&<button type="button" className="pc-inline" onClick={()=>onNavigate(group.destination)}>Voir : {dossierAlertDestination(group.destination)}</button>}
  </li>)}</ul>
 </section>;
}
