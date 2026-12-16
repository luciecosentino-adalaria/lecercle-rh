import type {Event,Mission} from './model.ts';
const civil=(day:string)=>new Date(day+'T12:00:00Z');
const iso=(day:Date)=>day.toISOString().slice(0,10);
const shift=(day:string,n:number)=>{const d=civil(day);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const valid=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+civil(s))&&iso(civil(s))===s;
const nationalFixed=new Set(['01-01','05-01','05-08','07-14','08-15','11-01','11-11','12-25']);
// Meeus/Jones/Butcher computation in the Gregorian calendar, independent of DST/locale.
function easterSunday(y:number){
 const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3);
 const h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
 const n=h+l-7*m+114;return iso(new Date(Date.UTC(y,Math.floor(n/31)-1,n%31+1,12)));
}
// National holidays in mainland France (general case; no local Alsace-Moselle holidays).
// https://www.service-public.gouv.fr/particuliers/vosdroits/F2405
export function isMainlandWorkday(day:string){
 if(!valid(day))return false;
 const weekday=civil(day).getUTCDay();if(weekday===0||weekday===6||nationalFixed.has(day.slice(5)))return false;
 const easter=easterSunday(+day.slice(0,4));return ![1,39,50].some(n=>day===shift(easter,n));
}
export function logisticsDates(event:Pick<Event,'date'|'dates'>){
 const dates=(event.dates?.length?event.dates:[event.date]).filter(valid).sort();
 if(!dates.length)return [];
 const before=shift(dates[0],-1);let after=shift(dates[dates.length-1],1);
 while(!isMainlandWorkday(after))after=shift(after,1);
 return [{date:before,phase:'La veille'},{date:after,phase:'Retour après la prestation'}];
}
export const isLogisticsRole=(role:string)=>/^logistique(?:$|[\s·:–-])/i.test(role.trim());
export function missingLogistics(event:Event,missions:Mission[],today:string){
 const covered=new Set(missions.filter(m=>m.event===event.id&&isLogisticsRole(m.role)).map(m=>m.date));
 return logisticsDates(event).filter(x=>x.date>=today&&!covered.has(x.date));
}
export function partitionMissions(missions:Mission[]){
 const out={prep:[] as Mission[],logistics:[] as Mission[],service:[] as Mission[]};
 for(const m of [...missions].sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start))){
  (m.role.trim().toLowerCase()==='mise en place'?out.prep:isLogisticsRole(m.role)?out.logistics:out.service).push(m);
 }
 return out;
}
