import {paymentSnapshotRows} from './payment-snapshot';
import {type PortalState} from './portal';
import {venueNameKey} from './reception-venues';
import {serviceAttendance} from './service-attendance';
export type Transport={origin:string;km:number|null;toll:number|null;rate:number|null;legs:number|null;destination:string};
export type TransportRow={dossier_id:string;version:number;payload:string};
export type VenueSummary={id:string;name:string;address:string};
export const defaultOrigin='211 rue de la Forge, 83400 Hyères';
export function transportCost(t:Transport):number|undefined{
 if(t.km===null||t.rate===null||t.toll===null||t.legs===null)return;
 return Math.round((t.km*t.rate+t.toll)*t.legs*100);
}
export function normalizeTransport(x:unknown,destination:string):Transport{
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Trajet invalide.');
 const t=x as Record<string,unknown>;
 const checked=(k:string,max:number,integer=false)=>{
  const v=t[k];if(v===null)return null;
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>max||(integer&&!Number.isInteger(v)))throw Error('Valeur invalide : '+k);
  return v;
 };
 if(typeof t.origin!=='string'||t.origin.length>240||!t.origin.trim()||t.destination!==destination)throw Error('Le lieu ou le départ doit être vérifié.');
 return {origin:t.origin.trim(),km:checked('km',5000),toll:checked('toll',5000),rate:checked('rate',50),legs:checked('legs',1000,true),destination};
}
export function bookPerformanceRows(state:PortalState,payments:Parameters<typeof paymentSnapshotRows>[1],venues:VenueSummary[],links:Record<string,string>,transports:TransportRow[]){
 const byId=new Map(venues.map(v=>[v.id,v])),byName=new Map(venues.map(v=>[venueNameKey(v.name),v]));
 const saved=new Map(transports.map(r=>[r.dossier_id,r]));
 const dossiers=new Map((state.catering??[]).map(d=>[d.id,d]));
 const paymentRows=paymentSnapshotRows(state,payments);
 return paymentRows.rows.map(p=>{
  const d=dossiers.get(p.id)!;
  const event=state.events.find(e=>e.id===d.eventId)||state.events.find(e=>e.id===d.linkedEventId);
  const eventId=event?.id;
  const place=(d.eventId||d.linkedEventId?event?.place:d.values.place)||'';
  const venue=byId.get(links[p.id])||byName.get(venueNameKey(place));
  const address=venue?.address||'',location=venue?.name||place;
  const destination=JSON.stringify([venue?.id||'',location,address]);
  const transportRow=saved.get(p.id);
  const transport:Transport=transportRow?JSON.parse(transportRow.payload):{origin:defaultOrigin,km:null,toll:null,rate:null,legs:null,destination};
  const stale=transport.destination!==destination;
  const missions=eventId?state.missions.filter(m=>m.event===eventId):[];
  const mids=new Set(missions.map(m=>m.id));
  const clocks=state.clocks.filter(c=>mids.has(c.mission)&&c.validated&&c.end);
  const minutes=clocks.reduce((sum,c)=>sum+Math.max(0,(Date.parse(c.end!)-Date.parse(c.start))/60000-c.pause),0);
  const expenses=eventId?(state.expenses??[]).filter(e=>e.event===eventId):[];
  return {id:p.id,title:p.title,date:p.eventDate,signed:p.signed,formula:d.values.formula||event?.formula||d.planningSource?.formula||'',guests:serviceAttendance(d.values,event?.guests??d.planningSource?.guests).receptionBase,
   place:location,address,destination,transport,stale,version:transportRow?.version??0,transportCents:stale?undefined:transportCost(transport),
   quoteCents:p.finalQuoteCents??p.quoteCents,finalQuote:p.finalQuoteCents!==undefined,receivedCents:p.cells.some(c=>c.received&&c.amountCents===undefined)?undefined:p.cells.reduce((sum,c)=>sum+(c.received?(c.amountCents??0):0),0),
   missionSlots:eventId?missions.reduce((sum,m)=>sum+m.capacity,0):undefined,validatedMinutes:eventId?Math.round(minutes):undefined,expensesCents:eventId?Math.round(expenses.reduce((sum,e)=>sum+e.amount,0)*100):undefined};
 });
}
export type PerformanceRow=ReturnType<typeof bookPerformanceRows>[number];
export function performanceTotals(rows:PerformanceRow[]){
 const sum=(key:'guests'|'quoteCents'|'receivedCents'|'transportCents'|'expensesCents'|'missionSlots'|'validatedMinutes')=>({value:rows.reduce((s,r)=>s+(r[key]??0),0),known:rows.filter(r=>r[key]!==undefined).length});
 return {guests:sum('guests'),quotes:sum('quoteCents'),received:sum('receivedCents'),transport:sum('transportCents'),expenses:sum('expensesCents'),slots:sum('missionSlots'),minutes:sum('validatedMinutes')};
}
export function transportMap(t:Transport,place:string,address:string){
 const destination=address||place;
 return destination&&t.origin?'https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(t.origin)+'&destination='+encodeURIComponent(destination)+'&travelmode=driving':'';
}
