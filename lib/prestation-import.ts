import {initialState,isLaboBirthday,laboConflictForPrestation,blankRoadbook,type Event,type State} from './model';
import {PortalError,type PortalState} from './portal';
export type ImportedRow={source:string;dates:string[];name:string;place:string;formula:string;guests:number|null;guestLabel:string;hours:string};
type SeedArchive={at:string;events:Event[];missions:State['missions'];checklists:State['checklists'];roadbooks:State['roadbooks'];trips:State['trips'];clocks:State['clocks'];production:State['production'];availability:State['availability'];expenses:State['expenses']};
export type ImportState=PortalState&{seedArchive?:SeedArchive[]};
type ImportAction={row:ImportedRow;change:'add'|'same'|'enrich'|'review';id?:string;note?:string;data?:Partial<Event>};

function check(v:unknown,msg:string):asserts v{if(!v)throw new PortalError(msg,400)}
const safe=(v:unknown,n:number)=>{check(typeof v==='string'&&v.trim().length<=n&&!/[\x00-\x1f]/.test(v),'Champ d’import invalide.');return v.trim()};
const text=(v:unknown,n:number)=>safe(String(v??'').replace(/[\r\n\t]/g,' '),n);
const day=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='2020-01-01'&&v<='2100-12-31'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const fn=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

export function rowsFrom(raw:unknown):ImportedRow[]{
 check(Array.isArray(raw)&&raw.length>0&&raw.length<=250,'Le fichier doit contenir de 1 à 250 lignes de prestations.');
 const sources=new Set<string>();
 return raw.map(a=>{
   check(a&&typeof a==='object'&&!Array.isArray(a),'Ligne d’import invalide.');
   const source=safe(a.source,100);
   check(/^20\d\d![A-Z]{1,2}[1-9]\d{0,3}(?::[A-Z]{1,2}[1-9]\d{0,3})?$/.test(source)&&!sources.has(source),'Référence source invalide ou dupliquée : '+source);sources.add(source);
   check(Array.isArray(a.dates)&&a.dates.length&&a.dates.length<=16&&a.dates.every((v:unknown)=>typeof v==='string'&&day(v)),'Date non vérifiée : '+source);
   const name=text(a.name,180);check(name.length>0&&!/^atelier(?:\s|$)/i.test(name),'Libellé vide ou atelier à exclure : '+source);
   check(a.guests===null||(Number.isInteger(a.guests)&&a.guests>=0&&a.guests<=10000),'Nombre d’invités invalide : '+source);
   return {source,dates:[...new Set<string>(a.dates)].sort(),name,place:text(a.place,150),formula:text(a.formula,220),guests:a.guests,guestLabel:text(a.guestLabel,120),hours:text(a.hours,120)};
 });
}
function dataFor(e:Event,row:ImportedRow){return {formula:e.formula||row.formula||undefined,guestLabel:e.guestLabel||(row.guests===e.guests?row.guestLabel:!e.guests?row.guestLabel:undefined),guests:e.guests||row.guests||0,catalogSource:e.catalogSource||row.source,dates:e.dates?.length?e.dates:row.dates,date:e.date,serviceHours:e.serviceHours||row.hours||undefined}}
const hasSite=(x:string)=>x&&!/^(?:a |à )?pr[eé]ciser/i.test(x);
function planRow(s:ImportState,row:ImportedRow):ImportAction{
 const bySource=s.events.find(e=>e.catalogSource===row.source);
 const where=fn(row.place), name=fn(row.name);
 const sameSlot=s.events.filter(e=>(e.dates??[e.date]).some(d=>row.dates.includes(d))&&hasSite(e.place)&&hasSite(row.place)&&fn(e.place)===where);
 if(!bySource&&sameSlot.length>1)return {row,change:'review',note:'Plusieurs prestations existent à ce lieu et à cette date.'};
 const candidate=bySource??sameSlot[0];
 if(candidate){
  if(!bySource&&fn(candidate.name)!==name)return {row,change:'review',note:'Même lieu et même date, mais le nom diffère. Aucune fusion automatique.'};
  if(bySource&&(!row.dates.includes(bySource.date)||(where&&hasSite(bySource.place)&&fn(bySource.place)!==where)))return {row,change:'review',note:'Lieu ou date déjà modifié dans le planning.'};
  const data=dataFor(candidate,row);
  return Object.entries(data).every(([k,v])=>equal(v,(candidate as any)[k]))?{row,id:candidate.id,change:'same'}:{row,id:candidate.id,change:'enrich',data};
 }
 const sameName=s.events.some(e=>(e.dates??[e.date]).some(d=>row.dates.includes(d))&&fn(e.name)===name);
 if(sameName)return {row,change:'review',note:'Libellé très proche à la même date. À rapprocher manuellement.'};
 if(isLaboBirthday(row))return {row,change:'review',note:'Anniversaire au Labo : créer un atelier sur le créneau réel, pas une prestation.'};
 const conflict=row.dates.some(date=>laboConflictForPrestation(s,date));
 if(conflict&&row.dates.some(d=>d>=new Date().toISOString().slice(0,10)))return {row,change:'review',note:'Un atelier au Labo occupe la période J−4 à J+2.'};
 return {row,change:'add'};
}
export function purgeSeeds(input:ImportState,apply:boolean,explicit=false){
 const s=structuredClone(input),seed=initialState();
 const demoEvents=seed.events.filter(e=>s.events.some(actual=>explicit?actual.id===e.id&&actual.name===e.name&&actual.date===e.date&&actual.place===e.place&&!actual.catalogSource:equal(actual,e)));
 const protectedIds=new Set(s.events.filter(e=>['e1','e2','e3'].includes(e.id)&&!demoEvents.some(x=>x.id===e.id)).map(e=>e.id));
 const safeIds=new Set(demoEvents.map(e=>e.id));
 const dependencyKeys=['missions','checklists','roadbooks','trips','production','expenses'] as const;
 for(const id of [...safeIds]){
  const altered=dependencyKeys.some(k=>(s[k] as {event:string}[]).some(v=>v.event===id&&!(seed[k] as {event:string}[]).some(old=>equal(old,v))));
  const liveClock=s.clocks.some(c=>s.missions.some(m=>m.id===c.mission&&m.event===id)&&!seed.clocks.some(o=>equal(c,o)));
  const linked=s.catering?.some(x=>x.linkedEventId===id||x.eventId===id);
  if((!explicit&&(altered||liveClock))||linked){safeIds.delete(id);protectedIds.add(id);}
 }
 const seedA=explicit?[]:s.availability.filter(a=>seed.availability.some(b=>equal(a,b)));
 const candidates=s.events.filter(e=>safeIds.has(e.id)).map(e=>e.name);
 if(apply&&(safeIds.size||seedA.length)){
  const archive:SeedArchive={at:new Date().toISOString(),events:[],missions:[],checklists:[],roadbooks:[],trips:[],clocks:[],production:[],availability:seedA,expenses:[]};
  const ids=new Set(s.missions.filter(m=>safeIds.has(m.event)).map(m=>m.id));
  const move=(k:keyof Omit<SeedArchive,'at'|'availability'>,remove:(x:any)=>boolean)=>{(archive as any)[k]=(s[k] as any[]).filter(remove);(s as any)[k]=(s[k] as any[]).filter(x=>!remove(x));};
  move('events',e=>safeIds.has(e.id));for(const key of dependencyKeys)move(key,e=>safeIds.has(e.event));
  move('clocks',c=>ids.has(c.mission));
  s.availability=s.availability.filter(x=>!seedA.some(y=>equal(x,y)));
  (s.seedArchive??(s.seedArchive=[])).push(archive);
 }
 return {state:s,candidates,protected:s.events.filter(e=>protectedIds.has(e.id)).map(e=>e.name)};
}

export function previewOrApply(input:ImportState,rows:ImportedRow[],clean:boolean,apply:boolean){
 const purge=purgeSeeds(input,clean);
 const s=purge.state;
 const decisions:ImportAction[]=[];
 // A scratch copy always simulates prior rows, to catch duplicate rows in one import preview.
 for(const row of rows){
  const item=planRow(s,row);decisions.push(item);
  if(item.change==='enrich'&&item.id)Object.assign(s.events.find(x=>x.id===item.id)!,item.data);
  if(item.change==='add'){
   const e:Event={id:'cal-'+row.source.replace(/[^A-Z0-9]/gi,'-'),name:row.name,date:row.dates[0],dates:row.dates,place:row.place,guests:row.guests??0,budget:0,lat:null,lng:null,
    catalogSource:row.source,formula:row.formula||undefined,guestLabel:row.guestLabel||undefined,serviceHours:row.hours||undefined};
   s.events.push(e);
   if(apply)s.roadbooks.push(blankRoadbook(e.id));
  }
 }
 return {state:apply?s:input,decisions:decisions.map(({row,change,note})=>({source:row.source,name:row.name,date:row.dates[0],change,note})),candidates:clean?purge.candidates:[],protected:clean?purge.protected:[]};
}
