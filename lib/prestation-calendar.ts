export type CalendarEntry={id:string;title:string;dates:readonly string[];option?:boolean};
const iso=(date:Date)=>date.toISOString().slice(0,10);
export const parisDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function shiftMonth(month:string,inc:number){
 const [y,m]=month.split('-').map(Number);
 return iso(new Date(Date.UTC(y,m-1+inc,1))).slice(0,7);
}
export function monthDays(month:string){
 const [y,m]=month.split('-').map(Number);
 const offset=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
 const count=new Date(Date.UTC(y,m,0)).getUTCDate();
 return Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>i<offset||i>=offset+count?null:iso(new Date(Date.UTC(y,m-1,i-offset+1))));
}
export function calendarEntries(entries:CalendarEntry[],month:string){
 const byDay=new Map<string,CalendarEntry[]>();
 for(const x of entries)for(const d of new Set(x.dates)){
  if(!d.startsWith(month+'-')||!/^\d{4}-\d{2}-\d{2}$/.test(d))continue;
  const rows=byDay.get(d)??[];
  rows.push(x);
  byDay.set(d,rows);
 }
 return byDay;
}
