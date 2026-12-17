import type {Event,State} from '../lib/model';

export default function ProductionShoppingLinks({events,stages,tastings}:{events:Event[];stages:State['portalStages'];tastings:State['portalTastings']}){
 const available=events.filter(event=>stages?.[event.id]==='ready'&&!tastings?.[event.id]).sort((a,b)=>a.date.localeCompare(b.date));
 return <section className="panel">
  <h2>Listes de courses</h2>
  {!available.length?<p>Les listes apparaissent ici après le GO production.</p>:<ul>
   {available.map(event=><li key={event.id}><a href={'/liste-courses?prestation='+encodeURIComponent(event.id)}>
    {event.name} · {event.date.split('-').reverse().join('/')}
   </a></li>)}
  </ul>}
 </section>;
}
