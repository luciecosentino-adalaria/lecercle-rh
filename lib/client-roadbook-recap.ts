import {serviceAttendance} from './service-attendance.ts';
import {bookHours} from './book-details.ts';
import {parts} from './portal-fields';
export type RecapStep={id:string;label:string;when:string;place:string;begin:string;end:string;hours:string};
const normalize=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function photosOnReceptionSite(v:Record<string,string>){
 if(v.photosOnSite==='Oui')return true;
 const photos=normalize(v.photoLocation||''),reception=normalize(v.place||'');
 return !!photos&&(photos===reception||['sur site','sur place','lieu de reception','sur le lieu de reception'].includes(photos));
}
export function clientTimeline(v:Record<string,string>,opts:{wedding:boolean;starter:boolean}){
 const atVenue=photosOnReceptionSite(v),showCeremony=v.secularOnSite==='Oui';
 const photo=['photo','Photos',v.photoLocation|| (atVenue?'Sur le lieu de réception':'')];
 const welcome=['welcome',opts.wedding?'Accueil des invités':'Début de prestation',v.welcomePlace];
 const steps=[
  ...(opts.wedding?[
   ['mairie','Mairie',v.mairiePlace],
   ['ceremony',showCeremony?'Cérémonie laïque':'Cérémonie',v.ceremonyPlace||(showCeremony?'Sur le lieu de réception':'')],
  ]:[]),
  ...(atVenue?[welcome,photo]:[photo,welcome]),
  ['cocktail','Cocktail',v.cocktailPlace],['stationTime','Animation culinaire',''],
  ['dinner','Repas / entrée en salle',v.dinnerPlace],...(opts.starter?[['starterTime','Service de l’entrée','']]:[]),
  ['mainTime','Service du plat',''],['cheeseTime','Service du fromage',''],['cakeTime','Dessert / gâteau',''],
  ...(opts.wedding?[['dance','Ouverture du bal','']]:[]),['night','Bar de nuit',''],['brunchTime','Brunch',''],
 ] as string[][];
 return steps.map(([id,label,place])=>({id,label,when:bookHours(v,id),begin:v[id]||'',end:v[id+'End']||'',hours:bookHours(v,id,true),place:place||''})).filter(s=>s.when||s.place);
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
