import {serviceAttendance} from './service-attendance.ts';
import {roadTimelineRows,timelineDetail,timelineHours,timelinePlace} from './book-timeline.ts';
import {parts} from './portal-fields';
export type RecapStep={id:string;label:string;when:string;place:string;begin:string;end:string;hours:string};
const normalize=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function photosOnReceptionSite(v:Record<string,string>){
 if(v.photosOnSite==='Oui')return true;
 const photos=normalize(v.photoLocation||''),reception=normalize(v.place||'');
 return !!photos&&(photos===reception||['sur site','sur place','lieu de reception','sur le lieu de reception'].includes(photos));
}
export function clientTimeline(v:Record<string,string>,opts:{wedding:boolean;starter:boolean;formula?:string}){
 const atVenue=photosOnReceptionSite(v);
 const rows=roadTimelineRows(v,{...opts,formula:opts.formula||v.formula});
 return rows.flatMap(s=>{
  const id=s.id;
  if(!s.fields.includes(id))return [];
  const label=id==='welcome'?(opts.wedding?'Accueil des invités':'Début de prestation'):
   id==='ceremony'&&v.secularOnSite!=='Oui'?'Cérémonie':
   id==='cocktail'&&s.title==='Horaires du cocktail'?'Cocktail':s.title;
  const place=[timelinePlace(v,id)||(id==='photo'&&atVenue?'Sur le lieu de réception':''),timelineDetail(v,id)].filter(Boolean).join(' · ');
  const when=timelineHours(v,id),begin=v[id]||'',end=v[id+'End']||'',hours=timelineHours(v,id,true);
  return when||place?[{id,label,when,begin,end,hours,place}]:[];
 });
}

const count=(v:string|undefined)=>typeof v==='string'&&/^\d{1,4}$/.test(v.trim())&&Number(v)<=2000?Number(v):undefined;
export function clientExtraGuests(values:Record<string,string>,referenceTotal?:number){
 const counts=[values.adults,values.children,values.providers].map(count);
 const service=serviceAttendance(values,referenceTotal);
 const meal=count(values.part3);
 const full=counts.every(n=>n!==undefined)?counts.reduce<number>((sum,n)=>sum+(n??0),0):undefined;
 const reported=counts.every(n=>n===undefined)&&typeof referenceTotal==='number'&&Number.isInteger(referenceTotal)&&referenceTotal>0&&referenceTotal<=2000?referenceTotal:undefined;
 const base=meal??full??reported;
 return parts.flatMap(f=>{
  if(f.id==='part0'||f.id==='part1'){
   const extra=f.id==='part0'?service.welcomeExtra:service.cocktailExtra;
   const total=f.id==='part0'?service.welcomeTotal:service.cocktailTotal;
   return extra&&total!==undefined?[{id:f.id,label:f.id==='part0'?'Accueil':'Cocktail',total,extra}]:[];
  }
  if(base==null||base<=0)return [];
  const total=count(values[f.id]);
  return total!=null&&total>base?[{id:f.id,label:f.label.replace('Convives · ',''),total,extra:total-base}]:[];
 });
}
