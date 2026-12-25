import {activeServiceValues,serviceSections,snackBarAnswer} from '../../lib/event-menu';
import {chouxText} from '../../lib/book-details';
import {clientExtraGuests,clientTimeline} from '../../lib/client-roadbook-recap';
import {receptionRowFields} from '../../lib/book-reception';
import {allFields,parts} from '../../lib/portal-fields';
const labels=new Map(allFields.map(f=>[f.id,f.label]));
const displayDate=(s:string)=>s.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1');
function Rows({keys,values}:{keys:string[];values:Record<string,string>}){
 const rows=keys.filter(k=>values[k]?.trim());
 return rows.length?<dl className="pc-recap-pairs">{rows.map(k=><div key={k}><dt>{labels.get(k)||k}</dt><dd>{k==='tablewareChoices'?values[k].replaceAll('\n',', '):k==='tastingDate'?displayDate(values[k]):values[k]}</dd></div>)}</dl>:<p className="pc-recap-empty">Rien à renseigner pour le moment.</p>;
}
export default function ClientRecap({values,names,wedding,starter,referenceTotal,tasting}:{values:Record<string,string>;names:readonly string[];wedding:boolean;tasting?:boolean;starter:boolean;referenceTotal?:number}){
 const timeline=clientTimeline(values,{wedding,starter});
 const extras=clientExtraGuests(values,referenceTotal);
 const extraIds=new Set(extras.map(v=>v.id));
 return <div className="pc-client-recap">
  <header className="pc-recap-header"><span>LE CERCLE-PROJECT · VOTRE RÉCEPTION</span><h2>{names.filter(Boolean).join(' & ')||'Votre réception'}</h2><p>{[values.date&&displayDate(values.date),values.place].filter(Boolean).join(' · ')}</p></header>
  {extras.length>0&&<section aria-label="Convives supplémentaires" className="pc-recap-extras">
   <h3>Convives supplémentaires</h3>
   <ul>{extras.map(v=><li key={v.id}><strong>{v.label} : +{v.extra}</strong> <span>({v.total} au total)</span></li>)}</ul>
  </section>}
  <section><h3><span>01</span> Votre réception</h3><Rows values={values} keys={['adults','children','providers',...receptionRowFields,'planB',...parts.filter(f=>!extraIds.has(f.id)).map(f=>f.id)]}/></section>
  <section><h3><span>02</span> Le déroulé de la journée</h3>
   {timeline.length?<ol className="pc-recap-timeline">{timeline.map(s=><li key={s.id}>{s.when?<span aria-label={s.end?'Début et fin du temps fort':undefined}>{s.hours}</span>:<span>À préciser</span>}<div><strong>{s.label}</strong>{s.place&&<small>{s.place}</small>}</div></li>)}</ol>:<p className="pc-recap-empty">Les horaires et lieux apparaîtront ici une fois renseignés.</p>}
   {(values.photographer||values.tastingDate||values.notes)&&<Rows values={values} keys={['photographer',...(wedding?['tastingDate']:[]),'notes']}/>}
  </section>
  <section><h3><span>03</span> Boissons et restauration</h3>{serviceSections.map(stage=>{
   const recorded=activeServiceValues({...values,chouxFlavours:chouxText(values).replaceAll('\n', ', ')},tasting);
   if(!tasting&&snackBarAnswer(values)==='Oui')recorded.snackBarScheduled='Oui';
   const keys=[...stage.ids].filter(k=>k==='snackBarScheduled'?!tasting&&recorded[k]==='Oui':k!=='distinctSpecialMealCount'&&recorded[k]?.trim());
   return keys.length?<div key={stage.title}><h4>{stage.title}</h4><Rows values={recorded} keys={keys}/></div>:null;
  })}</section>
 </div>;
}
