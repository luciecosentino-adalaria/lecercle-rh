export const appointmentTypes=[
 {id:'roadbook',label:'Roadbook'},
 {id:'culinary',label:'Expérience culinaire'},
] as const;
export type AppointmentKind=typeof appointmentTypes[number]['id'];
export type Appointment={date:string;time:string};
export type DossierAppointments=Record<AppointmentKind,Appointment>;
export type AppointmentRow=Appointment&{kind:AppointmentKind;dossierId:string;title:string;version:number;updatedAt:string};
export type PaymentCalendarRow={dossierId:string;title:string;id:'signature'|'j60'|'j30';label:string;amountCents:number;date:string};
export type ManagementCalendar={today:string;appointments:AppointmentRow[];payments:PaymentCalendarRow[];undatedPayments:number;missingQuotes:number};
export const initialAppointments=():DossierAppointments=>({roadbook:{date:'',time:''},culinary:{date:'',time:''}});
export function validAppointmentDate(x:unknown):x is string{
 return typeof x==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
}
export function normalizeAppointments(raw:unknown):DossierAppointments|null{
 const exact=(value:unknown,keys:readonly string[]):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
 if(!exact(raw,['roadbook','culinary']))return null;
 const result=initialAppointments();
 for(const kind of appointmentTypes){
  const entry=raw[kind.id];
  if(!exact(entry,['date','time']))return null;
  const {date,time}=entry;
  if((date!==''&&!validAppointmentDate(date))||typeof time!=='string'||(time!==''&&(!date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))))return null;
  result[kind.id]={date,time};
 }
 return result;
}
export function compareAppointments(a:AppointmentRow,b:AppointmentRow){
 return a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||'')||a.title.localeCompare(b.title,'fr')||a.kind.localeCompare(b.kind)||a.dossierId.localeCompare(b.dossierId);
}
const escapeText=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[,;]/g,'\\$&').replace(/[\x00-\x1f\x7f]/g,'');
const stamp=(d:Date)=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
const compact=(date:string)=>date.replace(/-/g,'');
const fold=(s:string)=>{
 const encoder=new TextEncoder();let current='',n=0;const out:string[]=[];
 for(const point of s){
  const size=encoder.encode(point).length;
  if(n+size>75){out.push(current);current=' ';n=1;}
  current+=point;n+=size;
 }
 return [...out,current].join('\r\n');
};
export function managementCalendarIcs(data:Pick<ManagementCalendar,'appointments'|'payments'>,origin:string,now=new Date(),privacy:false|true|'details'=false){
 const minimal=privacy!==false, detailed=privacy==='details';
 const amount=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'});
 const people=(title:string)=>title?' · '+title:'';
 const lines=[
  'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Le Cercle Project//Calendrier gestion//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH',
  'X-WR-CALNAME:Le Cercle Project - Gestion privée','X-WR-TIMEZONE:Europe/Paris',
  'BEGIN:VTIMEZONE','TZID:Europe/Paris',
  'BEGIN:STANDARD','DTSTART:19961027T030000','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','TZOFFSETFROM:+0200','TZOFFSETTO:+0100','TZNAME:CET','END:STANDARD',
  'BEGIN:DAYLIGHT','DTSTART:19960331T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','TZOFFSETFROM:+0100','TZOFFSETTO:+0200','TZNAME:CEST','END:DAYLIGHT',
  'END:VTIMEZONE'
 ];
 const stampNow=stamp(now);
 for(const row of [...data.appointments].sort(compareAppointments)){
  const kind=appointmentTypes.find(x=>x.id===row.kind);
  if(!kind||!validAppointmentDate(row.date)||!/^[a-zA-Z0-9._:-]{1,128}$/.test(row.dossierId))continue;
  const updated=new Date(row.updatedAt);
  lines.push('BEGIN:VEVENT','UID:rdv-'+kind.id+'-'+encodeURIComponent(row.dossierId)+'@lecercle-project.com','DTSTAMP:'+(Number.isFinite(updated.valueOf())?stamp(updated):stampNow),'SEQUENCE:'+row.version,
   row.time?'DTSTART;TZID=Europe/Paris:'+compact(row.date)+'T'+row.time.replace(':','')+'00':'DTSTART;VALUE=DATE:'+compact(row.date),
   'SUMMARY:'+escapeText('RDV '+kind.label+(detailed?people(row.title):minimal?'':' · '+row.title)),'CLASS:PRIVATE','END:VEVENT');
 }
 for(const row of data.payments){
  if(!validAppointmentDate(row.date)||!/^[a-zA-Z0-9._:-]{1,128}$/.test(row.dossierId)||!['signature','j60','j30'].includes(row.id))continue;
  const url=new URL('/geoffroy',origin);
  url.searchParams.set('paiements','attendus');
  url.searchParams.set('dossierPaiement',row.dossierId);
  lines.push('BEGIN:VEVENT','UID:paiement-'+encodeURIComponent(row.dossierId)+'-'+row.id+'@lecercle-project.com','DTSTAMP:'+stampNow,
   'DTSTART;VALUE=DATE:'+compact(row.date),'SUMMARY:'+escapeText('Paiement attendu : '+row.label+(detailed?people(row.title)+' · '+amount.format(row.amountCents/100)+' TTC':'')),
   ...(minimal?[]:['DESCRIPTION:'+escapeText('Consulter le dossier dans Book : '+url.toString())]),
   'CLASS:PRIVATE','TRANSP:TRANSPARENT','END:VEVENT');
 }
 return lines.map(fold).join('\r\n')+'\r\nEND:VCALENDAR\r\n';
}
